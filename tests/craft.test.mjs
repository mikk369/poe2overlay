import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseItem } from '../packages/item-parser/index.ts'
import { next, scenario } from '../packages/crafting-engine/index.ts'
const item=parseItem(readFileSync(new URL('../fixtures/items/normal.txt', import.meta.url),'utf8'))
test('basic upgrades stop at rare and undo preserves original evidence',()=>{
  const first={...next(item,[]),cost:2}
  assert.equal(first.to,'Magic')
  const second={...next(item,[first]),cost:3}
  assert.equal(second.to,'Rare')
  assert.equal(next(item,[first,second]),undefined)
  assert.equal(next(item,[first]).material,'Regal Orb')
  assert.equal(item.rarity,'Normal')
  assert.equal(scenario([first,second],'8','10'),-3)
  assert.equal(scenario([first],'','10'),undefined)
})
test('unverified bases, states and patch drift block simulation',()=>{
  for (const patch of [{category:'Waystones'},{unknown:['new']},{states:['Corrupted']},{level:undefined},{rarity:'Unique'}])
    assert.equal(next({...item,...patch},[]),undefined)
})
