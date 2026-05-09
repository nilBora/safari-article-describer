// src/background/index.ts
import browser from 'webextension-polyfill'
import { buildPrompt } from '../lib/prompt'
import { streamAnthropic } from '../lib/providers/anthropic'
import { streamOpenAI } from '../lib/providers/openai'
import type { ContentMessage, PortMessage, SummarizeRequest } from '../lib/messaging'

// Clicking the toolbar icon tells the active tab's content script to toggle the sidebar
browser.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return
  try {
    await browser.tabs.sendMessage(tab.id, { type: 'TOGGLE_SIDEBAR' } satisfies ContentMessage)
  } catch {
    // Page may not support content scripts (e.g. about:, file:, chrome:)
  }
})

// Long-lived port from sidebar: receives a SummarizeRequest, streams chunks back
browser.runtime.onConnect.addListener((port) => {
  if (port.name !== 'summarize') return

  port.onMessage.addListener(async (msg: SummarizeRequest) => {
    const { text, title, settings } = msg
    const controller = new AbortController()

    port.onDisconnect.addListener(() => controller.abort())

    try {
      const { systemPrompt, userMessage } = buildPrompt(text, title, settings.targetLanguage)

      const streamOpts = {
        apiKey: settings.provider === 'anthropic' ? settings.anthropicKey : settings.openaiKey,
        model: settings.provider === 'anthropic' ? settings.anthropicModel : settings.openaiModel,
        systemPrompt,
        userText: userMessage,
        signal: controller.signal,
      }

      const stream = settings.provider === 'anthropic'
        ? streamAnthropic(streamOpts)
        : streamOpenAI(streamOpts)

      for await (const delta of stream) {
        port.postMessage({ type: 'CHUNK', delta } satisfies PortMessage)
      }
      port.postMessage({ type: 'DONE' } satisfies PortMessage)
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return
      port.postMessage({ type: 'ERROR', message: (err as Error).message } satisfies PortMessage)
    }
  })
})
