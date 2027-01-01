import test from 'node:test'
import assert from 'node:assert/strict'
import { gearClient } from '../apps/desktop/src/main/gear.ts'
import { compareMods, gearCatalog, identifyBase, listings, rollStops, selectableLines } from '../packages/market-providers/gear.ts'
import { reference } from '../apps/desktop/src/main/references.ts'
import { tooltipStack } from '../packages/item-parser/tooltip.ts'
import { buildLeads } from '../packages/pricing-engine/builds.ts'
import gear from '../fixtures/market/gear.cjs'
import { parseItem } from '../packages/item-parser/index.ts'
import { displayedRollText } from '../packages/market-providers/gear.ts'

const now = Date.parse('2026-01-01T10:00:00Z')
const sample = gear.samples(now)
const catalog = gearCatalog(sample.catalog,now)
const target = catalog.bases[0]

test('only a single supported base is eligible, never a partial name or an inferred rare',()=>{
  const item = {base:gear.base,category:'Wands',states:[],rarity:'Rare'}
  assert.equal(identifyBase(catalog,item),target)
  for (const change of [{rarity:'Unique'},{category:'Bows'},{states:['Unidentified']},{base:'Wand'}])
    assert.equal(identifyBase(catalog,{...item,...change}),undefined)
  assert.equal(identifyBase(catalog,undefined,'An item\nWITHERED WAND\nLevel: 82'),target)
  for (const text of ['Withered Wand of Ice','Wand','Test Wand\nWithered Wand'])
    assert.equal(identifyBase(catalog,undefined,text),undefined)
})

test('league, batch, age, category, band and exact base must agree',()=>{
  const check = changes => listings({...sample.listings,...changes},now,catalog,target)
  for (const changes of [{sample:true},{batchId:16},{season:'Other'},{category:'[Bow]'},
      {asOf:'bad'},{offset:1},{asOf:new Date(now+1).toISOString()},{asOf:new Date(now-3600000).toISOString()},
      {groups:[{...sample.listings.groups[0],base:'Test Wand'}]},{groups:[{base:gear.base,band:'unknown',records:[]}]}])
    assert.throws(()=>check(changes))
  const row = sample.row
  const records = [row,row,{...row,id:'b',price:{amount:5,currency:'chaos'}},
    {...row,id:'c',corrupted:null},{...row,id:'d',ilvl:0}]
  assert.equal(check({groups:[{base:gear.base,band:'2',records}]}).rows.length,1)
  assert.throws(()=>gearCatalog(sample.catalog,now+7200000),/120 minutes old/)
  assert.throws(()=>gearCatalog(sample.catalog,now-1),/future/)
})

test('a delayed league loads, but historical results need separate consent and expire even when cached',async()=>{
  let time = now+70*60000
  const log = []
  const client = gearClient('1.0.0',gear.fixture(now,log),()=>time)
  assert.deepEqual((await client.league()).data,catalog)
  for (const mode of [undefined,'current','expired',true,1,null,{}])
    assert.ok((await client.asks(17,0,mode)).error)
  assert.match((await client.league()).error,/newer/)
  assert.equal(log.length,3)
  assert.equal((await client.asks(17,0,'historical')).data.rows.length,2)
  assert.ok((await client.asks(17,0,'current')).error)
  time = now+7200000
  assert.ok((await client.asks(17,0,'historical')).error)
  assert.equal(log.length,4)
  assert.match((await client.league()).error,/120 minutes old/)
})

test('a delayed batch can be refreshed and a new batch needs current mode', async()=>{
  let time = now+3600000
  const log = []
  const delayed = gear.fixture(now,log)
  const current = gear.fixture(time+60000,log)
  const client = gearClient('1.0.0',(...args)=>(time===now+3600000 ? delayed : current)(...args),()=>time)
  assert.equal((await client.league()).data.observed,now)
  assert.ok((await client.asks(17,0)).error)
  time += 60000
  assert.equal((await client.league()).data.observed,time)
  assert.ok((await client.asks(17,0,'historical')).error)
  assert.equal((await client.asks(17,0,'current')).data.rows.length,2)
})

test('an in-flight listing cannot cross the current cutoff or silently switch mode',async()=>{
  let time = now+3599999
  const request = gear.fixture(now,[])
  const client = gearClient('1.0.0',async (url,options)=>{
    if (JSON.parse(options.body).params.name === 'gear_listings') time++
    return request(url,options)
  },()=>time)
  await client.league()
  assert.match((await client.asks(17,0,'current')).error,/Snapshot changed/)
})

test('provider errors identify the cause without displaying untrusted details',async()=>{
  for (const [request,message] of [
    [async()=>{throw Error('private')}, /Connection failed/],
    [async()=>{throw new DOMException('private','TimeoutError')}, /timed out/],
    [async()=>new Response('private',{status:503}), /HTTP 503/],
    [async()=>Response.json({error:'private'}), /response format/]
  ]) {
    const result = await gearClient('1.0.0',request,()=>now).league()
    assert.match(result.error,message)
    assert.doesNotMatch(result.error,/private/)
  }
})

