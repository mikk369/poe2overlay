import test from 'node:test'
import assert from 'node:assert/strict'
import { estimate, eligible } from '../packages/pricing-engine/index.ts'
import { journal } from '../apps/desktop/src/main/sales.ts'
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const rows='a 8\nb 9\nc 10\nd 11\ne 12'
test('quartiles require recent independent observations',()=>{
  assert.deepEqual(estimate(rows,1,2),{low:9,median:10,high:11,min:8,max:12,n:5,quality:'Limited'})
  for(const sample of [rows+'\na 8', rows.replace('8','1'), rows+'\nf 99','a 1',rows+'\nf 0'])
    assert.ok(estimate(sample,1,2).error)
  assert.ok(estimate(rows,1,3600001).error)
  assert.equal(eligible({rarity:'Rare',category:'New patch class',base:'Unknown',states:[]}),false)
  assert.equal(eligible({rarity:'Rare',category:'Waystones',base:'Stone',states:[]}),false)
})
test('screen extreme asks and wide distributions before rounding the displayed quartiles',()=>{
  const sample = amounts => amounts.map((price,i) => 'row'+i+' '+price).join('\n')
  for (const amounts of [[3,8,9,10,11],[7,8,9,10,27],[2,3,5,7,8],
    [0.08,0.09,0.1,0.11,0.3],[0.0002,0.0002,0.0004,0.0006,0.0006,0.0006]])
    assert.match(estimate(sample(amounts),1,2).error,/Wide spread/)
  assert.equal(estimate(rows,1,NaN).low,undefined)
  assert.equal(estimate(rows+'\nA 10',1,2).median,undefined)
  assert.equal(estimate(rows,3,2).high,undefined)
  assert.match(estimate('x'.repeat(8193),1,2).error,/8,192/)
  const result = estimate(sample([1,1.01,1.03,1.075,1.1,1.15]),1,2)
  assert.deepEqual([result.low,result.median,result.high],[1.015,1.0525,1.0938])
})
test('sales survive reload, reject extra fields and can be erased', t=>{
  const dir=mkdtempSync(join(tmpdir(),'sales-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'sales.json')
  const row={name:'Item',league:'League',amount:3,unit:'Chaos',time:1}
  journal(file).add(row)
  assert.throws(()=>journal(file).add({...row,secret:true}))
  assert.deepEqual(journal(file).list(),[row])
  writeFileSync(file,'damaged')
  assert.throws(()=>journal(file).add(row))
  assert.equal(readFileSync(file,'utf8'),'damaged')
  journal(file).clear()
  assert.deepEqual(journal(file).list(),[])
})
