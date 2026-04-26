import * as FileSystem from 'expo-file-system/legacy';
import { Audio } from 'expo-av';

// 880 Hz sine, 55 ms, exponential decay — sharp click suitable for metronome
const SAMPLE_RATE = 22050;
const FREQUENCY   = 880;
const DURATION_MS = 55;
const AMPLITUDE   = 0.9;

function buildWavBase64(): string {
  const numSamples = Math.floor((SAMPLE_RATE * DURATION_MS) / 1000);
  const dataBytes  = numSamples * 2; // 16-bit PCM
  const fileSize   = 44 + dataBytes;

  const buf  = new ArrayBuffer(fileSize);
  const view = new DataView(buf);

  // RIFF header
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0,  'RIFF');
  view.setUint32(4,  fileSize - 8, true);
  writeStr(8,  'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16,          true); // chunk size
  view.setUint16(20, 1,           true); // PCM
  view.setUint16(22, 1,           true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true); // byte rate
  view.setUint16(32, 2,           true); // block align
  view.setUint16(34, 16,          true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  // PCM samples — sine wave with exponential decay envelope
  for (let i = 0; i < numSamples; i++) {
    const t       = i / SAMPLE_RATE;
    const envelope = Math.exp(-t * 60); // fast decay
    const sample  = Math.sin(2 * Math.PI * FREQUENCY * t) * AMPLITUDE * envelope;
    const pcm     = Math.max(-32768, Math.min(32767, Math.round(sample * 32767)));
    view.setInt16(44 + i * 2, pcm, true);
  }

  // ArrayBuffer → base64
  const bytes = new Uint8Array(buf);
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)));
  }
  return btoa(binary);
}

let beepUri: string | null = null;

async function ensureBeepFile(): Promise<string> {
  if (beepUri) return beepUri;
  const uri = `${FileSystem.cacheDirectory}aria_beep.wav`;
  await FileSystem.writeAsStringAsync(uri, buildWavBase64(), {
    encoding: FileSystem.EncodingType.Base64,
  });
  beepUri = uri;
  return uri;
}

let beepSound: Audio.Sound | null = null;

export async function playBeep(): Promise<void> {
  try {
    const uri = await ensureBeepFile();
    if (!beepSound) {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
      });
      const { sound } = await Audio.Sound.createAsync({ uri }, { shouldPlay: false, volume: 1.0 });
      beepSound = sound;
    }
    await beepSound.setPositionAsync(0);
    await beepSound.playAsync();
  } catch (err) {
    console.warn('beep error:', err);
  }
}

export async function unloadBeep(): Promise<void> {
  if (beepSound) {
    try { await beepSound.unloadAsync(); } catch {}
    beepSound = null;
  }
  beepUri = null;
}
