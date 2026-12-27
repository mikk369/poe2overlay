import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { parseItem } from '../packages/item-parser/index.ts'
import { boundedJson, hour, validCatalog } from '../packages/market-providers/catalog.ts'
import { normalize } from '../packages/market-providers/ninja.ts'
import { aggregate, materialQuote, supported } from '../packages/market-providers/match.ts'
import { overviewCache } from '../apps/economy-service/cache.ts'
import { economyServer, withLocalEconomy } from '../apps/economy-service/server.ts'
import { economyClient } from '../apps/desktop/src/main/economy.ts'

const fixture = file => readFileSync(new URL('../fixtures/' + file, import.meta.url), 'utf8')
const exchange = JSON.parse(fixture('market/exchange.json'))
const accessories = JSON.parse(fixture('market/accessories.json'))
const currency = parseItem(fixture('items/currency.txt'))
const ring = parseItem('Item Class: Rings\nRarity: Unique\nWinter Eye\nRuby Ring\n--------\nItem Level: 78')
const now = Date.now()
const contact = 'https://example.test/contact'
const league = 'A & B'
const list = [{id:league, name:'Test league'}]
const catalog = normalize(exchange, league, 'Currency', now)
const unique = normalize(accessories, league, 'UniqueAccessories', now)

test('exchange volumes are separate from listing counts, conversions use the supplied core', () => {
  const result = aggregate(currency, catalog, '', now)
  assert.equal(result.row.volume,82.4)
  assert.equal(result.row.listings,undefined)
  assert.deepEqual(result.amounts.map(a => [a.unit,a.each,a.total]),
    [['Divine',0.25,1.75],['Exalted',10,70],['Chaos',2.5,17.5]])
  assert.equal(aggregate(currency, {...catalog,rates:{}}, '', now).amounts.length,1)
  assert.match(aggregate(currency,catalog,'',now+hour).error,/Stale/)
  assert.match(aggregate(currency,catalog,'',now-1).error,/clock/)
  for (const patch of [{volume:0},{price:undefined},{name:'Other'},{variant:'new'}])
    assert.ok(aggregate(currency,{...catalog,rows:[{...catalog.rows[0],...patch}]},'',now).error)
  for (const patch of [{states:['Corrupted']},{stack:undefined},{category:undefined},{rarity:'Rare'}])
    assert.deepEqual(supported({...currency,...patch}),[])
})

test('craft costs use one plain currency with volume and a fresh observation', () => {
  const name = 'Orb of Transmutation'
  const {row,amounts} = materialQuote(name,catalog,now)
  assert.deepEqual(amounts.find(a => a.unit === 'Chaos'),{unit:'Chaos',each:1.25,total:1.25})
  for (const patch of [{volume:undefined},{base:'Boots'},{variant:'special'},{corrupted:false}])
    assert.ok(materialQuote(name,{...catalog,rows:[{...row,...patch}]},now).error)
  assert.ok(materialQuote(name,{...catalog,category:'Runes'},now).error)
  assert.match(materialQuote(name,{...catalog,rows:[row,row]},now).error,/Ambiguous/)
  assert.match(materialQuote(name,catalog,now+hour).error,/Stale/)
})

test('a reference orb keeps its exact stack size despite rounded exchange prices', () => {
  const item = parseItem(fixture('items/currency.txt').replace('Example Orb','Exalted Orb'))
  const data = {...catalog, rates:{Exalted:30,Chaos:12}, rows:[{name:item.name,price:0.03333,volume:2}]}
  assert.deepEqual(aggregate(item,data,'',now).amounts.find(a => a.unit === 'Exalted'),
    {unit:'Exalted',each:1,total:7})
  assert.match(aggregate(item,{...data,rates:{Exalted:3}},'',now).error,/inconsistent/i)
  assert.deepEqual(aggregate(item,{...data,rates:{}},'',now).amounts.map(a=>a.unit),['Divine'])
})

test('unique matches require exact variant, base, category, corruption and sufficient listings', () => {
  const result = aggregate(ring, unique, 'Frost', now)
  assert.deepEqual(result.amounts.map(a => a.total),[12,6])
  assert.equal(aggregate({...ring,states:['Corrupted']},unique,'Frost',now).row.price,4)
  assert.match(aggregate(ring, unique, 'Cold', now).error,/Insufficient/)
  assert.ok(aggregate(ring, unique, '', now).error)
  assert.ok(aggregate(ring, {...unique,category:'UniqueWeapons'}, 'Frost', now).error)
  assert.ok(aggregate(ring, {...unique,rows:[{...unique.rows[0],corrupted:undefined}]}, 'Frost', now).error)
  assert.match(aggregate(ring, {...unique,rows:[...unique.rows,unique.rows[0]]}, 'Frost', now).error,/Ambiguous/)
  for (const item of [parseItem(fixture('items/drift.txt')), {...ring,states:['Unidentified']},{...ring,base:undefined}])
    assert.ok(aggregate(item,unique,'Frost',now).error)
})