test('roll matching is exact unless explicitly widened and sign and state tags still matter',()=>{
  const {rows} = listings(sample.listings,now,catalog,target)
  const lines = ['10% increased Cast Speed','10% increased Cast Speed','+8 to Dexterity']
  assert.deepEqual(selectableLines(rows,lines),[lines[0]])
  assert.equal(compareMods(rows[0],lines).length,1)
  assert.equal(compareMods(rows[1],lines).length,0)
  assert.equal(compareMods(rows[1],lines,true).length,1)
  for (const line of ['-12% increased Cast Speed','12% increased Cast Speed (implicit)'])
    assert.equal(compareMods(rows[1],[line],true).length,0)
  assert.deepEqual(buildLeads(lines)[0].evidence,lines.slice(0,2))
})

test('only validated bounds can be omitted and the source lines remain intact',()=>{
  const lines = ['Adds 4(3-5) to 8(7-9) Fire Damage','-1.5(-2.5--1)% to Cold Resistance (implicit)',
    '+8(2-6) to Life','10(,1-15)% increased Speed']
  const item = parseItem(['Rarity: Magic','Bow','--------','{ Prefix Modifier }',...lines].join('\n'))
  assert.deepEqual(item.modifiers.map(displayedRollText),[
    'Adds 4 to 8 Fire Damage','-1.5% to Cold Resistance (implicit)',lines[2],lines[3]])
  assert.deepEqual(item.modifiers.map(l=>l.text),lines)
})

test('a roll floor only relaxes its own single-value line and keeps annotations and signs',()=>{
  const first = '-1.5% to Cold Resistance', second = '+10 to Life'
  const mods = ['-2% to Cold Resistance','-1% to Cold Resistance','+9 to Life',
    '+8% to Cold Resistance','-1% to Cold Resistance (implicit)','-1 to Cold Resistance']
  const row = {mods}
  assert.deepEqual(rollStops([row],first),[-2,-1.5,-1])
  const floors = new Map([[first,-1.5]])
  assert.deepEqual(compareMods(row,[first,second],false,floors),[mods[1]])
  floors.set(second,9)
  assert.deepEqual(compareMods(row,[first,second],false,floors),[mods[1],mods[2]])
  assert.deepEqual(rollStops([{mods:['+1,250 to Life']}],second),[10,1250])
  for (const line of ['Adds 1 to 5 Damage','+12(10-20) to Life','10% increased Level 2 Spell Damage','+1,20 to Life'])
    assert.deepEqual(rollStops([row],line),[])
})

test('MCP receives only provider catalog keys and fixed bands, caches a batch and rejects stale lookups',async()=>{
  let clock = now
  const log = []
  const fixture = gear.fixture(now,log)
  const g = gearClient('1.2.3',async (url,options)=>{
    assert.equal(options.headers['User-Agent'],'killroy/1.2.3')
    return fixture(url,options)
  },()=>clock)
  assert.ok((await g.asks(17,0)).error)
  assert.equal(log.length,0)
  const request = g.league()
  assert.match((await g.league()).error,/busy/)
  assert.deepEqual((await request).data,catalog)
  for (const index of [-1,0.5,2,'Withered Wand',{},null]) assert.ok((await g.asks(17,index)).error)
  assert.ok((await g.asks(18,0)).error)
  assert.equal((await g.asks(17,0)).data.rows.length,2)
  assert.equal((await g.asks(17,0)).data.rows.length,2)
  assert.ok((await g.asks(17,1)).error)
  assert.equal(log.length,4)
  assert.ok(log.every(e=>e.url==='https://poe2fun.com/api/mcp'))
  assert.deepEqual(log[0].params.clientInfo,{name:'killroy',version:'1.2.3'})
  assert.deepEqual(log.at(-1).params,{name:'gear_listings',arguments:{
    category:'Wand',base:gear.base,batchId:17,bands:gear.bands,limit:5,detail:'compact'}})
  clock += 3600000
  assert.ok((await g.asks(17,0)).error)
  assert.equal(log.length,4)
})

test('Retry-After blocks further calls with no automatic retry',async()=>{
  let calls = 0, clock = now
  const g = gearClient('1.0.0',async()=>{calls++;return new Response(null,{status:429,headers:{'retry-after':'650'}})},()=>clock)
  assert.match((await g.league()).error,/HTTP 429/)
  clock += 600000
  assert.match((await g.league()).error,/paused/)
  assert.equal(calls,1)
})

test('hover currency needs one bounded, named stack and reference URLs are fixed',()=>{
  assert.equal(tooltipStack('DIVINE ORB\nStack Size: 4 / 10').stack.amount,4)
  assert.equal(tooltipStack('ORB OF ALCHEMY\nStack Size: 1/10').name,'Orb of Alchemy')
  for (const text of ['Gold\nStack Size: 1/5','Divine Orb\nStack Size: 6/5','Divine Orb\nStack Size: 1/5\nStack Size: 1/5'])
    assert.equal(tooltipStack(text),undefined)
  assert.equal(reference('trade',false),'https://www.pathofexile.com/trade2')
  assert.match(reference('hidden',true),/withered-wand$/)
  for (const name of ['constructor','__proto__','https://invalid.test',null]) assert.throws(()=>reference(name,false))
})
