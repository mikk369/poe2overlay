import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { install, inventory, verify } from '../windows-release.mjs'

test('verification detects changes, extra and missing files before installing', t => {
  const dir = mkdtempSync(join(tmpdir(),'killroy-inventory-'))
  t.after(() => rmSync(dir,{recursive:true,force:true}))
  const destination = join(dir,'programs')
  mkdirSync(join(dir,'resources'))
  writeFileSync(join(dir,'killroy.exe'),'sample')
  const incomplete = inventory(dir)
  assert.throws(() => verify(dir,incomplete),/Incomplete/)
  const archive = join(dir,'resources','app.asar')
  writeFileSync(archive,'app')
  const expected = inventory(dir)
  assert.deepEqual(verify(dir,expected),expected)
  assert.throws(() => verify(dir,{...expected,'lost.dll':'missing'}),/differ/)
  assert.throws(() => verify(dir,incomplete),/differ/)
  writeFileSync(archive,'new')
  assert.throws(() => install(dir,expected,destination,dir),/differ/)
  assert.ok(!existsSync(destination))
})
