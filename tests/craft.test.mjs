import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseItem } from '../packages/item-parser/index.ts'
import { inspectPlan, possibleSplits, slots } from '../packages/crafting-engine/index.ts'
import { comparison, materialCost, settlement } from '../packages/crafting-engine/economics.ts'

const fixture = name => parseItem(readFileSync(new URL('../fixtures/items/'+name+'.txt',import.meta.url),'utf8'))
const normal = fixture('normal'), magic = fixture('magic-craft'), rare = fixture('rare-craft')
const transmute = {material:'Orb of Transmutation',to:'Magic',cost:2}
const augment = {material:'Orb of Augmentation',to:'Magic',cost:1}
const regal = {material:'Regal Orb',to:'Rare',cost:3}
const alchemy = {material:'Orb of Alchemy',to:'Rare',cost:4}
const exalt = {material:'Exalted Orb',to:'Rare',cost:1}

function inspect(item,steps=[]) {
  const result = inspectPlan(item,steps)
  assert.ok(result.stage,result.error)
  return {open:slots(result.stage),choices:result.choices.map(r => r.material)}
}

test('replaying or undoing a step preserves the original and bounds unknown rolls', () => {
  const before = structuredClone(normal)
  assert.deepEqual(inspect(normal).choices,[transmute.material,alchemy.material])
  const steps = [transmute,augment,regal]
  assert.deepEqual(inspect(normal,steps).open,{free:3,prefixes:[1,2],suffixes:[1,2]})
  assert.deepEqual(inspect(normal,steps.slice(0,2)),{
    open:{free:0,prefixes:[0,0],suffixes:[0,0]},choices:[regal.material]})
  assert.deepEqual(inspect(normal,[transmute]),{
    open:{free:1,prefixes:[0,1],suffixes:[0,1]},choices:[regal.material,augment.material]})
  assert.deepEqual(normal,before)
})

test('alchemy leaves two slots and full equipment stops both upgrade paths', () => {
  assert.deepEqual(inspect(normal,[alchemy]).open,{free:2,prefixes:[0,2],suffixes:[0,2]})
  for (const steps of [[alchemy,exalt,exalt],[transmute,regal,exalt,exalt,exalt,exalt]]) {
    assert.deepEqual(inspect(normal,steps),{open:{free:0,prefixes:[0,0],suffixes:[0,0]},choices:[]})
    assert.ok(inspectPlan(normal,[...steps,exalt]).error)
  }
  for (const steps of [[regal],[transmute,alchemy],[transmute,augment,augment],[alchemy,regal],
    [{...transmute,to:'Rare'}],[{...transmute,material:'unknown'}]])
    assert.ok(inspectPlan(normal,steps).error)
})

test('each advanced header counts once and implicit lines take no slots', () => {
  assert.deepEqual(inspect(magic).open,{free:1,prefixes:[0,0],suffixes:[1,1]})
  assert.deepEqual(inspect(magic,[augment]).choices,[regal.material])
  assert.deepEqual(inspect(rare).open,{free:1,prefixes:[0,0],suffixes:[1,1]})
  assert.equal(inspect(rare,[exalt]).open.free,0)
  assert.ok(inspectPlan(rare,[exalt,exalt]).error)
})

test('hypothetical splits respect both slot limits and replay without mutating earlier steps', () => {
  const options = (item,steps,material) => {
    const {stage,choices} = inspectPlan(item,steps)
    return possibleSplits(stage,choices.find(r=>r.material===material.material))
  }
  assert.deepEqual(options(normal,[],alchemy),[1,2,3])
  assert.deepEqual(options(magic,[],augment),[0])
  assert.deepEqual(options(rare,[],exalt),[0])
  const first = {...alchemy,addedPrefixes:3}
  assert.deepEqual(inspect(normal,[first]).open,{free:2,prefixes:[0,0],suffixes:[2,2]})
  assert.deepEqual(options(normal,[first],exalt),[0])
  assert.deepEqual(inspect(normal,[alchemy,{...exalt,addedPrefixes:1}]).open,
    {free:1,prefixes:[0,1],suffixes:[0,1]})
  assert.equal(inspect(rare,[{...exalt,addedPrefixes:0}]).open.free,0)
  for (const addedPrefixes of [1,-1,0.5,NaN,null,'0',2])
    assert.match(inspectPlan(rare,[{...exalt,addedPrefixes}]).error,/split/)
  const plain = parseItem(magic.raw.replace(/\{ Prefix Modifier .*\}/,''))
  assert.deepEqual(options(plain,[],regal),[])
  assert.match(inspectPlan(plain,[{...regal,addedPrefixes:1}]).error,/split/)
})

