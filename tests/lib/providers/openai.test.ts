// tests/lib/providers/openai.test.ts
import { describe, it, expect, vi, afterEach } from 'vitest'
import { streamOpenAI } from '../../../src/lib/providers/openai'
import type { StreamOpts } from '../../../src/lib/providers/types'

afterEach(() => vi.restoreAllMocks())

function makeSSEStream(lines: string[]): Response {
  const body = lines.join('\n') + '\n'
  return new Response(body, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  })
}

const baseOpts: StreamOpts = {
  apiKey: 'sk-test',
  model: 'gpt-4o-mini',
  systemPrompt: 'system',
  userText: 'hello',
  signal: new AbortController().signal,
}

describe('streamOpenAI', () => {
  it('yields content deltas from choices[0].delta.content', async () => {
    const sseLines = [
      'data: {"choices":[{"delta":{"content":"Hello"}}]}',
      'data: {"choices":[{"delta":{"content":" world"}}]}',
      'data: [DONE]',
    ]
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(makeSSEStream(sseLines))

    const chunks: string[] = []
    for await (const chunk of streamOpenAI(baseOpts)) {
      chunks.push(chunk)
    }
    expect(chunks).toEqual(['Hello', ' world'])
  })

  it('ignores events with no content delta', async () => {
    const sseLines = [
      'data: {"choices":[{"delta":{"role":"assistant"}}]}',
      'data: {"choices":[{"delta":{"content":"Hi"}}]}',
      'data: [DONE]',
    ]
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(makeSSEStream(sseLines))

    const chunks: string[] = []
    for await (const chunk of streamOpenAI(baseOpts)) {
      chunks.push(chunk)
    }
    expect(chunks).toEqual(['Hi'])
  })

  it('throws on non-200 response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Bad request', { status: 400 })
    )

    await expect(async () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for await (const _ of streamOpenAI(baseOpts)) { /* drain */ }
    }).rejects.toThrow('OpenAI 400')
  })

  it('sends Authorization Bearer header', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(makeSSEStream(['data: [DONE]']))

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    for await (const _ of streamOpenAI(baseOpts)) { /* drain */ }

    const [, opts] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit]
    const headers = opts.headers as Record<string, string>
    expect(headers['Authorization']).toBe('Bearer sk-test')
  })
})
