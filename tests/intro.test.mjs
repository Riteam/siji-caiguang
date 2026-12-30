import test from 'node:test'
import assert from 'node:assert/strict'
import { createIntro } from '../src/intro.ts'

test('首屏先轻微回弹，再以每秒约三度持续旋转', () => {
  const intro = createIntro()
  assert.equal(intro.advance(0).scale, .73)
  const peak = intro.advance(260)
  assert.ok(peak.scale > 1.03 && peak.scale < 1.04)
  assert.equal(peak.angle, 0)
  assert.deepEqual(intro.advance(640), { scale: 1, angle: 0 })
  for (let i = 0; i < 10; i++) intro.advance(50)
  const start = intro.advance(0).angle
  for (let i = 0; i < 25; i++) intro.advance(40)
  assert.ok(Math.abs(intro.advance(0).angle - start - Math.PI / 60) < 1e-8)
})

test('后台暂停，用户在首帧前、入场或旋转期间操作均永久接管', () => {
  for (const time of [0, 150, 1600]) {
    const intro = createIntro()
    if (time) intro.advance(time)
    intro.paused = true
    assert.equal(intro.advance(1000), null)
    intro.stop()
    intro.paused = false
    assert.equal(intro.advance(50), null)
    assert.equal(intro.rotating, false)
  }
})
