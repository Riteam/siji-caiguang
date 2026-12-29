import raw from './places.json'
import type { Place } from './solar.ts'
export const places: Place[] = (raw as [string, string, number, number][]).map(([id, name, lon, lat]) => ({
  id,
  name,
  lon,
  lat,
}))
export const ids = new Map(places.map((p) => [p.id, p]))
export const provinces = places.filter((p) => p.id.endsWith('0000'))
export const province = (p: Place) => ids.get(p.id.slice(0, 2) + '0000')!
export const city = (p: Place) => ids.get(p.id.slice(0, 4) + '00') || province(p)
export const label = (p: Place) =>
  [...new Set([city(p).name, p.name])].join(' · ').replace(/市(?= · |$)/, '')
export const fallback = ids.get('330106')!
export const hot = [
  '110000',
  '310000',
  '440100',
  '440300',
  '330100',
  '510100',
  '420100',
  '320100',
  '500000',
  '610100',
].map((id) => ids.get(id)!)
export function nearest(lon: number, lat: number) {
  let best = fallback,
    score = Infinity
  for (const p of places) {
    const dist = ((p.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2 + (p.lat - lat) ** 2
    if (dist < score) {
      best = p
      score = dist
    }
  }
  return score > 2.25 ? undefined : { ...best, lon, lat }
}
