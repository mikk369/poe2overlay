import { boundedJson, hour } from '../../packages/market-providers/catalog.ts'

type Entry = { data: unknown, etag?: string, until: number, policy: string }
export class Unavailable extends Error {
  retry: number
  constructor(retry: number) {
    super('Economy unavailable')
    this.retry = retry
  }
}

function retryTime(headers: Headers, now: number) {
  const hint = headers.get('retry-after') ?? ''
  const retry = /^\d+$/.test(hint) ? now + Number(hint) * 1000 : Date.parse(hint)
  return Math.max(now + 60000, Number.isFinite(retry) ? retry : 0)
}

function ageMs(headers: Headers, now: number) {
  const date = Date.parse(headers.get('date') ?? '')
  return Math.max(0, Number.isFinite(date) ? now - date : 0, (Number(headers.get('age')) || 0) * 1000)
}

export function overviewCache(contact: string, request = fetch, clock = Date.now) {
  if (contact.length > 180 || !/^(?:https:\/\/[a-z0-9.-]+(?:\/[a-z0-9_./-]*)?|[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]+)$/i.test(contact))
    throw Error('Set KILLROY_CONTACT to a public HTTPS URL or email')
  const cache = new Map<string,Entry>()
  const pending = new Map<string,Promise<unknown>>()
  const starts: number[] = []
  let blockedUntil = 0

  async function load<T>(path: string, parse: (data: unknown, observed: number) => T, old?: Entry) {
    const headers = new Headers({ 'User-Agent': 'killroy-economy/0.1 (' + contact + ')', Accept: 'application/json' })
    if (old?.etag) headers.set('If-None-Match', old.etag)
    const response = await request('https://poe.ninja/poe2/api/economy/' + path,
      { headers, redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(10000) })
    const now = clock()
    const unchanged = response.status === 304 && !!old?.etag
    if (!unchanged && response.status !== 200) {
      await response.body?.cancel()
      blockedUntil = Math.max(blockedUntil, retryTime(response.headers, now),
        response.status === 429 || response.status === 403 ? now + 300000 : 0)
      throw new Unavailable(Math.ceil((blockedUntil - now) / 1000))
    }
    const age = ageMs(response.headers, now)
    const data = unchanged ? old.data : parse(await boundedJson(response, 8_000_000), now - age)
    const policy = response.headers.get('cache-control') ?? (unchanged ? old.policy : '')
    const maxAge = policy.match(/\bs-maxage\s*=\s*"?(\d+)/i) ?? policy.match(/\bmax-age\s*=\s*"?(\d+)/i)
    const expires = Date.parse(response.headers.get('expires') ?? '')
    const ttl = maxAge ? Number(maxAge[1]) * 1000 - age : Number.isFinite(expires) ? expires - now : hour / 2
    const etag = response.headers.get('etag') ?? (unchanged ? old.etag : undefined)
    cache.delete(path)
    if (!/\b(?:private|no-store)\b/i.test(policy)) {
      if (cache.size >= 32) cache.delete(cache.keys().next().value!)
      cache.set(path, { data, etag, policy, until: /\bno-cache\b/i.test(policy) ? now : now + Math.max(0, ttl) })
    }
    return data
  }

  return async function read<T>(path: string, parse: (data: unknown, observed: number) => T): Promise<T> {
    const old = cache.get(path)
    if (old && old.until > clock()) return old.data as T
    const running = pending.get(path)
    if (running) return running as Promise<T>
    if (clock() < blockedUntil) throw new Unavailable(Math.ceil((blockedUntil - clock()) / 1000))
    if (pending.size >= 2) throw new Unavailable(5)
    const now = clock()
    while (starts.length && starts[0] <= now - 300000) starts.shift()
    if (starts.length >= 10) throw new Unavailable(Math.ceil((starts[0] + 300000 - now) / 1000))
    starts.push(now)
    const task = load(path, parse, old).catch(error => {
      blockedUntil = Math.max(blockedUntil, clock() + 60000)
      throw error
    }).finally(() => pending.delete(path))
    pending.set(path, task)
    return task as Promise<T>
  }
}
