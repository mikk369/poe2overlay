import { createServer } from 'node:http'
import { once } from 'node:events'
import { isCategory, leagues } from '../../packages/market-providers/catalog.ts'
import { normalize } from '../../packages/market-providers/ninja.ts'
import { overviewCache, Unavailable } from './cache.ts'

export async function withLocalEconomy<T>(contact: string, run: (origin: string) => Promise<T>, request = fetch) {
  const server = economyServer(contact, request)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('Missing local economy port')
    return await run('http://127.0.0.1:' + address.port)
  } finally {
    server.close()
    server.closeAllConnections()
  }
}

export function economyServer(contact: string, request = fetch, clock = Date.now) {
  const read = overviewCache(contact, request, clock)
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json')
    const fail = (status: number) => res.writeHead(status).end('{}')
    if (req.method !== 'GET' || !req.url || req.url.length > 1024) return fail(400)
    try {
      const url = new URL(req.url, 'http://localhost')
      const league = url.searchParams.get('league')
      const category = url.searchParams.get('type')
      if (req.url === '/v1/leagues') {
        res.end(JSON.stringify(await read('leagues', leagues)))
        return
      }
      if (url.pathname !== '/v1/overview' || url.searchParams.size !== 2 ||
          !league || !isCategory(category)) return fail(400)
      if (!(await read('leagues', leagues)).some(entry => entry.id === league)) return fail(400)
      const route = category.startsWith('Unique') ? 'stash/current/item' : 'exchange/current'
      const path = route + '/overview?' + new URLSearchParams({ league, type: category })
      const data = await read(path, (json, observed) => normalize(json, league, category, observed))
      res.end(JSON.stringify(data))
    } catch (error) {
      if (error instanceof Unavailable) {
        res.setHeader('Retry-After', String(error.retry))
        return fail(429)
      }
      fail(503)
    }
  })
}
