import test from 'node:test'
import assert from 'node:assert/strict'
import { gearClient } from '../apps/desktop/src/main/gear.ts'
import { compareMods, gearCatalog, identifyBase, listings, selectableLines } from '../packages/market-providers/gear.ts'
import { reference } from '../apps/desktop/src/main/references.ts'
import { tooltipStack } from '../packages/item-parser/tooltip.ts'
import { buildLeads } from '../packages/pricing-engine/builds.ts'
import gear from '../fixtures/market/gear.cjs'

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
  assert.throws(()=>gearCatalog(sample.catalog,now+3600000))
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

test('MCP receives only provider catalog keys and fixed bands, caches a batch and rejects stale lookups',async()=>{
  let clock = now
  const log = []
  const g = gearClient(gear.fixture(now,log),()=>clock)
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
  assert.deepEqual(log.at(-1).params,{name:'gear_listings',arguments:{
    category:'Wand',base:gear.base,batchId:17,bands:gear.bands,limit:5,detail:'compact'}})
  clock += 3600000
  assert.ok((await g.asks(17,0)).error)
  assert.equal(log.length,4)
})

test('Retry-After blocks further calls with no automatic retry',async()=>{
  let calls = 0, clock = now
  const g = gearClient(async()=>{calls++;return new Response(null,{status:429,headers:{'retry-after':'650'}})},()=>clock)
  assert.ok((await g.league()).error)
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
