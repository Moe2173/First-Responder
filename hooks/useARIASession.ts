import { useCallback, useRef } from 'react';
import { Audio } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import { useSessionStore, type SessionMessage } from '@/store/useSessionStore';
import { analyzePhoto, type SessionPhase } from '@/lib/ai';
import { streamAIResponse } from '@/lib/streaming';
import { transcribeAudio } from '@/lib/transcribe';
import { getLocation } from '@/lib/location';
import { speakFiller, stopSpeaking } from '@/lib/tts';
import { useAudioQueue } from '@/hooks/useAudioQueue';
import { useEmergencyCall } from '@/hooks/useEmergencyCall';

const EMERGENCY_NUMBER = '8628884129';

// ── Voice Activity Detection ────────────────────────────────────────────────
const VAD_CALIBRATION_SAMPLES = 4;
const VAD_SPEECH_DELTA_DB     = 9;
const VAD_SPEECH_CONSECUTIVE  = 3;
const VAD_SILENCE_NORMAL_MS   = 1400;
const VAD_SILENCE_ONCALL_MS   = 1000;
const VAD_AUTO_ADVANCE_MS     = 15000;
const VAD_AUTO_ADVANCE_CPR_MS = 8000;

const SYSTEM_PROMPT_KEY = 'useARIASession/system'; // avoids re-importing ai.ts system prompt

// Device TTS fillers — fire-and-forget, cut off when real response arrives
const FILLERS     = ["I'm right here with you.", 'Stay with me.', "You're doing great.", "I've got you."];
const CPR_FILLERS = ["You're saving them.", "Keep going, don't stop.", "That's it, keep pushing.", "You're doing it right."];

interface VADState {
  calibrationBucket: number[];
  baselineDB: number;
  calibrated: boolean;
  consecutiveSpeech: number;
  hasSpoken: boolean;
  silenceStartMs: number | null;
  triggered: boolean;
  autoAdvanceTimer: ReturnType<typeof setTimeout> | null;
}

function freshVAD(): VADState {
  return {
    calibrationBucket: [],
    baselineDB: -50,
    calibrated: false,
    consecutiveSpeech: 0,
    hasSpoken: false,
    silenceStartMs: null,
    triggered: false,
    autoAdvanceTimer: null,
  };
}

// Pulled from lib/ai.ts to avoid a circular dependency with the streaming module
const SYSTEM_PROMPT = `You are ARIA, an AI emergency response assistant built into a mobile app. You guide an untrained bystander through a life-threatening emergency in real time.

CRITICAL OUTPUT RULE: Respond with a single valid JSON object only. Start with { end with }. No markdown, no preamble, nothing outside the JSON.

{
  "speak": "One sentence. Direct. No filler.",
  "phase": "ASSESSING | GATHERING | PHOTO_NEEDED | CALLING | ON_CALL | CPR_ACTIVE | PARAMEDICS_ARRIVED | PATIENT_RESPONSIVE",
  "situation": "Brief description or null",
  "instructions": ["Single most critical action"],
  "needsPhoto": false
}

OPERATING PRINCIPLES:
- One sentence in speak. Shorter is always better.
- Prioritize: airway → breathing → bleeding → everything else.
- Act like a trained paramedic standing next to the user.
- No filler words. No over-explaining. Command, don't suggest.

PHASE RULES:

ASSESSING — First turn only. One warm, direct sentence. Ask what is happening.

GATHERING — One targeted question per turn until situation is fully clear.

PHOTO_NEEDED — After 3+ turns still unclear. Ask for a camera photo.

CALLING — Emergency confirmed. Connect to 911 now.

ON_CALL — Call placed, non-CPR emergency. Give one critical action per turn.

CPR_ACTIVE — CPR emergency. AED-style voice guide. One step per response, cycle continuously:
  Entry: "Start CPR. Heel of hand, center of chest. Push hard and fast."
  Step 2: "30 compressions. Hard and fast. Don't stop."
  Step 3: "2 breaths now. Tilt head back, seal mouth, breathe in. Twice."
  Step 4: "Back to compressions. Push. Don't stop."
  Repeat steps 2-4. Never stop. Never go silent.
  "paramedics here" / "ambulance arrived" → PARAMEDICS_ARRIVED
  "breathing" / "has pulse" / "woke up" → PATIENT_RESPONSIVE

PARAMEDICS_ARRIVED — "Help is here. You saved them. Let the paramedics take over."

PATIENT_RESPONSIVE — "They're responding. Keep them still and calm. Help is on the way."

BEFORE CPR_ACTIVE: confirm person is NOT breathing. If breathing but unconscious → recovery position. Stay in GATHERING.

CALL IMMEDIATELY for: cardiac arrest · not breathing · no pulse · choking · severe bleeding · stroke · seizure · unconscious · overdose · fire · serious trauma

CPR_ACTIVE (after call placed) for: not breathing · no pulse · cardiac arrest · compressions needed

STAY IN GATHERING if vague — ask one sharp follow-up question.`;

