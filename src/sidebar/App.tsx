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

interface Section {
  heading: string
  content: string
}

export function App() {
  const [status, setStatus] = useState<Status>('idle')
  const [sections, setSections] = useState<Section[]>([])
  const [rawText, setRawText] = useState('')
  const [error, setError] = useState('')
  const portRef = useRef<browser.Runtime.Port | null>(null)
  const articleRef = useRef<ArticlePayload | null>(null)
  const requestIdRef = useRef(0)
  const lastArticleRef = useRef<{ key: string; time: number } | null>(null)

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

      const key = `${payload.title}::${payload.text.length}::${payload.text.slice(0, 64)}`
      const last = lastArticleRef.current
      if (last && last.key === key && Date.now() - last.time < 2000) {
        return
      }
      lastArticleRef.current = { key, time: Date.now() }

      articleRef.current = payload
      void startSummarize(payload)
    }

    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function startSummarize(article: ArticlePayload) {
    const myId = ++requestIdRef.current

    portRef.current?.disconnect()
    portRef.current = null
    setStatus('loading')
    setSections([])
    setRawText('')
    setError('')

    const settings = await loadSettings()
    if (myId !== requestIdRef.current) return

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
      if (myId !== requestIdRef.current) return
      if (portRef.current === port) {
        portRef.current = null
        setError('Connection lost. Click Retry to try again.')
        setStatus('error')
      }
    })

    port.onMessage.addListener((msg: PortMessage) => {
      if (myId !== requestIdRef.current || portRef.current !== port) return
      if (msg.type === 'CHUNK') {
        setStatus('streaming')
        accumulated += msg.delta
        setRawText(accumulated)
        setSections(parseSections(accumulated))
      } else if (msg.type === 'DONE') {
        portRef.current = null
        port.disconnect()
        setStatus('done')
        setSections(parseSections(accumulated))
      } else if (msg.type === 'ERROR') {
        portRef.current = null
        port.disconnect()
        setError(msg.message)
        setStatus('error')
      }
    })

    const request: SummarizeRequest = { text: article.text, title: article.title, settings }
    port.postMessage(request)
  }

  function cancel() {
    requestIdRef.current++
    const p = portRef.current
    portRef.current = null
    p?.disconnect()
    setStatus('idle')
  }

  function retry() {
    setSections([])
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
          <button
            className="btn-ghost"
            title="Settings"
            onClick={() => void browser.runtime.openOptionsPage()}
          >⚙</button>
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
            {error.includes('API key') && (
              <button
                className="btn-primary"
                onClick={() => void browser.runtime.openOptionsPage()}
              >
                Open Settings
              </button>
            )}
          </div>
        )}

        {(status === 'streaming' || status === 'done') && (
          <>
            {sections.map(({ heading, content }, i) => (
              <section key={i} className="section">
                <h2 className="section-title">{heading}</h2>
                <SectionContent content={content} />
              </section>
            ))}
            {status === 'streaming' && sections.length === 0 && (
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

function parseSections(text: string): Section[] {
  return text
    .split(/\n(?=## )/)
    .map((part) => {
      const nl = part.indexOf('\n')
      if (nl === -1) return null
      const heading = part.slice(0, nl).replace(/^## /, '').trim()
      const content = part.slice(nl + 1).trim()
      return content ? { heading, content } : null
    })
    .filter((s): s is Section => s !== null)
}

function SectionContent({ content }: { content: string }) {
  const lines = content.split('\n')
  const bullets = lines.filter((l) => /^[-•]\s/.test(l))
  const isBulletList = bullets.length > 0 && bullets.length >= lines.filter(Boolean).length * 0.6

  if (isBulletList) {
    return (
      <ul className="points-list">
        {lines
          .filter((l) => /^[-•]\s/.test(l))
          .map((l, i) => (
            <li key={i} className="point-item">{l.replace(/^[-•]\s+/, '')}</li>
          ))}
      </ul>
    )
  }

  return (
    <div className="section-text">
      {lines.filter(Boolean).map((l, i) => (
        <p key={i} className="section-para">{l}</p>
      ))}
    </div>
  )
}
