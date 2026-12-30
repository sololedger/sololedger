// Planned 9D.2 harness boundary. Original public smoke assertions stay unchanged.
import {test as base, expect} from '@playwright/test'
export const test = base.extend<{networkIsolation: void}>({
  networkIsolation: [async ({context}, use, testInfo) => {
    const denied: string[] = []
    await context.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.port === '3169') return route.continue()
      denied.push(url.origin) // Never record query strings, headers or credentials.
      return route.abort('blockedbyclient')
    })
    await context.routeWebSocket('**/*', route => {
      const url = new URL(route.url())
      if (url.protocol === 'ws:' && url.hostname === '127.0.0.1' && url.port === '3169') route.connectToServer()
      else { denied.push(url.origin); route.close() }
    })
    await use()
    await testInfo.attach('network-isolation', {body: JSON.stringify({denied}), contentType: 'application/json'})
    expect(denied, 'Public smoke must not request hosted services').toEqual([])
  }, {auto: true}],
})
export {expect}