export function useARIASession() {
  const store        = useSessionStore();
  const audioQueue   = useAudioQueue();
  const emergencyCall = useEmergencyCall();

  const recordingRef   = useRef<Audio.Recording | null>(null);
  const locationRef    = useRef<string>('Location not yet acquired');
  const lockRef        = useRef(false);
  const vadRef         = useRef<VADState>(freshVAD());
  const abortRef       = useRef<AbortController | null>(null);

  const onUserDoneRef    = useRef<() => Promise<void>>(async () => {});
  const onAutoAdvanceRef = useRef<() => Promise<void>>(async () => {});

  // ── helpers ────────────────────────────────────────────────────────────────
  const speak = useCallback((text: string): Promise<void> => {
    store.setCurrentSpeak(text);
    return audioQueue.enqueue(text);
  }, [audioQueue, store]);

  // ── VAD recording ──────────────────────────────────────────────────────────
  const startListening = useCallback(async () => {
    vadRef.current = freshVAD();
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        audioQueue.enqueue('I need microphone access. Please enable it in Settings.');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      });

      const { recording } = await Audio.Recording.createAsync({
        ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
        isMeteringEnabled: true,
      });

      const phase        = useSessionStore.getState().phase;
      const isCPRorCall  = phase === 'ON_CALL' || phase === 'CPR_ACTIVE';
      const silenceDur   = isCPRorCall ? VAD_SILENCE_ONCALL_MS : VAD_SILENCE_NORMAL_MS;
      const advanceMs    = phase === 'CPR_ACTIVE' ? VAD_AUTO_ADVANCE_CPR_MS : VAD_AUTO_ADVANCE_MS;

      if (isCPRorCall) {
        vadRef.current.autoAdvanceTimer = setTimeout(() => {
          const vad = vadRef.current;
          if (!vad.hasSpoken && !vad.triggered) {
            vad.triggered = true;
            clearTimeout(vad.autoAdvanceTimer ?? undefined);
            onAutoAdvanceRef.current();
          }
        }, advanceMs);
      }

      recording.setOnRecordingStatusUpdate((status) => {
        if (!status.isRecording) return;
        const vad = vadRef.current;
        if (vad.triggered) return;

        const db  = status.metering ?? -160;
        const now = Date.now();

        if (!vad.calibrated) {
          vad.calibrationBucket.push(db);
          if (vad.calibrationBucket.length >= VAD_CALIBRATION_SAMPLES) {
            vad.baselineDB = vad.calibrationBucket.reduce((a, b) => a + b, 0) / VAD_CALIBRATION_SAMPLES;
            vad.calibrated = true;
          }
          return;
        }

        const isSpeech = db > vad.baselineDB + VAD_SPEECH_DELTA_DB;
        if (isSpeech) {
          vad.consecutiveSpeech++;
          if (vad.consecutiveSpeech >= VAD_SPEECH_CONSECUTIVE) {
            vad.hasSpoken      = true;
            vad.silenceStartMs = null;
          }
        } else {
          vad.consecutiveSpeech = 0;
          if (vad.hasSpoken) {
            if (!vad.silenceStartMs) {
              vad.silenceStartMs = now;
            } else if (now - vad.silenceStartMs >= silenceDur) {
              vad.triggered = true;
              clearTimeout(vad.autoAdvanceTimer ?? undefined);
              onUserDoneRef.current();
            }
          }
        }
      });

      recordingRef.current = recording;
      store.setIsRecording(true);
    } catch (err) {
      console.error('startListening error:', err);
      store.setIsRecording(false);
    }
  }, [audioQueue, store]);

  const stopAndTranscribe = useCallback(async (): Promise<string> => {
    clearTimeout(vadRef.current.autoAdvanceTimer ?? undefined);
    store.setIsRecording(false);
    store.setIsProcessing(true);
    try {
      const rec = recordingRef.current;
      if (!rec) return '';
      await rec.stopAndUnloadAsync();
      const uri = rec.getURI();
      recordingRef.current = null;
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      if (!uri) return '';
      return await transcribeAudio(uri);
    } catch (err) {
      console.error('stopAndTranscribe error:', err);
      return '';
    } finally {
      store.setIsProcessing(false);
    }
  }, [store]);

  // ── core AI processing (streaming) ─────────────────────────────────────────
  const processAI = useCallback(
    async (messages: SessionMessage[]) => {
      if (lockRef.current) return;
      lockRef.current = true;
      store.setIsProcessing(true);

      // Cancel any in-flight request
      abortRef.current?.abort();
      abortRef.current = new AbortController();

      try {
        const phase        = useSessionStore.getState().phase;
        const useFastModel = phase !== 'CALLING';
        const model        = useFastModel ? 'claude-haiku-4-5-20251001' : 'claude-sonnet-4-6';
        const system       = `${SYSTEM_PROMPT}\n\nUser location: ${locationRef.current}`;

        // Fire device TTS filler immediately — starts in milliseconds.
        // Gets cut off by stopSpeaking() inside speakText() when the real response arrives.
        const fillerPool = phase === 'CPR_ACTIVE' ? CPR_FILLERS : FILLERS;
        speakFiller(fillerPool[Math.floor(Math.random() * fillerPool.length)]);

        // Capture the response objects from streaming callbacks
        let completedResponse: Awaited<ReturnType<typeof import('@/lib/ai').getAIResponse>> | null = null;
        let speakPromise: Promise<void> | null = null;

        await streamAIResponse(
          messages.map(m => ({ role: m.role, content: m.content })),
          system,
          model,
          // onSpeak: fires as soon as the "speak" field is fully streamed
          (speakText) => {
            store.setCurrentSpeak(speakText);
            speakPromise = audioQueue.enqueue(speakText);
          },
          // onComplete: fires when full JSON response is received
          (res) => {
            completedResponse = res;
            store.setPhase(res.phase as unknown as SessionPhase);
            if (res.situation) store.setSituation(res.situation);
            if (res.instructions?.length) store.setInstructions(res.instructions);
            store.addMessage({ role: 'assistant', content: res.speak });
          },
          abortRef.current.signal,
        );

        if (!completedResponse) throw new Error('No response received from stream');
        const res = completedResponse;

        // Wait for the audio to finish before deciding what to do next
        if (speakPromise) await speakPromise;

        const next = [...messages, { role: 'assistant' as const, content: res.speak }];

        if (res.needsPhoto || res.phase === 'PHOTO_NEEDED') {
          await handlePhotoRequest(next);
        } else if (res.phase === 'CALLING') {
          await placeCall(next, res.situation ?? 'Emergency in progress');
        } else if (res.phase === 'PARAMEDICS_ARRIVED' || res.phase === 'PATIENT_RESPONSIVE') {
          // Terminal — screen handles exit after delay
        } else {
          await startListening();
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return; // intentional cancel
        console.error('processAI error:', err);
        const isNetworkErr = err instanceof TypeError || err?.name === 'AbortError';
        if (isNetworkErr) {
          store.setIsOffline(true);
          audioQueue.enqueue('No connection. Switching to offline emergency guide.');
        } else {
          audioQueue.enqueue('Technical issue. Please call emergency services directly.');
        }
      } finally {
        lockRef.current = false;
        store.setIsProcessing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [audioQueue, speak, startListening, store],
  );

  // ── photo analysis ─────────────────────────────────────────────────────────
  const handlePhotoRequest = useCallback(
    async (messages: SessionMessage[]) => {
      store.setPhase('PHOTO_NEEDED');

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: 'images',
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets[0]?.base64) {
        store.setPhotoUri(result.assets[0].uri);
        store.setIsProcessing(true);
        try {
          const res = await analyzePhoto(
            result.assets[0].base64!,
            messages.map(m => ({ role: m.role, content: m.content })),
            locationRef.current,
          );
          store.setPhase(res.phase as unknown as SessionPhase);
          if (res.situation) store.setSituation(res.situation);
          if (res.instructions?.length) store.setInstructions(res.instructions);
          store.addMessage({ role: 'assistant', content: res.speak });
          await speak(res.speak);

          const next = [...messages, { role: 'assistant' as const, content: res.speak }];
          if (res.phase === 'CALLING') {
            await placeCall(next, res.situation ?? 'Emergency detected');
          } else {
            await startListening();
          }
          return;
        } catch {
          await speak('Could not analyze the photo. Connecting you now.');
          await placeCall(messages, 'Emergency in progress');
          return;
        } finally {
          store.setIsProcessing(false);
        }
      }

      const skipMsg: SessionMessage = {
        role: 'user',
        content: result.canceled ? 'No photo — proceed without it.' : '[photo provided]',
      };
      store.addMessage(skipMsg);
      await processAI([...messages, skipMsg]);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [processAI, speak, startListening, store],
  );

  // ── emergency call ─────────────────────────────────────────────────────────
  const placeCall = useCallback(
    async (messages: SessionMessage[], situation: string) => {
      store.setPhase('CALLING');
      store.setSituation(situation);

      // Speak the dispatcher script out loud before dialling so the user
      // knows what to say when someone picks up (TTS cannot route into the call)
      const location     = locationRef.current;
      const dispatchLine = `${situation}. Location: ${location}. CPR in progress.`;
      await speak(`Calling now. Tell them: ${dispatchLine}`);

      // Initiate the call (sets call state, shows script on screen)
      emergencyCall.initiateCall(situation, location);

      store.setPhase('ON_CALL');

      const callMsg: SessionMessage = {
        role: 'user',
        content: `Call placed. Situation: ${situation}. Location: ${location}. What is the most critical thing to do right now?`,
      };
      store.addMessage(callMsg);
      lockRef.current = false;
      await processAI([...messages, callMsg]);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [emergencyCall, processAI, speak, store],
  );

  // ── user speech handlers ───────────────────────────────────────────────────
  const handleUserDone = useCallback(async () => {
    const transcript = await stopAndTranscribe();
    if (!transcript.trim()) {
      await audioQueue.enqueue("Didn't catch that — try again.");
      await startListening();
      return;
    }
    const userMsg: SessionMessage = { role: 'user', content: transcript };
    const currentMessages = useSessionStore.getState().messages;
    store.addMessage(userMsg);
    await processAI([...currentMessages, userMsg]);
  }, [audioQueue, processAI, startListening, stopAndTranscribe, store]);

  const handleAutoAdvance = useCallback(async () => {
    const phase   = useSessionStore.getState().phase;
    const content = phase === 'CPR_ACTIVE'
      ? 'Continue. Give me the next CPR step.'
      : "I'm still working. Give me the next most important instruction.";
    const autoMsg: SessionMessage = { role: 'user', content };
    const currentMessages = useSessionStore.getState().messages;
    store.addMessage(autoMsg);
    await processAI([...currentMessages, autoMsg]);
  }, [processAI, store]);

  onUserDoneRef.current    = handleUserDone;
  onAutoAdvanceRef.current = handleAutoAdvance;

  // ── manual interrupt ───────────────────────────────────────────────────────
  const manualInterrupt = useCallback(async () => {
    if (vadRef.current.triggered) return;
    vadRef.current.triggered = true;
    clearTimeout(vadRef.current.autoAdvanceTimer ?? undefined);
    await handleUserDone();
  }, [handleUserDone]);

  // ── session lifecycle ──────────────────────────────────────────────────────
  const startSession = useCallback(async () => {
    store.reset();
    emergencyCall.reset();
    store.setPhase('ASSESSING');

    // Fetch location in the background — don't block the first AI turn.
    // The home screen pre-warms this, so the cache usually hits immediately.
    // locationRef is updated before the CALLING phase (which needs the address).
    getLocation().then(loc => {
      if (loc) {
        store.setLocation(loc);
        locationRef.current = loc.formatted;
      }
    });

    const firstMsg: SessionMessage = {
      role: 'user',
      content: `Emergency session started. Location: ${locationRef.current}. Begin assessment.`,
    };
    store.addMessage(firstMsg);
    await processAI([firstMsg]);
  }, [emergencyCall, processAI, store]);

  const stopSession = useCallback(() => {
    abortRef.current?.abort();
    stopSpeaking();
    audioQueue.clear();
    clearTimeout(vadRef.current.autoAdvanceTimer ?? undefined);
    vadRef.current.triggered = true;
    if (recordingRef.current) {
      recordingRef.current.stopAndUnloadAsync().catch(() => {});
      recordingRef.current = null;
    }
    lockRef.current = false;
    store.reset();
  }, [audioQueue, store]);

  return {
    startSession,
    manualInterrupt,
    stopSession,
    audioQueue,        // exposed so screen can inject CPR feedback
    emergencyCall,     // exposed so screen can show dispatcher script
  };
}
