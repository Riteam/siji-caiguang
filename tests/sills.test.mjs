import test from 'node:test'
import assert from 'node:assert/strict'
import { model, dispose } from '../src/model.ts'

test('Window sills have only one visible top surface at the opening height', () => {
  for (let i = 0; i < 4; i++) {
    const { root, cuts, p } = model(i, false, false)
    try {
      for (const [index, wall] of p.walls.entries()) {
        for (const h of wall.holes) {
          if (h.sill <= 0.2) continue
          const center = h.center - (wall.axis === 'x' ? wall.x : wall.z)
          let triangles = 0
          for (const m of cuts[index].g.children) {
            const v = m.geometry.attributes.position
            for (let k = 0; k < v.count; k += 3) {
              const ids = [k, k+1, k+2]
              if (!ids.every(j => Math.abs(v.getY(j) - h.sill) < 1e-5)) continue
              const along = ids.map(j => wall.axis === 'x' ? v.getX(j) : v.getZ(j))
              // Count full-width faces only, excluding the narrow frame members.
              if (Math.min(...along) < center - h.width * .4 &&
                  Math.max(...along) > center + h.width * .4 &&
                  m.geometry.attributes.normal.getY(k) > .99) triangles++
            }
          }
          assert.equal(triangles, 2, 'plan ' + i + ', wall ' + index + ', ' + h.kind)
        }
      }
    } finally {
      dispose(root)
    }
  }
})
