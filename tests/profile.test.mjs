import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseItem } from '../packages/item-parser/index.ts'
import { boundsFor, rangeProfile, tradeFilters, weaponDps } from '../packages/pricing-engine/profile.ts'

const fixture = file => parseItem(readFileSync(new URL('../fixtures/items/' + file + '.txt',import.meta.url),'utf8'))
const bow = fixture('rare-bow')
const armour = fixture('rare-armour')

test('weapon DPS uses displayed attack speed and damage once, without reapplying local or global mods', () => {
  const expected = [['dps-Physical',105],['dps-Elemental',45],['dps-Chaos',7.5]]
  assert.deepEqual(bow.unknown,[])
  assert.equal(bow.modifiers.length,2)
  assert.deepEqual(weaponDps(bow).map(f=>[f.id,f.value]),expected)
  assert.deepEqual(weaponDps({...bow,modifiers:[]}),weaponDps(bow))
  const options = tradeFilters(bow)
  assert.equal(options.find(f=>f.label.startsWith('Critical Hit Chance')).value,7.25)
  assert.equal(options.find(f=>f.label.startsWith('Attacks per Second')).value,1.5)
  assert.equal(options.find(f=>f.label.startsWith('Adds ')).value,undefined)
  assert.equal(options.find(f=>f.label.includes('Attack Speed')).value,15)
})

test('invalid or ambiguous properties never produce partial damage sums or guessed DPS', () => {
  const speed = 'Attacks per Second: 1.5'
  const damage = 'Physical Damage: 1-3'
  for (const properties of [[damage],[speed],[speed,damage,damage],[speed,speed,damage],
    [speed,'Physical Damage: 9-2'],[speed,'Elemental Damage: 1-5, unknown'],
    [speed,'Elemental Damage: 1-5, 2-4, 1-3, 5-6'],[damage,'Attacks per Second: 0'],
    [damage,'Attacks per Second: 2 attacks'],[speed,'Chaos Damage: 12-1,000']])
    assert.deepEqual(weaponDps({...bow,properties}),[])
  assert.deepEqual(weaponDps({...bow,category:'Rings'}),[])
  assert.deepEqual(weaponDps({...bow,properties:[speed,damage]}).map(f=>f.value),[3])
  assert.deepEqual(weaponDps({...bow,properties:[...bow.properties,damage]}).map(f=>f.value),[45,7.5])
})

test('defences and signed single rolls support ranges while copied bounds and sockets stay exact', () => {
  const original = structuredClone(armour)
  const options = tradeFilters(armour)
  assert.deepEqual(armour.unknown,[])
  assert.deepEqual(options.map(f=>f.value),[1200,350,48,12,undefined,105,32,-8,undefined])
  const negative = options.find(f=>f.value === -8)
  assert.deepEqual(boundsFor(negative,{}),{min:'-8',max:'-8'})
  const result = rangeProfile(options,{[negative.id]:{min:'-10.5',max:'0'}})
  assert.deepEqual(result.changes,['-8% to Fire Resistance → -10.5 to 0'])
  assert.equal(boundsFor(options.at(-1),{}),undefined)
  assert.deepEqual(armour,original)
  const repeated = tradeFilters({...armour,properties:['Armour: 512','Armour: 512']})
  assert.equal(repeated[0].value,undefined)
  assert.notEqual(repeated[0].id,repeated[1].id)
})

test('range comparisons require an explicit widening that contains the observed value', () => {
  const options = tradeFilters(armour)
  const [defence] = options
  for (const [min,max] of [['1200','1200'],['','1500'],['-1','1400'],['900','1000'],
    ['1300','1550'],['1250','1100'],['1e2','1300'],['abc','1300'],['1000','Infinity']])
    assert.ok(rangeProfile(options,{[defence.id]:{min,max}}).error)
  assert.ok(rangeProfile(options,{}).error)
  assert.equal(rangeProfile(options,{[defence.id]:{min:'1100',max:'1300'}}).changes.length,1)
  for (const patch of [{rarity:'Magic'},{category:'Waystones'},{base:undefined},{states:['Unidentified']}])
    assert.deepEqual(tradeFilters({...armour,...patch}),[])
})
