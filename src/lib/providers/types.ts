// src/lib/providers/types.ts

export interface StreamOpts {
  apiKey: string
  model: string
  systemPrompt: string
  userText: string
  signal: AbortSignal
}
