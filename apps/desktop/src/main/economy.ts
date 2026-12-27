import { boundedJson, hour, isCategory, leagues, validCatalog } from '../../../../packages/market-providers/catalog.ts'
import type { Catalog, League, Result } from '../../../../packages/market-providers/catalog.ts'

function proxyOrigin(value: string | undefined) {
  if (!value) return
  try {
    const url = new URL(value)
    const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost'
    if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
        url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
        /(^|\.)poe\.ninja\.?$/i.test(url.hostname)) return
    return url.origin
  } catch { return }
}

export function economyClient(value: string | undefined, request = fetch, clock = Date.now) {
  const origin = proxyOrigin(value)
  let active: League[] = []
  let expires = 0
  let retry = 0
  async function get<T>(path: string, parse: (json: unknown) => T): Promise<Result<T>> {
    if (!origin) return { error: 'Economy service is not configured.' }
    if (clock() < retry) return { error: 'Service busy. Retry after ' + new Date(retry).toLocaleTimeString() }
    try {
      const response = await request(origin + path, { redirect:'error', credentials:'omit', signal: AbortSignal.timeout(15000) })
      if (response.status !== 200) {
        await response.body?.cancel()
        if (response.status === 429) {
          const seconds = Number(response.headers.get('retry-after'))
          retry = clock() + (Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 60) * 1000
          return { error: 'Service busy. Retry after ' + new Date(retry).toLocaleTimeString() }
        }
        return { error: 'Economy unavailable. Check the league or use manual observations.' }
      }
      return { data: parse(await boundedJson(response, 2_000_000)) }
    } catch { return { error: 'Economy service offline or invalid response. Try a manual observation.' } }
  }
  return {
    enabled: !!origin,
    async leagues(): Promise<Result<League[]>> {
      const result = await get('/v1/leagues', leagues)
      if ('data' in result) {
        active = result.data
        expires = clock() + hour
      }
      return result
    },
    async overview(league: unknown, category: unknown): Promise<Result<Catalog>> {
      if (typeof league !== 'string' || !isCategory(category) || expires <= clock() ||
          !active.some(entry => entry.id === league)) return { error: 'Reload leagues and select a supported category.' }
      const params = new URLSearchParams({ league, type: category })
      return get('/v1/overview?' + params, json => {
        if (!validCatalog(json, league, category)) throw Error('Invalid catalog')
        return json
      })
    }
  }
}