test('ambiguous modifiers never open slots or permit slot-dependent steps', () => {
  const plain = parseItem(magic.raw.replace(/\{ Prefix Modifier .*\}/,''))
  assert.deepEqual(inspect(plain),{open:undefined,choices:[regal.material]})
  assert.deepEqual(inspect(plain,[regal]),{open:undefined,choices:[]})
  assert.ok(inspectPlan(plain,[augment]).error)
  assert.ok(inspectPlan(parseItem(rare.raw.replace(/\{ Prefix Modifier .*\}/,'')),[]).error)
  assert.ok(inspectPlan(parseItem(normal.raw+'\n+10 to Strength'),[]).error)
})

test('unsupported items, conflicting evidence and changes to slot limits block simulation', () => {
  for (const patch of [{category:'Waystones'},{unknown:['new']},{states:['Corrupted']},{level:undefined},
    {level:0},{rarity:'Unique'},{base:undefined},{stack:{amount:1,capacity:1}}])
    assert.ok(inspectPlan({...normal,...patch},[]).error)
  for (const text of [normal.raw+'\n+1 Prefix Modifier allowed (implicit)',
    magic.raw.replace('Movement Speed','Movement Speed (implicit)'),
    magic.raw+'\n{ Prefix Modifier "extra" }\n+1 to Strength',normal.raw+'\n+8 to Strength (rune)'])
    assert.ok(inspectPlan(parseItem(text),[]).error)
})

test('costs must be positive decimals and replay rejects malformed costs', () => {
  for (const text of ['',' ','1e2','0x10','0','-1','1.000001','1000000000','Infinity'])
    assert.equal(materialCost(text),undefined)
  assert.equal(materialCost(' 0.00001 '),0.00001)
  for (const cost of [undefined,0,-1,'1',NaN,Infinity,1e-6,1e9]) {
    const steps = [{...transmute,cost}]
    assert.ok(inspectPlan(normal,steps).error)
    assert.equal(comparison({steps,low:'0',high:'2'},'1'),undefined)
  }
})

test('break-even uses current value plus materials, missing inputs stay unknown', () => {
  const path = {steps:[transmute,regal],low:'10',high:'14'}
  assert.deepEqual(comparison(path,'8'),{
    cost:5,breakEven:13,unchanged:-5,downside:-3,upside:1,reversed:false})
  assert.deepEqual(comparison({...path,low:'0',high:''},'8'),{
    cost:5,breakEven:13,unchanged:-5,downside:-13,upside:undefined,reversed:false})
  assert.equal(comparison(path,'').breakEven,undefined)
  assert.equal(comparison(path,'-1').downside,undefined)
  assert.equal(comparison({...path,steps:[]},'8'),undefined)
  const reversed = comparison({...path,low:'15'},'8')
  assert.ok(reversed.reversed)
  assert.equal(reversed.downside,undefined)
  assert.equal(reversed.upside,undefined)
})

test('decimal comparisons and realized profit distinguish missing costs from explicit zero', () => {
  const steps = [{...transmute,cost:0.1},{...regal,cost:0.2}]
  assert.equal(comparison({steps,low:'0.3',high:''},'0').downside,0)
  assert.deepEqual(settlement('','0.2','0.3'),{afterMaterials:0.1,profit:undefined})
  assert.equal(settlement('0','0.2','0.3').profit,0.1)
  assert.equal(settlement('1','0.2','0.3').profit,-0.9)
  assert.equal(settlement('0','','10'),undefined)
  assert.equal(settlement('1','0',''),undefined)
})
