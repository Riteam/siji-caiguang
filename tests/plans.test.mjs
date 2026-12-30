import test from 'node:test'
import assert from 'node:assert/strict'
import { model, dispose } from '../src/model.ts'
import { plan, reach, names } from '../src/plans.ts'

test('开间只围合卫生间，低角度阳光可照入开放厨房', () => {
  const p = plan(0)
  const inside = p.walls.filter(w => !w.side)
  assert.equal(inside.length, 2)
  assert.equal(inside.flatMap(w => w.holes).length, 1)
  const hit = reach(p, { x: 0, y: .25, z: 1 }, false)
  assert.ok(hit.depth > p.d - p.rear && hit.x < p.studioBathX)
})

// Flood a 5 cm grid with a 70 cm wide walker. Project the actual batched
// furniture triangles, ignoring rugs, shadows and the invisible roof.
function routes(index) {
  const { root, p } = model(index, true, false)
  const stride = Math.ceil(p.w * 20) + 1
  const grid = new Uint8Array(stride * (Math.ceil(p.d * 20) + 1))
  const cell = (x, z) => Math.round(x * 20) + stride * Math.round(z * 20)
  function block(x, z, endX, endZ) {
    const left = Math.max(0, Math.ceil(x * 20 - 7))
    const right = Math.min(stride, Math.floor(endX * 20 + 7) + 1)
    for (let row = Math.max(0, Math.ceil(z * 20 - 7)); row <= endZ * 20 + 7; row++)
      grid.fill(1, row * stride + left, row * stride + right)
  }
  // Reserve the full door width and one leaf depth on either side.
  const doors = p.walls.flatMap(w => w.holes.filter(h => h.kind === 'door').map(h =>
    w.axis === 'x'
      ? [h.center - h.width/2, w.z - h.width, h.center + h.width/2, w.z + h.width]
      : [w.x - h.width, h.center - h.width/2, w.x + h.width, h.center + h.width/2]))
  for (const mesh of root.children[0].children) {
    if (!mesh.isMesh || !mesh.material.colorWrite) continue
    const v = mesh.geometry.attributes.position
    for (let i = 0; i < v.count; i += 3) {
      if (Math.max(v.getY(i), v.getY(i+1), v.getY(i+2)) < .08 ||
          Math.min(v.getY(i), v.getY(i+1), v.getY(i+2)) > 2) continue
      const x = [v.getX(i), v.getX(i+1), v.getX(i+2)]
      const z = [v.getZ(i), v.getZ(i+1), v.getZ(i+2)]
      const left = Math.min(...x), right = Math.max(...x)
      const top = Math.min(...z), bottom = Math.max(...z)
      for (const [a,b,c,d] of doors)
        if (right > a && left < c && bottom > b && top < d)
          assert.fail('家具侵入门前区域 ' + [a,b,c,d])
      block(left, top, right, bottom)
    }
  }
  dispose(root)
  const targets = []
  let start
  for (const wall of p.walls) {
    const horizontal = wall.axis === 'x'
    const segment = (a, b) => horizontal
      ? block(a, wall.z-.08, b, wall.z+.08)
      : block(wall.x-.08, a, wall.x+.08, b)
    let pos = horizontal ? wall.x : wall.z
    const end = pos + wall.len
    for (const h of wall.holes) {
      if (h.kind !== 'door') continue
      if (wall.side) {
        start = cell(h.center, .5)
        continue
      }
      segment(pos, h.center - h.width/2)
      pos = h.center + h.width/2
      for (const offset of [-.5, 0, .5])
        targets.push(horizontal ? [h.center, wall.z + offset] : [wall.x + offset, h.center])
    }
    segment(pos, end)
  }
  assert.equal(grid[start], 0, '入户门')
  const queue = [start]
  grid[start] = 2
  for (const n of queue)
    for (const next of [n-1, n+1, n-stride, n+stride])
      if (grid[next] === 0) {
        grid[next] = 2
        queue.push(next)
      }
  targets.push([p.pane.center, p.d - p.balcony - .5])
  for (const [kind,x,z,w,d] of p.items) {
    if (kind === 'closet') targets.push([x+w+.5,z+d/2])
    if (kind === 'closetLeft') targets.push([x-.5,z+d/2])
    if (kind === 'kitchen' || kind === 'bath') targets.push([x+w/2,z+1.2])
    if (kind === 'study') targets.push([x+w/2,z-.92])
    if (kind === 'bed') assert.ok([x-.5,x+w+.5].some(side => grid[cell(side,z+1)] === 2), '床侧')
  }
  for (const [x,z] of targets) assert.equal(grid[cell(x,z)], 2, '无法到达 ' + [x,z])
}

names.forEach((name, i) => test(name + '从入户门可通往各房间、家具及落地窗', () => routes(i)))
