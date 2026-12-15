import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { showStartupError } from '../src/startup-error'

test('startup failures show an accessible localized warning and offer a user-initiated reload', () => {
  for (const [pathname, label] of [
    ['/app/', 'Reload page'],
    ['/app/es/tools/word-counter/', 'Recargar página'],
    ['/app/fr/', 'Recharger la page'],
    ['/app/pt-br/', 'Recarregar página'],
    ['/app/zh-cn/', '重新加载页面'],
    ['/app/constructor/', 'Reload page'],
  ]) {
    const dom = new JSDOM('<div id="root"><main>Existing content</main></div>', {
      url: `https://texttoools.com${pathname}`,
    })
    const root = dom.window.document.getElementById('root')
    assert.ok(root)
    let reloads = 0
    showStartupError(root, '/app/', () => { reloads++ })
    const alert = dom.window.document.querySelector('[role="alert"]')
    const button = alert?.querySelector('button')
    assert.ok(alert?.textContent?.trim())
    assert.equal(button?.textContent, label)
    assert.equal(dom.window.document.querySelector('main')?.textContent, 'Existing content')
    assert.equal(reloads, 0)
    button?.click()
    assert.equal(reloads, 1)
    dom.window.close()
  }
})
