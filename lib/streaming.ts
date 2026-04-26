import type { AIResponse } from './ai';

const API_URL = 'https://api.anthropic.com/v1/messages';

type TextMsg = { role: 'user' | 'assistant'; content: string };

function extractJSON(raw: string): AIResponse {
  const s = raw.indexOf('{');
  const e = raw.lastIndexOf('}');
  if (s !== -1 && e > s) {
    try { return JSON.parse(raw.slice(s, e + 1)) as AIResponse; } catch {}
  }
  return { speak: "I'm here. Tell me what's happening.", phase: 'ASSESSING', situation: null, instructions: [], needsPhoto: false };
}

// React Native's fetch does not expose response.body as a ReadableStream,
// so SSE streaming is not available. A plain non-streaming call with
// max_tokens: 120 returns in ~500 ms on Haiku — fast enough for real-time use.
export async function streamAIResponse(
  messages: TextMsg[],
  system: string,
  model: string,
  onSpeak: (text: string) => void,
  onComplete: (res: AIResponse) => void,
  signal?: AbortSignal,
): Promise<void> {
  const key = process.env.EXPO_PUBLIC_ANTHROPIC_API_KEY ?? '';

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ model, max_tokens: 120, system, messages }),
    signal,
  });

  if (!res.ok) throw new Error(`Claude API ${res.status}`);

  const json = await res.json();
  const raw = (json.content as Array<{ type: string; text?: string }> | undefined)
    ?.find(b => b.type === 'text')?.text ?? '';

  const response = extractJSON(raw);
  onSpeak(response.speak);
  onComplete(response);
}
