import SunCalc from 'suncalc'
import { Solar } from 'lunar-typescript'
export type Place = { id: string; name: string; lat: number; lon: number }
const DAY = 86400000
export const rad = Math.PI / 180
export const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x))
export const nowBJ = () => new Date(Date.now() + 8 * 3600000)
const today = nowBJ(),
  y = today.getUTCFullYear()
const solstice = Solar.fromYmd(y, 6, 1).getLunar().getJieQiTable().DONG_ZHI.toYmd()
export const year = today.toISOString().slice(0, 10) >= solstice ? y + 1 : y
const rows = Object.entries(Solar.fromYmd(year, 6, 1).getLunar().getJieQiTable()).slice(1, 26)
export const start = Date.parse(rows[0][1].toYmd() + 'T00:00:00Z')
export const terms = rows.map(([name, v], i) => ({
  name: i === 24 ? '冬至' : name,
  day: (Date.parse(v.toYmd() + 'T00:00:00Z') - start) / DAY,
}))
export const days = terms[24].day
export function currentDay(d: Date) {
  const n = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - start) / DAY
  return n > days ? n - days : n
}
export function dateLabel(day: number) {
  const d = new Date(start + Math.round(day) * DAY)
  return d.getUTCMonth() + 1 + '月' + d.getUTCDate() + '日'
}
export function clock(min: number) {
  const m = clamp(Math.round(min), 0, 1440)
  return [Math.floor(m / 60), m % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
const midnight = (day: number) => start + Math.round(day) * DAY - 8 * 3600000
export function daylight(day: number, p: Place) {
  const t = midnight(day)
  const s = SunCalc.getTimes(new Date(t + DAY / 2), p.lat, p.lon)
  return { rise: (+s.sunrise - t) / 60000, set: (+s.sunset - t) / 60000, noon: (+s.solarNoon - t) / 60000 }
}
// Local axes +x east, +z south. Bearing is the clockwise direction of the main facade.
export function solar(day: number, min: number, p: Place, bearing: number) {
  const { azimuth, altitude } = SunCalc.getPosition(new Date(midnight(day) + min * 60000), p.lat, p.lon)
  const az = (azimuth / rad + 540) % 360,
    a = az * rad - bearing * rad
  return {
    alt: altitude / rad,
    az,
    x: -Math.sin(a) * Math.cos(altitude),
    y: Math.sin(altitude),
    z: Math.cos(a) * Math.cos(altitude),
  }
}
export type Sun = ReturnType<typeof solar>
export function facing(b: number) {
  return ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][Math.round(b / 45) % 8]
}
export function skyColor(alt: number, pm: boolean, day: number) {
  const keys: [number, number[]][] = [
    [-12, [34, 43, 65]],
    [-5, pm ? [125, 128, 156] : [168, 169, 196]],
    [0, pm ? [232, 179, 151] : [237, 206, 192]],
    [9, [251, 232, 205]],
    [26, pm ? [247, 237, 219] : [247, 243, 235]],
    [60, [241, 244, 244]],
  ]
  const i = clamp(
    keys.findIndex(([a]) => a >= Math.min(alt, 60)),
    1,
    keys.length - 1,
  )
  const [a, c] = keys[i - 1],
    [b, d] = keys[i]
  const k = clamp((alt - a) / (b - a)),
    season = Math.cos((day / days) * 2 * Math.PI) * clamp(alt / 25)
  return 'rgb(' + c.map((x, j) => Math.round(x + (d[j] - x) * k + [-3, 0, 4][j] * season)).join(',') + ')'
}
