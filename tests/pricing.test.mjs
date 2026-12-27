import test from 'node:test'
import assert from 'node:assert/strict'
import { estimate, eligible } from '../packages/pricing-engine/index.ts'
import { journal } from '../apps/desktop/src/main/sales.ts'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const rows='a 8\nb 9\nc 10\nd 11\ne 12'
test('quartiles require recent independent observations',()=>{
  assert.deepEqual(estimate(rows,1,2),{low:9,median:10,high:11,n:5,quality:'Limited'})
  for(const sample of [rows+'\na 8', rows.replace('8','1'), rows+'\nf 99','a 1',rows+'\nf 0'])
    assert.ok(estimate(sample,1,2).error)
  assert.ok(estimate(rows,1,3600001).error)
  assert.equal(eligible({rarity:'Rare',category:'Waystones',base:'Stone',states:[]}),false)
})
test('sales survive reload, reject extra fields and can be erased', t=>{
  const dir=mkdtempSync(join(tmpdir(),'sales-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'sales.json')
  const row={name:'Item',league:'League',amount:3,unit:'Chaos',time:1}
  journal(file).add(row)
  assert.throws(()=>journal(file).add({...row,secret:true}))
  assert.deepEqual(journal(file).list(),[row])
  journal(file).clear()
  assert.deepEqual(journal(file).list(),[])
})
