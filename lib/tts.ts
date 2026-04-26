import * as Speech from 'expo-speech';
import { Audio } from 'expo-av';

// Forces the audio session to speaker at full volume, overriding iOS silent/vibrate switch.
// Critical for an emergency app where the phone may be on silent.
async function activateAudio(): Promise<void> {
  await Audio.setAudioModeAsync({
    playsInSilentModeIOS:       true,   // override mute/vibrate switch
    staysActiveInBackground:    true,
    allowsRecordingIOS:         false,
    playThroughEarpieceAndroid: false,  // force loudspeaker on Android
  });
}

export async function stopSpeaking(): Promise<void> {
  Speech.stop();
}

// Fire-and-forget filler — starts in milliseconds, cut off by the next speakText call.
export function speakFiller(text: string): void {
  activateAudio();
  Speech.stop();
  Speech.speak(text, { language: 'en-US', rate: 0.90, pitch: 1.0, volume: 1.0 });
}

export function speakText(text: string): Promise<void> {
  return activateAudio().then(() => {
    Speech.stop();
    return new Promise((resolve) => {
      Speech.speak(text, {
        language: 'en-US',
        rate: 0.88,
        pitch: 1.0,
        volume: 1.0,
        onDone:    resolve,
        onStopped: resolve,
        onError:   () => resolve(),
      });
    });
  });
}
