// Audit helper: full-page Chromium screenshots at several widths, plus layout
// metrics. Not part of the app. Usage: bun audit/shoot.mjs <prefix> [widths...]
//
// Chrome is launched headless with a throwaway profile, driven over the
// DevTools protocol, and asked for exact content-height captures.

import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const PORT = 9333
const prefix = process.argv[2] ?? 'after'
const widths = (process.argv.slice(3).length ? process.argv.slice(3) : ['375', '768', '1280', '1536']).map(Number)
const base = process.env.BASE ?? 'http://127.0.0.1:5173/'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const profile = mkdtempSync(join(tmpdir(), 'buildloop-audit-'))
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
)

async function waitForChrome() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      if (response.ok) return await response.json()
    } catch {
      // not up yet
    }
    await sleep(250)
  }
  throw new Error('Chrome did not expose its debugging port')
}

function connect(url) {
  const socket = new WebSocket(url)
  let id = 0
  const pending = new Map()
  const listeners = new Map()
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const messageId = ++id
      pending.set(messageId, { resolve, reject })
      socket.send(JSON.stringify({ id: messageId, method, params }))
    })
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) reject(new Error(message.error.message))
      else resolve(message.result)
      return
    }
    if (message.method && listeners.has(message.method)) {
      listeners.get(message.method).forEach((fn) => fn(message.params))
      listeners.delete(message.method)
    }
  })
  const once = (method) =>
    new Promise((resolve) => {
      const list = listeners.get(method) ?? []
      list.push(resolve)
      listeners.set(method, list)
    })
  const open = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  return { socket, send, once, open }
}

const version = await waitForChrome()

for (const width of widths) {
  const target = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json())
  const cdp = connect(target.webSocketDebuggerUrl)
  await cdp.open
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  })
  const loaded = cdp.once('Page.loadEventFired')
  await cdp.send('Page.navigate', { url: base })
  await loaded
  // Let the entrance animations and count-ups settle.
  await sleep(2600)

  const metrics = await cdp.send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => {
      const doc = document.documentElement;
      const targets = [...document.querySelectorAll('a,button,input,textarea,[role="button"]')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 44; })
        .map((el) => ({ text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height) }));
      const overflow = [...document.querySelectorAll('main *')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > doc.clientWidth + 1 && getComputedStyle(el).position !== 'fixed'; })
        .slice(0, 6)
        .map((el) => ({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 60), right: Math.round(el.getBoundingClientRect().right) }));
      return {
        width: innerWidth,
        scrollWidth: doc.scrollWidth,
        height: doc.scrollHeight,
        sections: [...document.querySelectorAll('main > section')].map((s) => s.id),
        metrics: [...document.querySelectorAll('#metrics dd')].map((el) => el.textContent),
        h1: document.querySelector('h1')?.textContent?.slice(0, 80) ?? null,
        h2s: [...document.querySelectorAll('h2')].map((el) => el.textContent.slice(0, 40)),
        smallTargets: targets,
        overflow,
        faqOpen: !!document.querySelector('[aria-expanded="true"][aria-controls]'),
        footerColumns: (() => { const el = document.querySelector('footer .grid'); return el ? getComputedStyle(el).gridTemplateColumns : null })(),
      };
    })()`,
  })
  const info = metrics.result.value
  console.log(JSON.stringify(info, null, 2))

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height: Math.min(info.height, 16000),
    deviceScaleFactor: 1,
    mobile: false,
  })
  await sleep(400)
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })
  writeFileSync(`audit/${prefix}-${width}.png`, Buffer.from(shot.data, 'base64'))
  if (width === 375 && process.env.SCROLL) {
    const samples = await cdp.send('Runtime.evaluate', {
      returnByValue: true,
      awaitPromise: true,
      expression: `(async () => {
        const section = document.getElementById('metrics');
        if (!section) return { error: 'no metrics' };
        window.scrollTo(0, section.offsetTop - 100);
        const read = () => [...document.querySelectorAll('#metrics dd')].map((el) => el.textContent);
        const out = { start: read() };
        await new Promise((r) => setTimeout(r, 350));
        out.mid = read();
        await new Promise((r) => setTimeout(r, 1600));
        out.end = read();
        return out;
      })()`,
    })
    console.log('counter', JSON.stringify(samples.result.value))
  }

  if (width === 375) {
    // Back to a phone-sized viewport for the drawer shot.
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    })
    await cdp.send('Runtime.evaluate', { expression: 'window.scrollTo(0, 0)' })
    await sleep(250)
    const drawer = await cdp.send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(async () => {
        const button = document.querySelector('[aria-controls="mobile-menu"]');
        if (!button) return { error: 'no menu button' };
        button.click();
        await new Promise((r) => setTimeout(r, 500));
        const panel = document.getElementById('mobile-menu');
        if (!panel) return { error: 'no drawer' };
        const r = panel.getBoundingClientRect();
        const links = [...panel.querySelectorAll('a, button')].map((el) => ({ text: (el.textContent || '').trim().slice(0, 24), h: Math.round(el.getBoundingClientRect().height) }));
        return { open: true, top: Math.round(r.top), right: Math.round(r.right), width: Math.round(r.width), scrollWidth: panel.scrollWidth, clientWidth: panel.clientWidth, links };
      })()`,
      awaitPromise: true,
    })
    console.log('drawer', JSON.stringify(drawer.result.value))
    const drawerShot = await cdp.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(`audit/${prefix}-375-drawer.png`, Buffer.from(drawerShot.data, 'base64'))
  }

  await cdp.send('Page.close')
  cdp.socket.close()
}

chrome.kill()
console.log(`saved audit/${prefix}-*.png`)
