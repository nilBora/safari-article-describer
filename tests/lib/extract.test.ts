// tests/lib/extract.test.ts
import { describe, it, expect, vi, afterEach } from 'vitest'
import { extractArticle } from '../../src/lib/extract'

// jsdom environment is configured in vitest.config.ts

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  document.title = ''
})

describe('extractArticle — Readability path', () => {
  it('returns null when page has no readable content', () => {
    document.body.innerHTML = '<div></div>'
    const result = extractArticle()
    expect(result).toBeNull()
  })

  it('extracts title and text from a simple article', () => {
    document.title = 'Test Article'
    document.body.innerHTML = `
      <article>
        <h1>Test Article</h1>
        <p>${'This is a sentence. '.repeat(30)}</p>
      </article>
    `
    const result = extractArticle()
    expect(result).not.toBeNull()
    expect(result!.title).toBeTruthy()
    expect(result!.text.length).toBeGreaterThan(50)
  })
})

describe('extractArticle — selection fallback', () => {
  it('returns selection text when ≥ 50 chars are selected', () => {
    const selectionText = 'This is a long enough selection text for the test.'
    vi.spyOn(window, 'getSelection').mockReturnValue({
      toString: () => selectionText,
    } as unknown as Selection)

    document.title = 'Page Title'
    const result = extractArticle()
    expect(result).toEqual({ title: 'Page Title', text: selectionText })
  })

  it('ignores selection shorter than 50 chars and falls back to Readability', () => {
    vi.spyOn(window, 'getSelection').mockReturnValue({
      toString: () => 'Short',
    } as unknown as Selection)

    document.body.innerHTML = `<article><p>${'Content sentence. '.repeat(40)}</p></article>`
    const result = extractArticle()
    // Result comes from Readability, not the short selection
    expect(result?.text).not.toBe('Short')
  })
})
