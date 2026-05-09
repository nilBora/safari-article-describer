// src/lib/extract.ts
import { Readability } from '@mozilla/readability'
import type { ArticlePayload } from './messaging'

export function extractArticle(): ArticlePayload | null {
  const selection = window.getSelection()?.toString().trim() ?? ''
  if (selection.length >= 50) {
    return { title: document.title, text: selection }
  }

  const clone = document.cloneNode(true) as Document
  const reader = new Readability(clone)
  const article = reader.parse()

  if (!article?.textContent?.trim()) return null

  return {
    title: article.title || document.title,
    text: article.textContent.trim(),
  }
}
