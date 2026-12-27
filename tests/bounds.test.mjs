import test from 'node:test'
import assert from 'node:assert/strict'
import { fit, minimum } from '../apps/desktop/src/main/bounds.ts'
test('panel remains reachable on negative coordinates and after display removal',()=>{
  const area={x:-1280,y:-30,width:1280,height:700}
  const panel={x:-1100,y:0,width:430,height:620}
  assert.deepEqual(fit(panel,area),panel)
  assert.deepEqual(fit(panel,{x:0,y:0,width:1080,height:540}),{x:0,y:0,width:430,height:540})
  assert.equal(fit({...panel,x:100},area).x,-430)
})

test('high scaling can shrink the minimum and moving back restores it', () => {
  const tiny = {x:-320,y:60,width:320,height:390}
  const large = {x:0,y:-100,width:1920,height:1040}
  assert.deepEqual(minimum(tiny),{width:320,height:390})
  const small = fit({x:950,y:400,width:800,height:600},tiny)
  assert.deepEqual(small,tiny)
  assert.deepEqual(fit(small,large),{x:0,y:60,width:380,height:420})
  assert.deepEqual(fit(small,tiny),small)
})
