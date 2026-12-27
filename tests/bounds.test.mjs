import test from 'node:test'
import assert from 'node:assert/strict'
import { fit } from '../apps/desktop/src/main/bounds.ts'
test('panel remains reachable on negative coordinates and after display removal',()=>{
  const area={x:-1280,y:-30,width:1280,height:700}
  const panel={x:-1100,y:0,width:430,height:620}
  assert.deepEqual(fit(panel,area),panel)
  assert.deepEqual(fit(panel,{x:0,y:0,width:1080,height:540}),{x:0,y:0,width:430,height:540})
  assert.equal(fit({...panel,x:100},area).x,-430)
})
