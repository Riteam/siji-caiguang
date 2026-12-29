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
  'bed' | 'living' | 'table' | 'kitchen' | 'bath' | 'closet' | 'plant' | 'study',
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
  const rear = [2.35, 2.6, 3.45, 3.55][i],
    left = [0, 3.5, 3.8, 3.4][i],
    right = i === 3 ? 8 : w
  const balcony = i === 3 ? 1.18 : 0
  const pane = win((left + right) / 2, right - left - 0.68, 'glass')
  const room = (x: number, z: number, r: number, b: number) => {
    items.push(
      ['bed', x + 0.85, z + 0.16, Math.min(1.82, r - x - 1.48), 2.15],
      ['closet', x + 0.13, z + 0.24, 0.54, Math.min(1.85, b - z - 1.3)],
    )
    if (b - z > 4.2) items.push(['study', x + 0.22, b - 0.83, 1.57, 0.63])
  }
  Z(0, 0, d, -1, ...(i === 0 ? [win(4.1, 1.9)] : i >= 2 ? [win(2.04, 0.73)] : []))
  Z(w, 0, d, 1, ...(i === 3 ? [win(7.65, 1.8)] : []))
  if (left) {
    X(d, 0, left, 1, win(left / 2, left - 0.94, 'bay'))
    Z(left, rear, d, 0, door(rear + 1.21))
    X(rear, 0, left, 0)
    room(0, rear, left, d)
  }
  if (i === 3) {
    X(d, right, w, 1, win((w + right) / 2, w - right - 1))
    Z(right, rear, d, 0, door(rear + 2.88))
    X(rear, right, w, 0)
    room(right, rear, w, d)
  }
  X(d - balcony, left, right, 1, pane)
  if (i <= 1) {
    const sep = i === 0 ? 2.8 : 4.95
    X(
      0,
      0,
      w,
      -1,
      win(i === 0 ? 0.92 : 1.15, i === 0 ? 1.25 : 1.48),
      door(sep - 0.61),
      win((sep + w) / 2, 1.17),
    )
    Z(sep, 0, rear, 0)
    X(rear, i === 0 ? 0 : left, sep, 0, door(sep - 0.63))
    X(rear, sep, w, 0, door(sep + 0.65))
    items.push(
      ['kitchen', 0.13, 0.12, i === 1 ? 1.86 : sep - 1.42, rear],
      ['bath', sep + 0.15, 0.15, w - sep - 0.3, rear - 0.25],
    )
    if (!i) items.push(['bed', 3.04, 2.58, 1.65, 2.1], ['living', 0.08, 2.5, 2.8, 3.95])
  } else {
    const a = 3.22,
      b = i === 3 ? 5.18 : 5.02,
      c = i === 3 ? 8.47 : 6.54
    X(0, 0, w, -1, win(1.65, 1.96), win((a + b) / 2, 1), door(b + 0.67), win((c + w) / 2, 1.74))
    Z(a, 0, rear - 0.94, 0)
    X(rear - 0.94, 0, a, 0, door(a - 0.68))
    Z(b, 0, rear - 0.94, 0)
    X(rear - 0.94, a, b, 0, door((a + b) / 2))
    Z(c, 0, rear - 0.94, 0, door(rear - 1.61))
    X(rear - 0.94, c, w, 0)
    items.push(
      ['bed', 0.87, 0.16, 1.47, 2.03],
      ['closet', 0.14, 0.15, 0.48, 1.39],
      ['bath', a + 0.11, 0.11, b - a - 0.22, rear - 1.16],
      ['kitchen', c + 0.13, 0.14, w - c - 0.28, rear - 1.16],
    )
  }
  if (i > 0) {
    items.push(['living', left + 0.12, rear + 1.44, right - left - 0.24, d - rear - 1.47 - balcony])
    if (i === 1) items.push(['table', 2.52, 1.45, 1.1, 0.74])
    else items.push(['table', i === 2 ? 7.42 : 6.48, i === 2 ? 3.54 : 2.47, 1.48, 0.82])
  }
  items.push(['plant', right - 0.48, d - balcony - 0.52, 0.4, 0.4])
  if (balcony) items.push(['plant', left + 0.46, d - 0.4, 0.39, 0.4])
  return { w, d, walls, items, balcony, pane, left, right, rear }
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
  const depth = Math.min(
    (pane.top * s.z) / s.y - 0.09,
    (2.76 * s.z) / s.y - balcony,
    p.d - balcony - p.rear - 0.08,
    slope > 0 ? (edge - left - 0.08) / slope : slope < 0 ? (right - edge - 0.08) / -slope : Infinity,
  )
  if (depth <= near) return null
  return { depth, x: edge - depth * slope, entry: edge }
}
