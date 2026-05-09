// tests/lib/providers/anthropic.test.ts
import { describe, it, expect, vi, afterEach } from 'vitest'
import { streamAnthropic } from '../../../src/lib/providers/anthropic'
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
  apiKey: 'test-key',
  model: 'claude-sonnet-4-6',
  systemPrompt: 'system',
  userText: 'hello',
  signal: new AbortController().signal,
}

describe('streamAnthropic', () => {
  it('yields text deltas from content_block_delta events', async () => {
    const sseLines = [
      'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Hello"}}',
      'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":" world"}}',
      'data: [DONE]',
    ]
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(makeSSEStream(sseLines))

    const chunks: string[] = []
    for await (const chunk of streamAnthropic(baseOpts)) {
      chunks.push(chunk)
    }
    expect(chunks).toEqual(['Hello', ' world'])
  })

  it('ignores non-text_delta events', async () => {
    const sseLines = [
      'data: {"type":"message_start","message":{}}',
      'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Hi"}}',
      'data: [DONE]',
    ]
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(makeSSEStream(sseLines))

    const chunks: string[] = []
    for await (const chunk of streamAnthropic(baseOpts)) {
      chunks.push(chunk)
    }
    expect(chunks).toEqual(['Hi'])
  })

  it('throws on non-200 response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Unauthorized', { status: 401 })
    )

    await expect(async () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for await (const _ of streamAnthropic(baseOpts)) { /* drain */ }
    }).rejects.toThrow('Anthropic 401')
  })

  it('sends correct headers', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(makeSSEStream(['data: [DONE]']))

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    for await (const _ of streamAnthropic(baseOpts)) { /* drain */ }

    const [, opts] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit]
    const headers = opts.headers as Record<string, string>
    expect(headers['x-api-key']).toBe('test-key')
    expect(headers['anthropic-dangerous-direct-browser-access']).toBe('true')
  })
})
