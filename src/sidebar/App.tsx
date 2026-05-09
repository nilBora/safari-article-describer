// src/sidebar/App.tsx
import { useState, useEffect, useRef, useCallback } from 'react'
import browser from 'webextension-polyfill'
import { loadSettings } from '../lib/storage'
import type {
  FromSidebarMessage,
  ToSidebarMessage,
  ArticlePayload,
  PortMessage,
  SummarizeRequest,
} from '../lib/messaging'

type Status = 'idle' | 'loading' | 'streaming' | 'done' | 'error'

interface Summary {
  tldr: string
  points: string[]
}

export function App() {
  const [status, setStatus] = useState<Status>('idle')
  const [summary, setSummary] = useState<Summary>({ tldr: '', points: [] })
  const [rawText, setRawText] = useState('')
  const [error, setError] = useState('')
  const portRef = useRef<browser.Runtime.Port | null>(null)
  const articleRef = useRef<ArticlePayload | null>(null)

  const requestArticle = useCallback(() => {
    const msg: FromSidebarMessage = { type: 'REQUEST_ARTICLE' }
    window.parent.postMessage(msg, '*')
  }, [])

  // On mount: request article from content script
  useEffect(() => {
    requestArticle()

    const onMessage = (event: MessageEvent<ToSidebarMessage>) => {
      if (event.data?.type !== 'ARTICLE_DATA') return
      const payload = event.data.payload

      if (!payload) {
        setError('Could not extract article text from this page.')
        setStatus('error')
        return
      }

      articleRef.current = payload
      void startSummarize(payload)
    }

    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function startSummarize(article: ArticlePayload) {
    portRef.current?.disconnect()
    portRef.current = null
    setStatus('loading')
    setSummary({ tldr: '', points: [] })
    setRawText('')
    setError('')

    const settings = await loadSettings()
    const activeKey = settings.provider === 'anthropic' ? settings.anthropicKey : settings.openaiKey

    if (!activeKey) {
      const providerName = settings.provider === 'anthropic' ? 'Anthropic' : 'OpenAI'
      setError(`No ${providerName} API key configured. Open extension options to add one.`)
      setStatus('error')
      return
    }

    const port = browser.runtime.connect({ name: 'summarize' })
    portRef.current = port
    let accumulated = ''

    port.onDisconnect.addListener(() => {
      if (portRef.current === port) {
        portRef.current = null
        setError('Connection lost. Click Retry to try again.')
        setStatus('error')
      }
    })

    port.onMessage.addListener((msg: PortMessage) => {
      if (msg.type === 'CHUNK') {
        setStatus('streaming')
        accumulated += msg.delta
        setRawText(accumulated)
        setSummary(parseSummary(accumulated))
      } else if (msg.type === 'DONE') {
        setStatus('done')
        setSummary(parseSummary(accumulated))
        port.disconnect()
        portRef.current = null
      } else if (msg.type === 'ERROR') {
        setError(msg.message)
        setStatus('error')
        port.disconnect()
        portRef.current = null
      }
    })

    const request: SummarizeRequest = { text: article.text, title: article.title, settings }
    port.postMessage(request)
  }

  function cancel() {
    portRef.current?.disconnect()
    portRef.current = null
    setStatus('idle')
  }

  function retry() {
    setSummary({ tldr: '', points: [] })
    setError('')
    setRawText('')
    if (articleRef.current) {
      void startSummarize(articleRef.current)
    } else {
      requestArticle()
    }
  }

  const isActive = status === 'loading' || status === 'streaming'

  return (
    <div className="sidebar">
      <header className="sidebar-header">
        <span className="sidebar-title">Article Describer</span>
        <div className="sidebar-actions">
          {isActive && (
            <button className="btn-ghost" onClick={cancel}>Cancel</button>
          )}
          {!isActive && (
            <button className="btn-ghost" onClick={retry}>
              {status === 'error' ? 'Retry' : 'Refresh'}
            </button>
          )}
        </div>
      </header>

      <main className="sidebar-body">
        {status === 'idle' && (
          <p className="hint">Click Refresh to summarize this page.</p>
        )}

        {status === 'loading' && (
          <div className="loading">
            <div className="spinner" />
            <p>Analyzing article…</p>
          </div>
        )}

        {status === 'error' && (
          <div className="error-box">
            <p className="error-text">{error}</p>
          </div>
        )}

        {(status === 'streaming' || status === 'done') && (
          <>
            {summary.tldr && (
              <section className="section">
                <h2 className="section-title">TL;DR</h2>
                <p className="tldr-text">{summary.tldr}</p>
              </section>
            )}

            {summary.points.length > 0 && (
              <section className="section">
                <h2 className="section-title">Key points</h2>
                <ul className="points-list">
                  {summary.points.map((point, i) => (
                    <li key={i} className="point-item">{point}</li>
                  ))}
                </ul>
              </section>
            )}

            {status === 'streaming' && summary.tldr === '' && (
              <p className="generating">Generating…</p>
            )}
          </>
        )}

        {status === 'done' && rawText && (
          <button
            className="btn-copy"
            onClick={() => void navigator.clipboard.writeText(rawText)}
          >
            Copy full summary
          </button>
        )}
      </main>
    </div>
  )
}

function parseSummary(text: string): Summary {
  const tldrMatch = text.match(/## TL;DR\n([\s\S]*?)(?=##|$)/)
  const pointsMatch = text.match(/## Key points\n([\s\S]*)$/)

  const tldr = tldrMatch?.[1]?.trim() ?? ''
  const points = (pointsMatch?.[1] ?? '')
    .split('\n')
    .filter((l) => l.startsWith('- '))
    .map((l) => l.slice(2).trim())
    .filter(Boolean)

  return { tldr, points }
}
