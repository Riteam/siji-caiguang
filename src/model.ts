import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { plan, type Item } from './plans.ts'

function floorMap(w: number, d: number, items: Item[]) {
  const c = document.createElement('canvas'),
    k = 136
  c.width = w * k
  c.height = d * k
  const ctx = c.getContext('2d')!
  let seed = 61
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let y = 0; y < c.height; y += 27) {
    for (let x = -rand() * 202; x < c.width; x += 202) {
      ctx.fillStyle = 'hsl(' + (31 + rand() * 6) + ',46%,' + (67 + rand() * 11) + '%)'
      ctx.fillRect(x, y, 203, 28)
      ctx.fillStyle = '#7842212a'
      ctx.fillRect(x, y, 202, 1)
      ctx.fillRect(x, y, 1, 27)
      for (let j = 0; j < 26; j++) {
        ctx.fillStyle = rand() < 0.5 ? '#70422510' : '#ffffff20'
        ctx.fillRect(x + rand() * 60, y + rand() * 26, rand() * 140, rand() * 1.8)
      }
    }
  }
  ctx.scale(k, k)
  for (const [kind, x, z, a, b] of items) {
    if (['table', 'plant'].includes(kind)) continue
    ctx.shadowColor = '#47280896'
    ctx.shadowBlur = 24
    ctx.fillStyle = '#6a4e3255'
    if (kind === 'living') ctx.fillRect(x + 0.08, z + 0.31, 0.78, 2.15)
    else ctx.fillRect(x + 0.04, z + 0.04, a - 0.08, kind === 'kitchen' ? 0.48 : b - 0.08)
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}
export function model(index: number, furnished: boolean, textured = true) {
  const p = plan(index),
    { w, d, items } = p,
    root = new T.Group(),
    base = new T.Group()
  root.add(base)
  base.position.set(-w / 2, 0, -d / 2)
  let group = base
  const mats = new Map<string, T.MeshStandardMaterial>()
  const mat = (color: string) => {
    if (!mats.has(color)) mats.set(color, new T.MeshStandardMaterial({ color, roughness: 0.9 }))
    return mats.get(color)!
  }
  const ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  const soft = new T.MeshBasicMaterial({
    color: 0x654328,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
  })
  const unit = new T.BoxGeometry()
  const box = (
    x: number,
    y: number,
    z: number,
    a: number,
    h: number,
    b: number,
    c: string | T.Material,
    r = 0,
  ) => {
    const mesh = new T.Mesh(
      r ? new RoundedBoxGeometry(a, h, b, 2, r) : unit,
      typeof c === 'string' ? mat(c) : c,
    )
    if (!r) mesh.scale.set(a, h, b)
    mesh.position.set(x, y, z)
    mesh.castShadow = c !== soft
    mesh.receiveShadow = c !== ghost
    group.add(mesh)
    return mesh
  }
  const cyl = (x: number, y: number, z: number, r: number, h: number, c: string, rt = r) => {
    const m = new T.Mesh(new T.CylinderGeometry(rt, r, h, 24), mat(c))
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    group.add(m)
    return m
  }
  const wall = '#fffaf1',
    wood = '#b48b62',
    light = '#dfc39d',
    slate = '#575557',
    cotton = '#faf7ee'
  box(w / 2, -0.145, d / 2, w + 0.22, 0.28, d + 0.22, '#e9dfd1', 0.05)
  const floor = new T.MeshStandardMaterial(textured ? { map: floorMap(w, d, furnished ? items : []) } : { color: 0xdec5a4 })
  box(w / 2, -0.014, d / 2, w, 0.028, d, floor)
  box(w / 2, 2.85, d / 2, w + 0.14, 0.15, d + 0.14, ghost)
  if (p.balcony) {
    const a = p.right - p.left,
      x = (p.left + p.right) / 2
    box(x, 0.012, d - 0.56, a, 0.023, 1.14, '#d1c7b8')
    box(x, 0.12, d, a, 0.24, 0.12, wall)
    for (let i = 0; i <= 14; i++) box(p.left + (a * i) / 14, 0.58, d, 0.029, 0.88, 0.03, slate)
    box(x, 1.04, d, a, 0.055, 0.075, slate)
  }
  const cuts: { g: T.Group; side: number; axis: string; mid: number }[] = []
  for (const q of p.walls) {
    const along = q.axis === 'x',
      length = q.len
    const g = new T.Group()
    g.position.set(q.x, 0, q.z)
    base.add(g)
    group = g
    cuts.push({ g, axis: q.axis, side: q.side, mid: along ? q.z / d : q.x / w })
    function part(
      t: number,
      y: number,
      u: number,
      a: number,
      h: number,
      b: number,
      c: string | T.Material,
      cast = false,
    ) {
      const m = along ? box(t, y, u, a, h, b, c) : box(u, y, t, b, h, a, c)
      m.castShadow = cast
      return m
    }
    function solid(t: number, y: number, a: number, h: number, c = wall, trimTop = 0) {
      if (a < 0.001 || h <= 0) return
      // The visible sill replaces the top of the wall. Keep the full-height shadow proxy.
      part(t, y - trimTop / 2, 0, a, h - trimTop, 0.16, c)
      group = base
      if (along) box(q.x + t, y, q.z, a, h, 0.16, ghost)
      else box(q.x, y, q.z + t, 0.16, h, a, ghost)
      group = g
    }
    let start = -0.078
    for (const op of q.holes) {
      const { width: a, top: h, sill: s, kind } = op,
        t = op.center - (along ? q.x : q.z),
        l = t - a / 2
      solid((start + l) / 2, 1.4, l - start, 2.8)
      solid(t, h + (2.8 - h) / 2, a, 2.8 - h)
      if (kind === 'door') {
        solid(t, h / 2, a, h, '#c49d76')
        for (const j of [-1, 1]) {
          part(t, h / 2, j * 0.085, a - 0.085, h - 0.08, 0.015, '#d6b38b')
          part(t + a * 0.34, 1, j * 0.11, 0.14, 0.038, 0.065, slate)
        }
      } else {
        const cap = s > 0.2 ? 0.05 : 0,
          bay = kind === 'bay',
          o = bay ? 0.44 : 0,
          edge = o * q.side
        solid(t, s / 2, a, s, wall, cap)
        if (bay) {
          const baseHeight = 0.12 - cap
          part(t, s - cap - baseHeight / 2, edge / 2, a + 0.14, baseHeight, o + 0.2, wall, true)
          for (const j of [-1, 1]) part(t + (j * a) / 2, (h + s) / 2, edge / 2, 0.08, h - s, o, wall, true)
          group = base
          box(q.x + t, h + 0.06, q.z + edge / 2, a + 0.14, 0.12, o + 0.12, ghost)
          group = g
        }
        for (const j of [-1, 1]) part(t + j * (a / 2 - 0.025), (s + h) / 2, edge, 0.05, h - s, 0.115, slate)
        for (const y of [s + 0.025, h - 0.025]) part(t, y, edge, a, 0.05, 0.115, slate)
        for (let j = 1; j < (a > 2.15 ? 3 : 2); j++)
          part(l + (j * a) / (a > 2.15 ? 3 : 2), (s + h) / 2, edge, 0.038, h - s, 0.065, slate)
        if (cap) part(t, s - cap / 2, edge / 2, a + 0.08, cap, 0.27 + o, '#ded5c8', bay)
      }
      start = t + a / 2
    }
    solid((length + 0.078 + start) / 2, 1.4, length + 0.078 - start, 2.8)
    for (const j of [-1, 1]) {
      part(length / 2, 0.052, j * 0.086, length, 0.105, 0.026, '#d7cdbc')
      for (let k = 1; k < 5; k++)
        part(length / 2, 0.001 * k, j * (0.08 + 0.022 * k), length, 0.002, 0.043 * k, soft)
    }
  }
  group = base
  if (furnished)
    for (const [kind, x, z, a, b] of items) {
      const X = x + a / 2,
        Z = z + b / 2
      const shadow = (x: number, z: number, a: number, b: number) =>
        box(x, 0.009, z, a, 0.012, b, soft, 0.005)
      if (kind === 'bed') {
        box(X, 0.29, Z, a, 0.38, b, '#a5917a', 0.055)
        box(X, 0.59, z + 0.06, a + 0.07, 1.1, 0.12, '#b4a392', 0.038)
        box(X, 0.525, Z, a - 0.015, 0.24, b - 0.05, cotton, 0.075)
        box(X, 0.675, Z + 0.315, a + 0.028, 0.16, b - 0.56, '#eae4da', 0.07)
        box(X, 0.758, Z + 0.57, a + 0.065, 0.06, 0.54, '#a1a8af', 0.026)
        for (const j of [-1, 1]) {
          box(X + j * a * 0.238, 0.72, z + 0.39, a * 0.43, 0.18, 0.44, '#fffef9', 0.083).rotation.y =
            j * 0.05
        }
      }
      if (kind === 'nightstand') {
        box(X, 0.26, Z, a, 0.49, b, light, 0.02)
        cyl(X, 0.57, Z, 0.06, 0.16, wood)
        cyl(X, 0.744, Z, 0.151, 0.19, cotton, 0.107)
      }
      if (kind === 'living') {
        const small = a < 3,
          m = z + Math.min(1.54, b * 0.5),
          l = small ? 2 : 2.38
        const sofa = '#b4b1aa',
          trim = '#d5d1c8'
        box(X, 0.022, m, a * 0.68, 0.032, l + 0.14, '#e4dcd0', 0.014)
        box(x + 0.47, 0.22, m, 0.88, 0.32, l, sofa, 0.07)
        box(x + 0.14, 0.58, m, 0.245, 0.7, l, sofa, 0.085)
        for (const j of [-1, 0, 1]) {
          box(x + 0.56, 0.414, m + (j * (l - 0.26)) / 3, 0.72, 0.22, (l - 0.26) / 3 - 0.015, trim, 0.076)
          box(
            x + 0.311,
            0.69,
            m + (j * (l - 0.26)) / 3,
            0.25,
            0.56,
            (l - 0.26) / 3 - 0.018,
            '#ccc8be',
            0.098,
          ).rotation.z = 0.15
          if (j) {
            box(x + 0.485, 0.458, m + (j * (l - 0.14)) / 2, 0.88, 0.48, 0.17, sofa, 0.078)
            box(
              x + 0.542,
              0.695,
              m + j * (l / 2 - 0.383),
              0.24,
              0.417,
              0.411,
              j > 0 ? '#8a9389' : '#bc8d5c',
              0.093,
            ).rotation.z = 0.27
          }
        }
        const tx = X + 0.1
        shadow(tx, m, 0.7, 1.01)
        for (const j of [-1, 1])
          for (const k of [-1, 1]) cyl(tx + 0.237 * j, 0.232, m + 0.39 * k, 0.025, 0.4, slate)
        box(tx, 0.46, m, 0.68, 0.071, 1.035, light, 0.031)
        box(tx, 0.52, m + 0.17, 0.23, 0.051, 0.311, cotton).rotation.y = 0.31
        cyl(tx, 0.59, m - 0.21, 0.09, 0.204, '#7f8678', 0.055)
        if (!small) {
          const tv = x + a - 0.218
          box(tv, 0.243, m, 0.405, 0.4, 1.89, light, 0.031)
          box(tv, 0.48, m, 0.23, 0.05, 0.66, slate)
          box(tv, 1.035, m, 0.075, 0.94, 1.57, '#36363c', 0.025)
          box(tv - 0.04, 1.035, m, 0.01, 0.875, 1.51, '#41424a')
        }
      }
      if (kind === 'table') {
        box(X, 0.78, Z, a, 0.09, b, light, 0.044)
        for (const j of [-1, 1])
          for (const k of [-1, 1]) {
            cyl(X + j * a * 0.39, 0.39, Z + k * 0.31, 0.043, 0.77, wood)
            if (k < 0 && z < 0.8) continue // Wall-side dining table seats two.
            const cx = X + j * a * 0.249,
              cz = Z + k * 0.589
            box(cx, 0.44, cz, 0.431, 0.093, 0.42, '#b5aa98', 0.038)
            box(cx, 0.661, cz + k * 0.19, 0.445, 0.45, 0.074, wood, 0.033)
            for (const u of [-1, 1])
              for (const v of [-1, 1]) cyl(cx + 0.165 * u, 0.2, cz + 0.16 * v, 0.023, 0.41, wood)
            cyl(cx, 0.84, Z + k * 0.217, 0.124, 0.026, cotton)
          }
        cyl(X, 0.933, Z, 0.075, 0.22, '#747865', 0.043)
      }
      if (kind === 'study') {
        box(X, 0.77, Z, a, 0.085, b, light)
        for (const j of [-1, 1]) box(X + j * (a / 2 - 0.07), 0.37, Z, 0.053, 0.74, b, wood)
        box(X, 0.833, Z, 0.43, 0.04, 0.315, '#777a7f')
        box(X, 1, Z + 0.14, 0.43, 0.3, 0.026, slate)
        cyl(X, 0.25, z - 0.26, 0.206, 0.5, '#a59d8e')
      }
      if (kind === 'closet' || kind === 'closetLeft') {
        const face = kind === 'closet' ? x + a : x
        const handle = face + (kind === 'closet' ? 0.037 : -0.037)
        box(X, 1.12, Z, a, 2.24, b, '#b89b7f')
        for (let j = 0; j < 4; j++) {
          box(face, 1.12, z + (b * (j + 0.5)) / 4, 0.051, 2.2, b / 4 - 0.016, '#d7bda0')
          box(handle, 1.05, z + (b * (j + 0.5)) / 4, 0.022, 0.325, 0.027, wood)
        }
      }
      if (kind === 'kitchen') {
        box(X, 0.43, z + 0.31, a, 0.86, 0.6, '#b9afa0')
        for (let j = 0; j < 5; j++)
          box(x + (a * (j + 0.5)) / 5, 0.43, z + 0.611, a / 5 - 0.016, 0.79, 0.025, '#e1d6c5')
        box(X, 0.9, z + 0.31, a + 0.04, 0.081, 0.657, cotton)
        box(x + a * 0.256, 0.945, z + 0.31, 0.61, 0.022, 0.417, slate)
        for (const j of [-1, 1]) cyl(x + a * 0.256 + 0.14 * j, 0.958, z + 0.31, 0.113, 0.019, '#34343a')
        box(x + a * 0.72, 0.946, z + 0.31, 0.51, 0.025, 0.41, '#999c9b', 0.012)
        cyl(x + a * 0.72, 1.056, z + 0.074, 0.02, 0.31, slate)
        if (a > 2) box(x + a - 0.36, 0.957, z + b - 0.4, 0.7, 1.91, 0.72, '#bcbdba', 0.041)
      }
      if (kind === 'bath') {
        box(X, 0.021, Z, a + 0.06, 0.036, b, '#bcbab3')
        box(x + 0.355, 0.43, z + 0.4, 0.64, 0.84, 0.65, '#908677')
        box(x + 0.355, 0.896, z + 0.4, 0.686, 0.116, 0.671, cotton, 0.047)
        cyl(x + 0.35, 0.95, z + 0.4, 0.217, 0.035, '#c2c0bb')
        box(x + a - 0.357, 0.52, z + 0.165, 0.437, 0.861, 0.259, cotton, 0.066)
        cyl(x + a - 0.357, 0.27, z + 0.506, 0.18, 0.446, cotton, 0.239)
      }
      if (kind === 'plant') {
        cyl(x, 0.252, z, 0.184, 0.504, '#f3e5cc', 0.237)
        cyl(x, 0.51, z, 0.205, 0.02, '#615442')
        for (let j = 0; j < 15; j++) {
          const leaf = new T.Mesh(
            new T.SphereGeometry(1, 9, 7),
            mat(['#647650', '#87946c', '#556946'][j % 3]),
          )
          const t = j * 2.4,
            r = 0.11 + (j % 4) * 0.037
          leaf.position.set(x + Math.cos(t) * r, 0.67 + j * 0.038, z + Math.sin(t) * r)
          leaf.scale.set(0.109, 0.332, 0.056)
          leaf.rotation.order = 'YXZ'
          leaf.rotation.y = Math.PI / 2 - t
          leaf.rotation.x = 0.94 - j * 0.032
          leaf.castShadow = leaf.receiveShadow = true
          base.add(leaf)
        }
      }
    }
  // Batch rigid pieces by material. Each cutaway group retains its own transform.
  for (const parent of [base, ...cuts.map((c) => c.g)]) {
    const batches = new Map<string, T.Mesh[]>()
    for (const m of parent.children)
      if (m instanceof T.Mesh) {
        const key = m.material.uuid + String(m.castShadow)
        if (!batches.has(key)) batches.set(key, [])
        batches.get(key)!.push(m)
      }
    for (const pieces of batches.values()) {
      const geos = pieces.map((m) => {
        m.updateMatrix()
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
        return g.applyMatrix4(m.matrix)
      })
      const merged = new T.Mesh(mergeGeometries(geos), pieces[0].material)
      merged.castShadow = pieces[0].castShadow
      merged.receiveShadow = pieces[0].receiveShadow
      parent.remove(...pieces)
      parent.add(merged)
      geos.forEach((g) => g.dispose())
      pieces.forEach((m) => m.geometry.dispose())
    }
  }
  return { root, p, cuts }
}
export function dispose(root: T.Object3D) {
  root.traverse((m) => {
    if (m instanceof T.Mesh || m instanceof T.Line || m instanceof T.Sprite) {
      m.geometry?.dispose()
      m.material.map?.dispose()
      m.material.dispose()
    }
  })
}
