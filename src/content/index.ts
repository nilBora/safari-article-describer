// src/content/index.ts
import browser from 'webextension-polyfill'
import { extractArticle } from '../lib/extract'
import type { ContentMessage, FromSidebarMessage, ToSidebarMessage } from '../lib/messaging'

// Guard against double-injection: Safari can re-inject the content script after
// extension reloads or in other edge cases. Two injections = two iframes on the
// page overlapping at the same fixed position = two concurrent LLM streams
// rendering on top of each other. DOM attributes are shared across the isolated
// content-script worlds, so this marker is visible to every injected instance.
if (document.documentElement.hasAttribute('data-article-describer-injected')) {
  // Another instance is already running — silently skip setup.
} else {
  document.documentElement.setAttribute('data-article-describer-injected', '1')
  init()
}

function init(): void {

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

  const alreadyExisted = !!iframeEl
  const iframe = ensureSidebar()
  sidebarVisible = !sidebarVisible
  hostEl!.style.display = sidebarVisible ? 'block' : 'none'

  // On first open (alreadyExisted=false) React will mount and call requestArticle(),
  // which we answer below. Only send proactively on subsequent shows so we never
  // send two ARTICLE_DATA messages for the same open.
  if (sidebarVisible && alreadyExisted) {
    sendArticleToSidebar(iframe)
  }
})

function getSidebarOrigin(): string {
  return new URL(browser.runtime.getURL('src/sidebar/index.html')).origin
}

function sendArticleToSidebar(iframe: HTMLIFrameElement): void {
  if (!iframe.contentWindow) return
  const payload = extractArticle()
  const msg: ToSidebarMessage = { type: 'ARTICLE_DATA', payload }
  iframe.contentWindow.postMessage(msg, getSidebarOrigin())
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

}  // end init()
