import assert from 'node:assert/strict'
import test from 'node:test'
import { terms, days, dateLabel, solar, daylight, clock, currentDay, nowBJ } from '../src/solar.ts'
import { plan, reach } from '../src/plans.ts'
const hz = { id: '330106', name: '西湖区', lat: 30.259242, lon: 120.130396 }
const summer = terms[12].day
test('同一冬至周期覆盖北京时间今天，包含二十四节气和冬至终点', () => {
  assert.equal(terms.length, 25)
  assert.equal(terms[0].name, '冬至')
  assert.equal(terms[24].name, '冬至')
  assert.equal(terms[12].name, '夏至')
  assert.ok([365, 366].includes(days))
  const d = nowBJ()
  assert.equal(dateLabel(currentDay(d)), d.getUTCMonth() + 1 + '月' + d.getUTCDate() + '日')
  assert.equal(clock(1440), '24:00')
})
test('杭州夏至正午太阳更高，白昼更长，乌鲁木齐的太阳正午较晚', () => {
  const w = daylight(0, hz),
    s = daylight(summer, hz)
  assert.ok(s.set - s.rise > w.set - w.rise + 210)
  assert.ok(solar(0, w.noon, hz, 180).alt > 35 && solar(0, w.noon, hz, 180).alt < 38)
  assert.ok(solar(summer, s.noon, hz, 180).alt > 81)
  assert.ok(daylight(0, { ...hz, lon: 87.6, lat: 43.8 }).noon - w.noon > 120)
})
test('上午太阳在东南侧，建筑朝向改变局部坐标，不改变真实高度角', () => {
  const south = solar(0, 630, hz, 180),
    north = solar(0, 630, hz, 0)
  assert.ok(south.x > 0 && south.z > 0)
  assert.ok(Math.abs(south.z + north.z) < 1e-6)
  assert.equal(south.alt, north.alt)
})
test('客厅冬至进深约 2.8 米，夏至正午受阳台遮挡，夜间与背光时无直射', () => {
  const p = plan(3),
    s = solar(0, 630, hz, 180)
  const a = reach(p, s, false),
    b = reach(p, s, true)
  assert.ok(a.depth > 2.72 && a.depth < 2.91)
  assert.ok(Math.abs(a.depth - b.depth) < 1e-6)
  assert.equal(reach(p, solar(summer, 720, hz, 180), false), null)
  assert.equal(reach(p, solar(0, 30, hz, 180), false), null)
  assert.equal(reach(p, solar(0, 630, hz, 0), false), null)
})
test('四套户型的开口均在对应墙段之内且互不重叠', () => {
  for (let i = 0; i < 4; i++)
    for (const wall of plan(i).walls) {
      let prev = wall.axis === 'x' ? wall.x : wall.z
      const end = prev + wall.len
      for (const h of wall.holes) {
        assert.ok(h.center - h.width / 2 >= prev)
        prev = h.center + h.width / 2
        assert.ok(prev <= end)
        assert.ok(h.top <= 2.8 && h.sill < h.top)
      }
    }
})
