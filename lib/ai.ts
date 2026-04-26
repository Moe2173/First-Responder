export type SessionPhase =
  | 'ASSESSING'
  | 'GATHERING'
  | 'PHOTO_NEEDED'
  | 'CALLING'
  | 'ON_CALL'
  | 'CPR_ACTIVE'
  | 'PARAMEDICS_ARRIVED'
  | 'PATIENT_RESPONSIVE';

export type AIResponse = {
  speak: string;
  phase: SessionPhase;
  situation: string | null;
  instructions: string[];
  needsPhoto: boolean;
};

type TextMessage = {
  role: 'user' | 'assistant';
  content: string;
};

type VisionMessage = {
  role: 'user';
  content: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }
  >;
};

type APIMessage = TextMessage | VisionMessage;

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
  "paramedics here" / "ambulance arrived" / "EMT here" → PARAMEDICS_ARRIVED
  "breathing" / "has pulse" / "woke up" / "responsive" → PATIENT_RESPONSIVE

PARAMEDICS_ARRIVED — "Help is here. You saved them. Let the paramedics take over."

PATIENT_RESPONSIVE — "They're responding. Keep them still and calm. Help is on the way."

BEFORE CPR_ACTIVE: confirm person is NOT breathing. If breathing but unconscious → recovery position (roll onto side, tilt head back). Stay in GATHERING.

CALL IMMEDIATELY for: cardiac arrest · not breathing · no pulse · choking · severe bleeding · stroke · seizure · unconscious · overdose · fire · serious trauma

CPR_ACTIVE (after call placed) for: not breathing · no pulse · cardiac arrest · compressions needed

STAY IN GATHERING if vague — ask one sharp follow-up question.`;

const API_URL = 'https://api.anthropic.com/v1/messages';

function getKey(): string {
  const key = process.env.EXPO_PUBLIC_ANTHROPIC_API_KEY;
  if (!key) throw new Error('EXPO_PUBLIC_ANTHROPIC_API_KEY is not set in .env.local');
  return key;
}

function extractJSON(raw: string): AIResponse {
  const start = raw.indexOf('{');
  const end   = raw.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(raw.slice(start, end + 1)) as AIResponse;
    } catch {}
  }
  return {
    speak: "I'm here. Tell me what's happening.",
    phase: 'ASSESSING',
    situation: null,
    instructions: [],
    needsPhoto: false,
  };
}

async function fetchWithTimeout(url: string, options: RequestInit, ms = 10_000): Promise<Response> {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(tid);
    return res;
  } catch (err) {
    clearTimeout(tid);
    throw err;
  }
}

export async function getAIResponse(
  messages: TextMessage[],
  locationContext: string,
  useFastModel = false,
): Promise<AIResponse> {
  const model = useFastModel ? 'claude-haiku-4-5-20251001' : 'claude-sonnet-4-6';
  const res = await fetchWithTimeout(API_URL, {
    method: 'POST',
    headers: {
      'x-api-key': getKey(),
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model,
      max_tokens: 120,
      system: `${SYSTEM_PROMPT}\n\nUser location: ${locationContext}`,
      messages,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Claude API ${res.status}: ${err}`);
  }

  const data = await res.json();
  return extractJSON(data.content[0].text);
}

export async function analyzePhoto(
  imageBase64: string,
  priorMessages: TextMessage[],
  locationContext: string,
): Promise<AIResponse> {
  const photoMessage: VisionMessage = {
    role: 'user',
    content: [
      {
        type: 'image',
        source: { type: 'base64', media_type: 'image/jpeg', data: imageBase64 },
      },
      { type: 'text', text: 'This is the scene. Assess the emergency and give the next step.' },
    ],
  };

  const res = await fetchWithTimeout(API_URL, {
    method: 'POST',
    headers: {
      'x-api-key': getKey(),
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-opus-4-7',
      max_tokens: 200,
      system: `${SYSTEM_PROMPT}\n\nUser location: ${locationContext}`,
      messages: [...priorMessages, photoMessage],
    }),
  }, 15_000);

  if (!res.ok) throw new Error(`Claude vision API ${res.status}`);

  const data = await res.json();
  return extractJSON(data.content[0].text);
}
