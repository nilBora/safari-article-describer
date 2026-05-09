// tests/lib/storage.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock webextension-polyfill before importing storage
vi.mock('webextension-polyfill', () => ({
  default: {
    storage: {
      local: {
        get: vi.fn(),
        set: vi.fn(),
      },
    },
  },
}))

import browser from 'webextension-polyfill'
import { loadSettings, saveSettings } from '../../src/lib/storage'
import { DEFAULT_SETTINGS } from '../../src/lib/messaging'

const mockGet = browser.storage.local.get as ReturnType<typeof vi.fn>
const mockSet = browser.storage.local.set as ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.clearAllMocks()
})

describe('loadSettings', () => {
  it('returns DEFAULT_SETTINGS when storage is empty', async () => {
    mockGet.mockResolvedValue({})
    const result = await loadSettings()
    expect(result).toEqual(DEFAULT_SETTINGS)
  })

  it('merges stored values over defaults', async () => {
    mockGet.mockResolvedValue({ settings: { provider: 'openai', targetLanguage: 'Українська' } })
    const result = await loadSettings()
    expect(result.provider).toBe('openai')
    expect(result.targetLanguage).toBe('Українська')
    expect(result.anthropicModel).toBe(DEFAULT_SETTINGS.anthropicModel) // unchanged default
  })
})

describe('saveSettings', () => {
  it('calls browser.storage.local.set with the settings object', async () => {
    mockSet.mockResolvedValue(undefined)
    await saveSettings({ ...DEFAULT_SETTINGS, targetLanguage: 'Deutsch' })
    expect(mockSet).toHaveBeenCalledWith({
      settings: expect.objectContaining({ targetLanguage: 'Deutsch' }),
    })
  })
})
