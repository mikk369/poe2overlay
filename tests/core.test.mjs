import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseItem } from '../packages/item-parser/index.ts'
import { shortcuts, validKey } from '../apps/desktop/src/main/shortcut.ts'

const fixture = name => readFileSync(new URL('../fixtures/items/' + name + '.txt', import.meta.url), 'utf8')

test('rare equipment keeps raw evidence and line-level annotations', () => {
  const raw = fixture('example').replace(/\r?\n/g, '\r\n')
  const item = parseItem(raw)
  assert.equal(item.raw, raw)
  assert.equal(item.category, 'Body Armours')
  assert.equal(item.base, 'Iron Cuirass')
  assert.equal(item.name, 'Azure Mantle')
  assert.equal(item.level, 78)
  assert.equal(item.quality, 15)
  assert.equal(item.sockets, 'S S')
  assert.deepEqual(item.states, ['Corrupted'])
  assert.deepEqual(item.modifiers.map(m => m.values), [[12],[96],[31]])
  assert.equal(item.modifiers[0].kind, 'implicit')
  assert.equal(item.modifiers[1].kind, 'unclassified')
})

test('unknown patch fields remain visible', () => {
  const item = parseItem(fixture('drift'))
  assert.deepEqual(item.unknown, ['Item Level: uncertain', 'Resonance Matrix: violet'])
  assert.equal(item.level, undefined)
  assert.equal(item.modifiers[0].kind, 'rune')
  assert.deepEqual(item.states, ['Sanctified'])
})

test('duplicate fields stay unknown and advanced annotations stop at unfamiliar headers', () => {
  const raw = fixture('conflict')
  const item = parseItem(raw)
  assert.equal(item.raw, raw)
  assert.equal(item.level, undefined)
  assert.equal(item.quality, undefined)
  assert.equal(item.sockets, undefined)
  assert.deepEqual(item.unknown, [
    'Quality: +10%', 'Sockets: S S', 'Item Level: 78', 'Item Level: 80',
    'Sockets: S', 'Quality: uncertain', '{ Unfamiliar Modifier }', 'Resonance Matrix: violet'
  ])
  assert.deepEqual(item.modifiers.map(mod => mod.kind),
    ['prefix', 'unclassified', 'suffix', 'unclassified'])
  const currency = parseItem(fixture('currency') + '\nStack Size: 8/20')
  assert.equal(currency.stack, undefined)
  assert.deepEqual(currency.unknown.filter(line => line.startsWith('Stack Size:')),
    ['Stack Size: 7/20', 'Stack Size: 8/20'])
})

test('stack amount is separate from capacity', () => {
  const item = parseItem(fixture('currency'))
  assert.deepEqual(item.stack, {amount:7, capacity:20})
  assert.equal(item.base, undefined)
})

test('multiline advanced modifiers retain source and signed decimals', () => {
  const item = parseItem('Rarity: Magic\nFine Bow\n--------\n{ Prefix Modifier }\nAdds 3 to 7 Damage\n-1.5% Speed')
  assert.deepEqual(item.modifiers.map(m => [m.kind,m.values]), [['prefix',[3,7]],['prefix',[-1.5]]])
  assert.equal(item.base, undefined)
})

test('reject unrelated, oversize and multiple items', () => {
  for (const raw of ['', 'password', 'Rarity: Rare\nName', 'x'.repeat(32769),
    fixture('example') + '\n' + fixture('currency')]) assert.throws(() => parseItem(raw))
})

test('shortcut conflict and write failure preserve original binding', () => {
  const live = new Set()
  const keys = shortcuts(key => key !== 'Control+Alt+B' && !!live.add(key),
    key => live.delete(key), key => { if (key.endsWith('C')) throw Error() })
  const original = 'Control+Shift+I'
  keys.change(original, false)
  for (const key of [null, 'A', 'Control+Alt+B', 'Control+Alt+C']) {
    assert.ok(keys.change(key).error)
    assert.deepEqual([...live], [original])
  }
  assert.equal(validKey('Control+Alt+Delete'), false)
  assert.equal(keys.change('Alt+Shift+D').active, true)
  assert.deepEqual([...live], ['Alt+Shift+D'])
})

import { captureOnce } from '../apps/desktop/src/main/capture.ts'

test('one read per explicit request, without retry on error or oversized text', () => {
  let reads = 0
  for (const value of ['item', 'x'.repeat(32769), null]) {
    const result = captureOnce(() => {
      reads++
      if (value === null) throw Error()
      return value
    })
    assert.equal(result, value === 'item' ? value : null)
  }
  assert.equal(reads, 3)
})

test('unsafe numbers and malformed stacks stay unknown', () => {
  const huge = '9'.repeat(320)
  const lines = ['Stack Size: ,/20', 'Stack Size: 1,2/20', 'Stack Size: 21/20',
    'Stack Size: 0/0', 'Item Level: ' + huge, 'Quality: +' + huge + '%', '+' + huge + ' to Life']
  const header = 'Rarity: Currency\nToken\n--------\n'
  const item = parseItem(header + lines.join('\n'))
  assert.deepEqual(item.unknown, lines)
  assert.equal(item.stack, undefined)
  assert.equal(item.level, undefined)
  assert.equal(item.quality, undefined)
  assert.deepEqual(parseItem(header + 'Stack Size: 1,000/2,000').stack, {amount:1000, capacity:2000})
})

import { mkdtempSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { saveShortcut } from '../apps/desktop/src/main/save-shortcut.ts'

test('shortcut file replacement cleans up failed writes', t => {
  const dir = mkdtempSync(join(tmpdir(), 'killroy-save-'))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const file = join(dir, 'shortcut.txt')
  saveShortcut(file, 'Control+Alt+B')
  saveShortcut(file, 'Control+Alt+C')
  assert.equal(readFileSync(file, 'utf8'), 'Control+Alt+C')
  const blocked = join(dir, 'blocked')
  mkdirSync(blocked)
  assert.throws(() => saveShortcut(blocked, 'Control+Alt+D'))
  assert.deepEqual(readdirSync(dir).sort(), ['blocked', 'shortcut.txt'])
})
