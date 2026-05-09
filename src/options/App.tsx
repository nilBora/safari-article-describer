// src/options/App.tsx
import { useState, useEffect } from 'react'
import { loadSettings, saveSettings } from '../lib/storage'
import { DEFAULT_SETTINGS, type Settings } from '../lib/messaging'

const PRESET_LANGUAGES = ['English', 'Українська', 'Polski', 'Español', 'Deutsch', 'Français', 'Italiano', '日本語', '中文']
const ANTHROPIC_MODELS = ['claude-opus-4-7', 'claude-sonnet-4-6', 'claude-haiku-4-5-20251001']
const OPENAI_MODELS = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo']

export function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    void loadSettings().then(setSettings)
  }, [])

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSaved(false)
    setSettings((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    await saveSettings(settings)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="options">
      <h1 className="options-title">Article Describer — Settings</h1>

      <form onSubmit={(e) => void handleSave(e)}>
        <section className="card">
          <h2 className="card-title">Provider</h2>

          <label className="field">
            <span className="label">Default provider</span>
            <select
              value={settings.provider}
              onChange={(e) => update('provider', e.target.value as 'anthropic' | 'openai')}
            >
              <option value="anthropic">Anthropic (Claude)</option>
              <option value="openai">OpenAI (GPT)</option>
            </select>
          </label>
        </section>

        <section className="card">
          <h2 className="card-title">Anthropic</h2>

          <label className="field">
            <span className="label">API key</span>
            <input
              type="password"
              placeholder="sk-ant-…"
              value={settings.anthropicKey}
              onChange={(e) => update('anthropicKey', e.target.value)}
              autoComplete="off"
            />
          </label>

          <label className="field">
            <span className="label">Model</span>
            <select
              value={settings.anthropicModel}
              onChange={(e) => update('anthropicModel', e.target.value)}
            >
              {ANTHROPIC_MODELS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
        </section>

        <section className="card">
          <h2 className="card-title">OpenAI</h2>

          <label className="field">
            <span className="label">API key</span>
            <input
              type="password"
              placeholder="sk-…"
              value={settings.openaiKey}
              onChange={(e) => update('openaiKey', e.target.value)}
              autoComplete="off"
            />
          </label>

          <label className="field">
            <span className="label">Model</span>
            <select
              value={settings.openaiModel}
              onChange={(e) => update('openaiModel', e.target.value)}
            >
              {OPENAI_MODELS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
        </section>

        <section className="card">
          <h2 className="card-title">Output language</h2>

          <label className="field">
            <span className="label">Target language</span>
            <div className="lang-row">
              <input
                type="text"
                value={settings.targetLanguage}
                onChange={(e) => update('targetLanguage', e.target.value)}
                placeholder="e.g. Українська"
              />
              <div className="lang-presets">
                {PRESET_LANGUAGES.map((lang) => (
                  <button
                    type="button"
                    key={lang}
                    className={`preset ${settings.targetLanguage === lang ? 'preset--active' : ''}`}
                    onClick={() => update('targetLanguage', lang)}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>
          </label>
        </section>

        <div className="form-footer">
          <button type="submit" className="btn-primary">
            {saved ? 'Saved!' : 'Save settings'}
          </button>
        </div>
      </form>
    </div>
  )
}
