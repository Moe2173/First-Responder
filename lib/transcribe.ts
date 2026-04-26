export async function transcribeAudio(audioUri: string): Promise<string> {
  const key = process.env.EXPO_PUBLIC_OPENAI_API_KEY;
  if (!key) throw new Error('EXPO_PUBLIC_OPENAI_API_KEY is not set in .env.local');

  const formData = new FormData();
  // React Native FormData accepts { uri, name, type } for local files
  formData.append('file', { uri: audioUri, name: 'audio.m4a', type: 'audio/m4a' } as unknown as Blob);
  formData.append('model', 'whisper-1');
  formData.append('language', 'en');

  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: formData,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Whisper API ${res.status}: ${err}`);
  }

  const data = await res.json();
  return (data.text as string).trim();
}
