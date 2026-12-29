import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { Pause, Play, Sun, Moon, ChevronDown } from 'lucide-react'
import { clamp, clock, dateLabel, days, terms } from './solar.ts'
export type Mode = 'season' | 'time'
export type Track = {
  value: number
  playing: boolean
  start: () => void
  end: () => void
  change: (v: number) => void
  toggle: () => void
}
function useTrack(
  t: Track,
  limit: number,
  label: string,
  format: (v: number) => string,
  x0: number,
  x1: number,
) {
  const active = useRef(false)
  function drag(e: PointerEvent<HTMLDivElement>) {
    if (!active.current) return
    const rect = e.currentTarget.getBoundingClientRect()
    t.change(Math.round(limit * clamp(((e.clientX - rect.left) / rect.width - x0) / (x1 - x0))))
  }
  function finish() {
    if (!active.current) return
    active.current = false
    t.end()
  }
  return {
    role: 'slider',
    tabIndex: 0,
    'aria-label': label,
    'aria-valuemin': 0,
    'aria-valuemax': limit,
    'aria-valuenow': Math.round(t.value),
    'aria-valuetext': format(t.value),
    onKeyDown: (e: KeyboardEvent) => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
      e.preventDefault()
      t.start()
      t.change(
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? limit
            : clamp(
                Math.round(t.value) +
                  (['ArrowRight', 'ArrowUp'].includes(e.key) ? 1 : -1) * (e.shiftKey ? 10 : 1),
                0,
                limit,
              ),
      )
      t.end()
    },
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      active.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
      t.start()
      drag(e)
    },
    onPointerMove: drag,
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture: finish,
  }
}
function Button({ t, name }: { t: Track; name: string }) {
  const Icon = t.playing ? Pause : Play
  const title = (t.playing ? '暂停' : '播放') + name
  return (
    <button
      className={'play ' + (t.playing ? 'playing' : '')}
      aria-label={title}
      title={title}
      onClick={t.toggle}
    >
      <Icon size={15} fill="currentColor" />
    </button>
  )
}
const curve = (n: number) => 12 + 65 * (2 * n - 1) ** 2
const pos = (n: number) => ({ left: 5 + 90 * n + '%', top: curve(n) + '%' })
export function Season({ t, open, details }: { t: Track; open: () => void; details: boolean }) {
  const n = t.value / days,
    term = terms.filter((a) => a.day <= Math.round(t.value)).at(-1)!
  const bind = useTrack(t, days, '四季日期', dateLabel, 0.05, 0.95)
  return (
    <section className="season">
      <div className={'arc ' + (details ? 'fine' : '')} {...bind}>
        <svg viewBox="0 0 500 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id="seasons">
              <stop stopColor="#8ca9ca" />
              <stop offset=".26" stopColor="#83ae76" />
              <stop offset=".5" stopColor="#edb441" />
              <stop offset=".76" stopColor="#de894e" />
              <stop offset="1" stopColor="#97aaca" />
            </linearGradient>
          </defs>
          <path
            d="M25 77 Q250 -53 475 77"
            stroke="url(#seasons)"
            strokeWidth="3.2"
            fill="none"
            strokeLinecap="round"
          />
          {Array.from({ length: 73 }, (_, i) => (
            <path
              key={i}
              className={i % 3 ? 'extra' : ''}
              d={'M' + (25 + (450 * i) / 72) + ' ' + (curve(i / 72) + 6) + 'v' + (i % 3 ? 3 : 5)}
              stroke="currentColor"
              opacity=".28"
            />
          ))}
        </svg>
        {terms
          .filter((_, i) => i % 6 === 0)
          .map((a, i) => (
            <div key={i} className="tick" style={pos(a.day / days)}>
              <span>{a.name}</span>
            </div>
          ))}
        <i
          className="cursor"
          style={{
            ...pos(n),
            background: ['#85a8ca', '#8fad7d', '#edac36', '#dc8b56', '#85a8ca'][Math.round(n * 4)],
          }}
        />
      </div>
      <div className="seasonText">
        <Button t={t} name="四季" />
        <button className="term" onClick={open} title="查看节气知识">
          {term.name}
          <ChevronDown size={13} />
        </button>
        <span>{dateLabel(t.value)}</span>
      </div>
    </section>
  )
}
export function Daily({
  t,
  rise,
  set,
  speed,
  speedMenu,
  details,
}: {
  t: Track
  rise: number
  set: number
  speed: number
  speedMenu: () => void
  details: boolean
}) {
  const bind = useTrack(t, 1440, '北京时间', clock, 0, 1)
  const pct = (v: number) => clamp(v / 1440) * 100 + '%'
  const lit = t.value >= rise && t.value <= set,
    Icon = lit ? Sun : Moon
  const bg =
    'linear-gradient(90deg,#7685ad,#a69bbb ' +
    pct(rise - 75) +
    ',#eba272 ' +
    pct(rise) +
    ',#f6cc65 ' +
    pct(rise + 135) +
    ',#f5cd69 ' +
    pct(set - 135) +
    ',#e69364 ' +
    pct(set) +
    ',#9e95b7 ' +
    pct(set + 80) +
    ',#7685ad)'
  return (
    <section className="daily">
      <div className="timeText">
        <Button t={t} name="一天" />
        <b>{clock(t.value)}</b>
        <button className="speed" onClick={speedMenu} title="播放设置" aria-label="播放设置">
          {speed}×<ChevronDown size={13} />
        </button>
      </div>
      <div className="rail" {...bind}>
        <div className="strip" style={{ background: bg }} />
        {Array.from({ length: 25 }, (_, i) => (
          <div className={'hour ' + (i % 6 ? 'short' : '')} key={i} style={{ left: pct(i * 60) }}>
            {i % 6 === 0 && <span>{String(i).padStart(2, '0')}:00</span>}
          </div>
        ))}
        {details &&
          [rise, set].map((m, i) => (
            <small key={i} style={{ left: pct(m) }}>
              {i ? '日落 ' : '日出 '}
              {clock(m)}
            </small>
          ))}
        <div className={'handle ' + (!lit ? 'moon' : '')} style={{ left: pct(t.value) }}>
          <Icon size={18} strokeWidth={2.3} />
        </div>
      </div>
    </section>
  )
}
