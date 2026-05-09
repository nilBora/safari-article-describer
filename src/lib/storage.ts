// src/lib/storage.ts
import browser from 'webextension-polyfill'
import { DEFAULT_SETTINGS, type Settings } from './messaging'

export async function loadSettings(): Promise<Settings> {
  const data = await browser.storage.local.get('settings')
  return { ...DEFAULT_SETTINGS, ...(data.settings as Partial<Settings> ?? {}) }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ settings })
}
