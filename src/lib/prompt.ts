// src/lib/prompt.ts

export function buildPrompt(
  text: string,
  title: string,
  targetLanguage: string
): { systemPrompt: string; userMessage: string } {
  const systemPrompt = `You are an article summarizer and translator. Given article text, produce a structured response entirely in ${targetLanguage}.

Use exactly this markdown format — no extra sections, no preamble:

## TL;DR
2–3 concise sentences summarizing the main point.

## Key points
- Key point one
- Key point two
(5–8 bullet points total)

Preserve proper nouns, technical terms, and named entities as-is. Be concise and factual.`

  const truncated = text.slice(0, 12000)
  const userMessage = title ? `Title: ${title}\n\n${truncated}` : truncated

  return { systemPrompt, userMessage }
}
