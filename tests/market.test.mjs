import test from 'node:test'
import assert from 'node:assert/strict'
import { ManualMarket, totals, identity } from '../packages/market-providers/index.ts'
import { parseItem } from '../packages/item-parser/index.ts'
const currency = parseItem('Item Class: Currency\nRarity: Currency\nOrb\n--------\nStack Size: 7/20')
const s = { unit:'Chaos', price:2, samples:8, source:'test', observed:1, rates:{Divine:0.1} }
test('snapshot cache separates leagues, variants and state', () => {
  const cache = new ManualMarket()
  const key = identity(currency,'A','plain')
  cache.put(key,s,2)
  assert.equal(cache.get(identity(currency,'B','plain')),undefined)
  assert.equal(cache.get(identity(currency,'A','other')),undefined)
  assert.equal(cache.get(identity({...currency, states:['Corrupted']},'A','plain')),undefined)
  assert.equal(cache.get(key),s)
  cache.clear()
  assert.equal(cache.get(key),undefined)
})
test('conversions require valid evidence and never invent a missing rate', () => {
  assert.deepEqual(totals(s,7,2).map(row => row.unit),['Divine','Chaos'])
  assert.equal(totals(s,7,2)[1].total,14)
  for(const entry of [{samples:4},{observed:3},{price:0},{rates:{Divine:Infinity}}])
    assert.deepEqual(totals({...s,...entry},7,2),[])
  assert.deepEqual(totals(s,7,3600001),[])
})

test('unique observations require identified base and identical rolls',()=>{
  const text = 'Item Class: Rings\nRarity: Unique\nTwilight\nIron Ring\n--------\n+15 to Strength'
  const item = parseItem(text)
  const key = identity(item,'Test','standard')
  assert.ok(key)
  assert.notEqual(key,identity(parseItem(text.replace('15','18')),'Test','standard'))
  assert.equal(identity({...item,base:undefined},'Test','standard'), undefined)
  assert.equal(identity({...item,states:['Unidentified']},'Test','standard'), undefined)
  assert.equal(identity({...item,stack:{amount:2,capacity:4}},'Test','standard'), undefined)
})
