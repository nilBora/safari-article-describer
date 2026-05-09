// tests/lib/prompt.test.ts
import { describe, it, expect } from 'vitest'
import { buildPrompt } from '../../src/lib/prompt'

describe('buildPrompt', () => {
  it('includes target language in system prompt', () => {
    const { systemPrompt } = buildPrompt('Some text', 'Some title', 'Українська')
    expect(systemPrompt).toContain('Українська')
  })

  it('prepends title when provided', () => {
    const { userMessage } = buildPrompt('Body text', 'My Title', 'English')
    expect(userMessage).toMatch(/^Title: My Title/)
    expect(userMessage).toContain('Body text')
  })

  it('omits title prefix when title is empty', () => {
    const { userMessage } = buildPrompt('Body text', '', 'English')
    expect(userMessage).toBe('Body text')
  })

  it('truncates text to 12000 chars', () => {
    const longText = 'a'.repeat(20000)
    const { userMessage } = buildPrompt(longText, '', 'English')
    expect(userMessage.length).toBeLessThanOrEqual(12000)
  })

  it('system prompt contains TL;DR and Key points markers', () => {
    const { systemPrompt } = buildPrompt('text', 'title', 'English')
    expect(systemPrompt).toContain('## TL;DR')
    expect(systemPrompt).toContain('## Key points')
  })
})
