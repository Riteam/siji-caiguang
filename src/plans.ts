import { clamp, type Sun } from './solar.ts'
export type Opening = {
  center: number
  width: number
  sill: number
  top: number
  kind: 'door' | 'window' | 'bay' | 'glass'
}
export type Wall = { axis: 'x' | 'z'; x: number; z: number; len: number; side: number; holes: Opening[] }
export type Item = [
  'bed' | 'living' | 'table' | 'kitchen' | 'bath' | 'closet' | 'closetLeft' | 'nightstand' | 'plant' | 'study',
  number,
  number,
  number,
  number,
]
export const names = ['开间公寓', '一室一厅', '两室一厅', '三室两厅']
export const areas = [35, 55, 80, 105]
export function plan(i: number) {
  const [w, d] = [
    [5, 7],
    [7.6, 7.25],
    [9, 8.9],
    [11.4, 9.2],
  ][i]
  const walls: Wall[] = [],
    items: Item[] = []
  const X = (z: number, x: number, end: number, side = 0, ...holes: Opening[]) =>
    walls.push({ x, z, axis: 'x', len: end - x, side, holes })
  const Z = (x: number, z: number, end: number, side = 0, ...holes: Opening[]) =>
    walls.push({ x, z, axis: 'z', len: end - z, side, holes })
  const door = (center: number): Opening => ({ kind: 'door', center, width: 0.86, sill: 0, top: 2.15 })
  const win = (center: number, width: number, kind: Opening['kind'] = 'window'): Opening => ({
    kind,
    center,
    width,
    sill: kind === 'glass' ? 0.035 : kind === 'bay' ? 0.48 : 0.82,
    top: 2.45,
  })
  const studioBathX = 2.8
  const rear = [2.35, 2.6, 3.67, 3.77][i],
    left = [0, 3.5, 3.8, 3.4][i],
    right = i === 3 ? 8 : w
  const balcony = i === 3 ? 1.18 : 0
  const pane = win((left + right) / 2, right - left - 0.68, 'glass')
  const room = (x: number, z: number, r: number, b: number) => {
    // Put the nightstand opposite the entrance and the wardrobe beyond the foot of the bed.
    const fromLeft = x === right
    const bedX = x + (fromLeft ? 1.07 : 0.79)
    const width = Math.min(1.8, r - x - 1.8)
    items.push(
      ['bed', bedX, z + 0.16, width, 2.1],
      ['nightstand', fromLeft ? bedX + width + 0.08 : bedX - 0.52, z + 0.25, 0.44, 0.46],
      ['closet', x + 0.13, z + (fromLeft ? 3.2 : 2.5), 0.55, Math.min(1.85, b - z - 2.72)],
      ['study', r - 1.72, b - 0.84, 1.5, 0.63],
    )
  }
  Z(0, 0, d, -1, ...(i === 0 ? [win(4.1, 1.9)] : i >= 2 ? [win(2.04, 0.73)] : []))
  Z(w, 0, d, 1, ...(i === 3 ? [win(7.65, 1.8)] : []))
  if (left) {
    X(d, 0, left, 1, win(left / 2, left - 0.94, 'bay'))
    Z(left, rear, d, 0, door(rear + 0.74))
    X(rear, 0, left, 0)
    room(0, rear, left, d)
  }
  if (i === 3) {
    X(d, right, w, 1, win((w + right) / 2, w - right - 1))
    Z(right, rear, d, 0, door(rear + 1.22))
    X(rear, right, w, 0)
    room(right, rear, w, d)
  }
  X(d - balcony, left, right, 1, pane)
  if (i <= 1) {
    const sep = i === 0 ? studioBathX : 4.95
    X(
      0,
      0,
      w,
      -1,
      win(i === 0 ? 0.92 : 1.15, i === 0 ? 1.25 : 1.48),
      door(sep - 0.61),
      win((sep + w) / 2, 1.17),
    )
    if (i === 0) {
      Z(sep, 0, rear, 0, door(1.62))
      X(rear, sep, w)
      items.push(
        ['closet', 0.13, 1.73, 0.55, 1.32],
        ['bed', 3.19, 2.5, 1.6, 2.1],
        ['living', 0.13, 3.12, 2.88, 3.42],
        ['study', 3.04, 6.12, 1.42, 0.63],
      )
    } else {
      Z(sep, 0, rear)
      X(rear, sep, w, 0, door(6.18))
      items.push(['table', 2.48, 0.14, 1.12, 0.74])
    }
    items.push(
      ['kitchen', 0.13, 0.12, i === 1 ? 1.86 : sep - 1.42, rear],
      ['bath', sep + 0.15, 0.15, w - sep - 0.3, rear - 0.25],
    )
  } else {
    const a = 3.22,
      b = i === 3 ? 5.18 : 5.02,
      c = i === 3 ? 8.47 : 6.54
    X(0, 0, w, -1, win(1.33, 1.86), win((a + b) / 2, 1), door(b + 0.67), win((c + w) / 2, 1.74))
    Z(a, 0, rear - 1.16, 0)
    X(rear - 1.16, 0, a, 0, door(1.99))
    Z(b, 0, rear - 1.16, 0)
    X(rear - 1.16, a, b, 0, door((a + b) / 2))
    Z(c, 0, rear - 1.16, 0, door(1.67))
    X(rear - 1.16, c, w, 0)
    items.push(
      ['bed', 0.17, 0.16, 1.24, 2.03],
      ['closetLeft', 2.59, 0.15, 0.51, 1.48],
      ['bath', a + 0.11, 0.11, b - a - 0.22, rear - 1.38],
      ['kitchen', c + 0.13, 0.14, w - c - 0.28, rear - 1.38],
    )
  }
  if (i > 0) {
    items.push(['living', left + 0.12, rear + 1.44, right - left - 0.24, d - rear - 1.47 - balcony])
    if (i === 2) items.push(['table', 7.28, 3.72, 1.4, 0.82])
    if (i === 3) items.push(['table', 6.38, 2.87, 1.25, 0.82])
  }
  items.push(['plant', i === 0 ? 0.48 : right - (i === 1 ? 1 : 0.48), d - 0.48, 0.4, 0.4])
  if (balcony) items.push(['plant', left + 0.46, d - 0.4, 0.39, 0.4])
  return { w, d, walls, items, balcony, pane, left, right, rear, studioBathX: i === 0 ? studioBathX : null }
}
export type Plan = ReturnType<typeof plan>
// Maximum perpendicular reach on the empty living-room floor, clipping the projected opening
// against the opposing walls, the balcony slab and the side returns.
export function reach(p: Plan, s: Sun, mirror: boolean) {
  const x = mirror ? -s.x : s.x,
    { pane, balcony, left, right } = p
  if (s.y <= 0 || s.z < 0.0001) return null
  const slope = x / s.z
  const near = (pane.sill * s.z) / s.y
  const h = pane.width / 2,
    lo = pane.center - h,
    hi = pane.center + h
  const edge = clamp(
    slope >= 0 ? Math.min(hi, right - balcony * slope - 0.08) : Math.max(lo, left - balcony * slope + 0.08),
    lo,
    hi,
  )
  if (edge + balcony * slope > right - 0.075 || edge + balcony * slope < left + 0.075) return null
  // In the studio a ray can continue past the bathroom into the open kitchen.
  const back = p.d - balcony - p.rear - 0.08
  const limit = (entry: number, end: number) => Math.min(
    (pane.top * s.z) / s.y - 0.09,
    (2.76 * s.z) / s.y - balcony,
    end,
    slope > 0 ? (entry - left - 0.08) / slope : slope < 0 ? (right - entry - 0.08) / -slope : Infinity,
  )
  let entry = edge
  let depth = limit(edge, back)
  if (p.studioBathX !== null) {
    const side = p.studioBathX - 0.08
    const open = slope >= 0 ? Math.min(edge, side + back * slope) : edge
    const end = slope < 0 ? Math.min(p.d - 0.08, (side - open) / -slope) : p.d - 0.08
    if (open >= lo && limit(open, end) > depth) {
      entry = open
      depth = limit(open, end)
    }
  }
  if (depth <= near) return null
  return { depth, x: entry - depth * slope, entry }
}
