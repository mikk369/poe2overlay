import { boundedJson, record } from '../../../../packages/market-providers/catalog.ts'
import type { Result } from '../../../../packages/market-providers/catalog.ts'
import { bands, gearAge, gearCatalog, GearPublicationError, listings } from '../../../../packages/market-providers/gear.ts'
import type { GearCatalog, Listings } from '../../../../packages/market-providers/gear.ts'

class ProviderError extends Error {}

// POE2FUN's public, stateless Streamable HTTP service. Never accept a tool, URL,
// provider payload or arbitrary item text from the renderer.
export function gearClient(request = fetch, clock = Date.now) {
  let catalog:GearCatalog | undefined
  let refreshAfter = 0
  const cache = new Map<number,Listings>()
  let busy = false
  let next = 0
  let initialized = false
  let serial = 0

  async function rpc(method:string, params:object) {
    const id = method === 'notifications/initialized' ? undefined : ++serial
    const response = await request('https://poe2fun.com/api/mcp',{
      method:'POST', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',
        'MCP-Protocol-Version':'2025-06-18','User-Agent':'killroy-private-beta/0.1'},
      body:JSON.stringify({jsonrpc:'2.0',id,method,params})
    }).catch((error:unknown) => {
      throw new ProviderError(error instanceof Error && error.name === 'TimeoutError'
        ? 'Request timed out.' : 'Connection failed. Check your internet connection.')
    })
    const retry = response.headers.get('retry-after')
    if (retry) {
      const until = /^\d+$/.test(retry) ? clock() + Number(retry)*1000 : Date.parse(retry)
      if (Number.isFinite(until)) next = Math.max(next,until)
    }
    if (id === undefined && response.ok) {
      await response.body?.cancel()
      return {}
    }
    if (response.status !== 200) {
      if ([403,429].includes(response.status)) next = Math.max(next,clock()+300000)
      await response.body?.cancel()
      throw new ProviderError(response.status === 429 ? 'Rate limit reached (HTTP 429).' :
        'Request failed (HTTP ' + response.status + ').')
    }
    const message = await boundedJson(response,512000)
    if (!record(message) || message.id !== id || message.jsonrpc !== '2.0' || !record(message.result)) throw Error()
    if (message.result.isError) throw new ProviderError('Provider could not complete the lookup.')
    return message.result
  }

  async function call(name:'gear_catalog'|'gear_listings', args:object) {
    if (!initialized) {
      const hello = await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},
        clientInfo:{name:'killroy-private-beta',version:'0.1.0'}})
      if (hello.protocolVersion !== '2025-06-18' || !record(hello.capabilities) || !hello.capabilities.tools) throw Error()
      if (clock() < next) throw Error()
      await rpc('notifications/initialized',{})
      initialized = true
    }
    if (clock() < next) throw Error()
    const result = await rpc('tools/call',{name,arguments:args})
    if (!Array.isArray(result.content) || result.content.length !== 1 ||
        result.content[0]?.type !== 'text' || typeof result.content[0].text !== 'string') throw Error()
    return JSON.parse(result.content[0].text) as unknown
  }

  async function guarded<T>(load:()=>Promise<T>, delay = 5000):Promise<Result<T>> {
    if (busy) return {error:'POE2FUN is busy. Finish the current check first.'}
    if (clock() < next) return {error:'POE2FUN paused until ' + new Date(next).toLocaleTimeString()}
    busy = true
    try { return {data:await load()} }
    catch (error) {
      next = Math.max(next,clock()+60000)
      const reason = error instanceof ProviderError || error instanceof GearPublicationError
        ? error.message : 'Unexpected response format.'
      return {error:'POE2FUN · ' + reason + ' Retry after ' + new Date(next).toLocaleTimeString()}
    } finally {
      next = Math.max(next,clock()+delay)
      busy = false
    }
  }
  return {
    async league():Promise<Result<GearCatalog>> {
      if (catalog && gearAge(catalog.observed,clock()) === 'current') return {data:catalog}
      if (clock() < refreshAfter)
        return {error:'Check for a newer POE2FUN snapshot after ' + new Date(refreshAfter).toLocaleTimeString()}
      return guarded(async () => {
        const latest = gearCatalog(await call('gear_catalog',{}),clock())
        refreshAfter = clock() + 60000
        if (catalog && catalog.batch === latest.batch && catalog.league === latest.league &&
            catalog.observed === latest.observed) return catalog
        catalog = latest
        cache.clear()
        return catalog
      },0)
    },
    async asks(batch:unknown,index:unknown,mode:unknown = 'current'):Promise<Result<Listings>> {
      const active = catalog
      if (!active || (mode !== 'current' && mode !== 'historical') ||
          gearAge(active.observed,clock()) !== mode || active.batch !== batch || typeof index !== 'number' ||
          !Number.isInteger(index) || index < 0 || index >= active.bases.length)
        return {error:'Load the current POE2FUN league and verify the base.'}
      const saved = cache.get(index)
      if (saved) return {data:saved}
      const target = active.bases[index]
      return guarded(async () => {
        const input = await call('gear_listings',{category:target.category,base:target.base,
          batchId:active.batch,bands,limit:5,detail:'compact'})
        const data = listings(input,clock(),active,target,mode)
        if (cache.size >= 24) cache.delete(cache.keys().next().value!)
        cache.set(index,data)
        return data
      })
    }
  }
}
