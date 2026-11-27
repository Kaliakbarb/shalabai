/**
 * Tiny provider cascade: Anthropic (Claude) → OpenAI → OpenRouter.
 * Keys come from server env only; nothing here is bundled to the client.
 */
export class NoProviderError extends Error {}

export interface LlmCall {
  system: string
  user: string
  maxTokens?: number
  timeoutMs?: number
}

const env = (k: string) => (typeof process !== 'undefined' ? process.env[k] : undefined)

export function llmAvailable(): boolean {
  return !!(env('ANTHROPIC_API_KEY') || env('OPENAI_API_KEY') || env('OPENROUTER_API_KEY'))
}

export async function complete({ system, user, maxTokens = 400, timeoutMs = 9000 }: LlmCall): Promise<string> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const anth = env('ANTHROPIC_API_KEY')
    if (anth) {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'x-api-key': anth, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({
          model: env('ANTHROPIC_MODEL') || 'claude-haiku-5-5',
          max_tokens: maxTokens,
          system,
          messages: [{ role: 'user', content: user }],
        }),
      })
      if (!r.ok) throw new Error(`anthropic ${r.status}: ${(await r.text()).slice(0, 200)}`)
      const j = await r.json()
      return (j.content || []).map((c: { text?: string }) => c.text || '').join('')
    }
    const oa = env('OPENAI_API_KEY')
    const or = env('OPENROUTER_API_KEY')
    if (oa || or) {
      const url = oa ? 'https://api.openai.com/v1/chat/completions' : 'https://openrouter.ai/api/v1/chat/completions'
      const model = oa ? env('OPENAI_MODEL') || 'gpt-5-mini' : env('OPENROUTER_MODEL') || 'anthropic/claude-haiku-5.5'
      const r = await fetch(url, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { Authorization: `Bearer ${oa || or}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          max_completion_tokens: oa ? maxTokens * 4 : undefined,
          max_tokens: oa ? undefined : maxTokens,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
      })
      if (!r.ok) throw new Error(`chat ${r.status}: ${(await r.text()).slice(0, 200)}`)
      const j = await r.json()
      return j.choices?.[0]?.message?.content || ''
    }
    throw new NoProviderError('no LLM key configured')
  } finally {
    clearTimeout(timer)
  }
}

/** Pull the first JSON object out of a model reply (tolerates ```json fences and chatter). */
export function extractJson<T = unknown>(s: string): T {
  const start = s.indexOf('{')
  const end = s.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('no json in reply')
  return JSON.parse(s.slice(start, end + 1)) as T
}
