// src/lib/messaging.ts

// ── Background ↔ Content (browser.tabs.sendMessage) ──────────────────────
export type ContentMessage = { type: 'TOGGLE_SIDEBAR' }

// ── Content ↔ Sidebar iframe (window.postMessage) ────────────────────────
export type ToSidebarMessage =
  | { type: 'ARTICLE_DATA'; payload: ArticlePayload | null }

export type FromSidebarMessage =
  | { type: 'REQUEST_ARTICLE' }

export interface ArticlePayload {
  title: string
  text: string
}

// ── Sidebar ↔ Background (browser.runtime.connect port = 'summarize') ────
export interface SummarizeRequest {
  text: string
  title: string
  settings: Settings
}

export type PortMessage =
  | { type: 'CHUNK'; delta: string }
  | { type: 'DONE' }
  | { type: 'ERROR'; message: string }

// ── Settings (browser.storage.local key: 'settings') ─────────────────────
export interface Settings {
  provider: 'anthropic' | 'openai'
  anthropicKey: string
  openaiKey: string
  anthropicModel: string
  openaiModel: string
  targetLanguage: string
}

export const DEFAULT_SETTINGS: Settings = {
  provider: 'anthropic',
  anthropicKey: '',
  openaiKey: '',
  anthropicModel: 'claude-sonnet-4-6',
  openaiModel: 'gpt-4o-mini',
  targetLanguage: 'English',
}
