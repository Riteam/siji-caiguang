import test from 'node:test'
import assert from 'node:assert/strict'
import { plan, reach } from '../src/plans.ts'
import { solar } from '../src/solar.ts'
import { lit, draw } from '../mini/light.mjs'

const hangzhou = {lat:30.26,lon:120.13}
test('windows transmit sun while exterior doors, walls, slab and night block it',()=>{
  const p = plan(0)
  const south = {x:0,y:1,z:1}
  assert.equal(lit(p,south,2.5,6),true)
  assert.equal(lit(p,south,.1,6),false)
  assert.equal(lit(p,south,2.5,4),false)
  assert.equal(lit(p,{x:0,y:1,z:-1},2.19,1),false)
  assert.equal(lit(p,{...south,y:-1},2.5,6),false)
})
test('winter morning reaches each south-facing living room and reverses with bearing',()=>{
  for (let i=0;i<4;i++) {
    const p = plan(i)
    const sun = solar(0,630,hangzhou,180)
    assert.ok(reach(p,sun,false).depth > 0)
    assert.equal(reach(p,solar(0,630,hangzhou,0),false),null)
    const ctx = {clearRect(){},save(){},translate(){},scale(){},restore(){},
      fillRect(...args){assert.ok(args.every(Number.isFinite))}}
    draw(ctx,320,240,p,sun,true,true)
  }
})
