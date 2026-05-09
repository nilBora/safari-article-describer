// src/content/index.ts
import browser from 'webextension-polyfill'
import { extractArticle } from '../lib/extract'
import type { ContentMessage, FromSidebarMessage, ToSidebarMessage } from '../lib/messaging'

let hostEl: HTMLElement | null = null
let iframeEl: HTMLIFrameElement | null = null
let sidebarVisible = false

function ensureSidebar(): HTMLIFrameElement {
  if (iframeEl) return iframeEl

  hostEl = document.createElement('article-describer-host')
  Object.assign(hostEl.style, {
    position: 'fixed',
    top: '0',
    right: '0',
    height: '100vh',
    width: '420px',
    zIndex: '2147483647',
    border: 'none',
    padding: '0',
    margin: '0',
    pointerEvents: 'auto',
  })

  const shadow = hostEl.attachShadow({ mode: 'closed' })

  iframeEl = document.createElement('iframe')
  iframeEl.src = browser.runtime.getURL('src/sidebar/index.html')
  iframeEl.style.cssText = 'border:0;width:100%;height:100%;background:transparent;'
  iframeEl.allow = ''

  shadow.appendChild(iframeEl)
  document.documentElement.appendChild(hostEl)
  return iframeEl
}

// Listen for TOGGLE_SIDEBAR from background
browser.runtime.onMessage.addListener((rawMsg: unknown) => {
  const msg = rawMsg as ContentMessage
  if (msg.type !== 'TOGGLE_SIDEBAR') return

  const iframe = ensureSidebar()
  sidebarVisible = !sidebarVisible
  hostEl!.style.display = sidebarVisible ? 'block' : 'none'

  if (sidebarVisible) {
    sendArticleToSidebar(iframe)
  }
})

function getSidebarOrigin(): string {
  return new URL(browser.runtime.getURL('src/sidebar/index.html')).origin
}

function sendArticleToSidebar(iframe: HTMLIFrameElement): void {
  const payload = extractArticle()
  const msg: ToSidebarMessage = { type: 'ARTICLE_DATA', payload }

  if (iframe.contentWindow) {
    iframe.contentWindow.postMessage(msg, getSidebarOrigin())
  } else {
    iframe.addEventListener('load', () => {
      iframe.contentWindow?.postMessage(msg, getSidebarOrigin())
    }, { once: true })
  }
}

// Listen for REQUEST_ARTICLE from sidebar (in case sidebar needs a refresh)
window.addEventListener('message', (event: MessageEvent<FromSidebarMessage>) => {
  if (event.source !== iframeEl?.contentWindow) return  // only accept from our iframe
  if (event.data?.type !== 'REQUEST_ARTICLE') return
  if (!iframeEl?.contentWindow) return
  const payload = extractArticle()
  const msg: ToSidebarMessage = { type: 'ARTICLE_DATA', payload }
  iframeEl.contentWindow.postMessage(msg, getSidebarOrigin())
})