test('provider and client reject changed schemas, oversized responses and mismatched catalogs', async () => {
  for (const patch of [{core:{}},{lines:null},{items:[]},{core:{primary:'unknown'}}])
    assert.throws(() => normalize({...exchange,...patch},league,'Currency',now))
  for (const patch of [{league:'Other'},{category:'Runes'},{rates:{Divine:2}},{rows:[{name:'a',price:0}]}])
    assert.equal(validCatalog({...catalog,...patch},league,'Currency'),false)
  await assert.rejects(boundedJson(new Response('123456'),5),/Oversized/)
  assert.throws(() => overviewCache(''))
})

test('backend coalesces requests, honors Age and ETag, and never redates a 304', async () => {
  let time = now
  let calls = 0
  const get = overviewCache(contact, async (url,opts) => {
    calls++
    assert.ok(opts.headers.get('user-agent').includes(contact))
    assert.equal(opts.redirect,'error')
    if (calls === 1) return Response.json(exchange,{headers:{ETag:'"v1"',Age:'30','Cache-Control':'public, max-age=300'}})
    assert.equal(opts.headers.get('if-none-match'),'"v1"')
    return new Response(null,{status:304})
  }, () => time)
  const read = () => get('example',(data,stamp) => normalize(data,league,'Currency',stamp))
  const [a,b] = await Promise.all([read(),read()])
  assert.equal(a,b)
  assert.equal(a.observed, now-30000)
  time += 269000
  await read()
  assert.equal(calls,1)
  time += 1000
  assert.equal((await read()).observed,a.observed)
  assert.equal(calls,2)
})

test('429 cooldown applies across categories and respects Retry-After', async () => {
  let calls = 0
  let time = now
  const get = overviewCache(contact,async () => {
    calls++
    return new Response(null,{status:429,headers:{'Retry-After':'700'}})
  },() => time)
  await assert.rejects(get('a',String),{retry:700})
  time += 699000
  await assert.rejects(get('b',String),{retry:1})
  assert.equal(calls,1)
})

test('no-store and local request caps prevent stale reuse and bursts', async () => {
  let time = now
  let calls = 0
  const get = overviewCache(contact, async () => {
    calls++
    return Response.json(calls, {headers:{'Cache-Control':'no-store'}})
  }, () => time)
  for (let i=1; i<=10; i++) assert.equal(await get('example', Number),i)
  await assert.rejects(get('other', Number), {retry:300})
  assert.equal(calls,10)
  time += 300000
  assert.equal(await get('example', Number),11)
})

test('desktop rejects unapproved routes and league IDs, handles offline and invalid data', async () => {
  for (const value of [undefined, 'http://example.test', 'https://poe.ninja', 'https://user@example.test', 'https://example.test/api']) {
    const client = economyClient(value, () => assert.fail('Unexpected network request'))
    assert.equal(client.enabled,false)
    assert.ok((await client.leagues()).error)
  }
  const offline = economyClient('https://example.test',async () => { throw Error('Offline') })
  assert.match((await offline.leagues()).error,/offline/)
  let calls = 0
  const client = economyClient('https://example.test',async () => {
    calls++
    return Response.json(calls === 1 ? list : {...catalog,league:'different'})
  })
  assert.ok((await client.overview(league,'Currency')).error)
  await client.leagues()
  assert.ok((await client.overview('Other','Currency')).error)
  assert.ok((await client.overview(league,'unknown')).error)
  assert.equal(calls,1)
  assert.ok((await client.overview(league,'Currency')).error)
})

test('local development session makes no automatic requests and closes on desktop failure', async () => {
  let endpoint
  let calls = 0
  await assert.rejects(withLocalEconomy(contact, async origin => {
    endpoint = origin
    assert.equal(calls,0)
    assert.deepEqual((await economyClient(origin).leagues()).data,list)
    throw Error('Desktop stopped')
  },async () => { calls++; return Response.json(list) }),/Desktop stopped/)
  assert.equal(calls,1)
  assert.match((await economyClient(endpoint).leagues()).error,/offline/)
})

test('desktop to loopback backend uses fixed routes and never sends item details', async t => {
  const paths = []
  const server = economyServer(contact, async url => {
    paths.push(url)
    return Response.json(url.endsWith('/leagues') ? list : url.includes('/exchange/') ? exchange : accessories)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:' + server.address().port
  const client = economyClient(origin)
  assert.deepEqual((await client.leagues()).data,list)
  assert.equal((await fetch(origin+'/v1/overview?league=Missing&type=Currency')).status,400)
  assert.equal((await fetch(origin+'/v1/overview?league=A&type=Unknown')).status,400)
  const {data} = await client.overview(league,'Currency')
  assert.equal(aggregate(currency,data,'',Date.now()).amounts[0].total,1.75)
  const result = await client.overview(league,'UniqueAccessories')
  assert.equal(aggregate(ring,result.data,'Frost',Date.now()).row.price,12)
  await client.overview(league,'Currency')
  assert.deepEqual(paths,['leagues','exchange/current/overview?league=A+%26+B&type=Currency',
    'stash/current/item/overview?league=A+%26+B&type=UniqueAccessories'].map(path=>'https://poe.ninja/poe2/api/economy/'+path))
})
