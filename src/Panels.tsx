import { useState, type ReactNode, useEffect, useRef } from 'react'
import { Check, X, Search, LocateFixed } from 'lucide-react'
import { city, hot, ids, label, places, province, provinces } from './locations.ts'
import { dateLabel, facing, terms, type Place } from './solar.ts'
import { areas, names, plan } from './plans.ts'
export function Sheet({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section className="panel">
        <div className="heading">
          <h2>{title}</h2>
          <button aria-label="关闭" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function Switch({
  label,
  value,
  set,
}: {
  label: string
  value: boolean
  set: (n: boolean) => void
}) {
  return (
    <button className="switch" role="switch" aria-checked={value} onClick={() => set(!value)}>
      {label}
      <i />
    </button>
  )
}
export function Location({
  place,
  choose,
  locate,
}: {
  place: Place
  choose: (p: Place) => void
  locate: () => void
}) {
  const [q, query] = useState(''),
    [prov, P] = useState(province(place)),
    [ct, C] = useState(city(place)),
    [district, D] = useState(ids.get(place.id)!)
  const cities = (p: Place) => places.filter((t) => province(t) === p && city(t) === t && t !== p)
  const subs = (p: Place) => places.filter((t) => city(t) === p && t !== p)
  const options = (name: string, all: Place[], v: Place, update: (p: Place) => void) => (
    <select aria-label={name} value={v.id} onChange={(e) => update(ids.get(e.target.value)!)}>
      {all.map((o) => (
        <option value={o.id} key={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  )
  const results = places
    .filter((p) =>
      (province(p).name + label(p)).replace(/省|市| · /g, '').includes(q.trim().replace(/省|市|\s/g, '')),
    )
    .sort((a, b) => Number(b.name.includes(q)) - Number(a.name.includes(q)))
    .slice(0, 50)
  return (
    <>
      <label className="search">
        <Search size={17} />
        <input placeholder="搜索城市、区县" value={q} onChange={(e) => query(e.target.value)} />
      </label>
      {q.trim() ? (
        <div className="results">
          {!results.length && <p>没有找到匹配的地区，请换个名称试试。</p>}
          {results.map((p) => (
            <button key={p.id} onClick={() => choose(p)}>
              {label(p)}
              <small>{province(p).name}</small>
            </button>
          ))}
        </div>
      ) : (
        <>
          <button className="locate" onClick={locate}>
            <LocateFixed size={17} />
            使用当前位置
          </button>
          <h3>热门城市</h3>
          <div className="chips">
            {hot.map((p) => (
              <button key={p.id} onClick={() => choose(p)}>
                {label(p)}
              </button>
            ))}
          </div>
          <h3>按地区选择</h3>
          <div className="selects">
            {options('省份', provinces, prov, (v) => {
              P(v)
              const first = cities(v)[0] || v
              C(first)
              D(first)
            })}
            {options('城市', cities(prov).length ? cities(prov) : [prov], ct, (v) => {
              C(v)
              D(v)
            })}
            {options('区县', [ct, ...subs(ct)], district, D)}
          </div>
          <p>定位仅在本机计算，地名按最近的行政区中心估算。手动选择时使用该地区代表坐标。</p>
          <button className="primary" onClick={() => choose(district)}>
            使用{label(district)}
          </button>
        </>
      )}
    </>
  )
}
export type Home = { index: number; bearing: number; furniture: boolean; mirror: boolean }
export function House({ home, set, done }: { home: Home; set: (v: Home) => void; done: () => void }) {
  const { index, bearing, mirror, furniture } = home
  const rotate = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2
    if (Math.hypot(x, y) < 6) return
    const raw = (Math.round((Math.atan2(x, -y) * 180) / Math.PI) + 360) % 360
    const snap = Math.round(raw / 45) * 45
    set({ ...home, bearing: Math.abs(raw - snap) <= 3 ? snap % 360 : raw })
  }
  return (
    <div className="houseForm">
      <div className="homes">
        {names.map((name, i) => {
          const { w, d, walls } = plan(i)
          return (
            <button key={i} aria-pressed={index === i} onClick={() => set({ ...home, index: i })}>
              <svg viewBox="-0.7 -0.7 12.8 10.6">
                <g
                  transform={'translate(' + (11.4 - w) / 2 + ' ' + (9.2 - d) / 2 + ')'}
                  stroke="currentColor"
                  strokeWidth=".31"
                  strokeLinecap="square"
                >
                  {walls.map((a, j) => (
                    <path d={'M' + a.x + ' ' + a.z + (a.axis === 'x' ? 'h' : 'v') + a.len} key={j} />
                  ))}
                </g>
              </svg>
              {name}
              <small>{areas[i]} ㎡</small>
            </button>
          )
        })}
      </div>
      <div className="facade">
        <div
          className="dial"
          aria-hidden="true"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            rotate(e)
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) rotate(e)
          }}
        >
          <span>北</span>
          <span>东</span>
          <span>南</span>
          <span>西</span>
          <i style={{ transform: 'rotate(' + bearing + 'deg)' }} />
        </div>
        <div>
          <h3>
            客厅朝向{' '}
            <strong>
              {facing(bearing)} · {bearing}°
            </strong>
          </h3>
          <input
            className="bearing"
            type="range"
            aria-label="朝向度数"
            min={0}
            max={359}
            value={bearing}
            onChange={(e) => set({ ...home, bearing: +e.target.value })}
          />
        </div>
      </div>
      <div className="directions">
        {Array.from({ length: 8 }, (_, i) => (
          <button
            key={i}
            aria-pressed={i * 45 === bearing}
            onClick={() => set({ ...home, bearing: i * 45 })}
          >
            {facing(i * 45)}
          </button>
        ))}
      </div>
      <Switch label="左右镜像" value={mirror} set={(mirror) => set({ ...home, mirror })} />
      <Switch label="显示家具" value={furniture} set={(furniture) => set({ ...home, furniture })} />
      <button className="primary" onClick={done}>
        <Check size={16} />
        完成
      </button>
    </div>
  )
}
const notes = [
  '北半球白昼最短的时节。正午太阳较低，朝南窗户的光斑通常更深入房间。',
  '白昼开始延长，正午太阳仍然很低。留意窗边家具投下的长影。',
  '太阳逐渐升高，同一时刻的直射区域开始向南窗收缩。',
  '白昼渐长，朝东窗户可以更早迎来阳光。',
  '正午的太阳比冬至时更高，比较一下阳台顶板的遮光范围。',
  '日出方向逐渐靠近正东，早晨的光线会从不同角度穿过窗户。',
  '太阳从接近正东的方向升起，在接近正西的方向落下。昼夜大致等长。',
  '日出方向继续北移，东北向的窗户也可能迎来清晨的阳光。',
  '正午的日照角度渐陡，南窗下方的光斑会变窄。',
  '白昼延长。试着观察西向房间傍晚的直射时段。',
  '太阳接近夏季高点，南向阳台对正午阳光的遮挡更明显。',
  '早晨和傍晚的太阳偏北，北向窗户也可能迎来短时直射。',
  '北半球白昼最长的时节。南向阳台顶板往往能挡住高角度的阳光。',
  '白昼开始缩短，傍晚仍有较长的日照时间。',
  '太阳的正午高度开始下降。观察客厅里的光斑是否重新出现。',
  '日出方向向东回移，早晨的光斑也会随之改变方向。',
  '太阳高度继续降低，朝南房间的日照进深开始增加。',
  '昼夜逐渐接近等长，东窗与西窗适合对照观察。',
  '昼夜大致等长。北京时间的正午与当地太阳正午通常有时间差。',
  '日出偏向东南，朝南房间在上午更容易获得直射阳光。',
  '太阳逐渐降低，窗台与家具的影子拉长。',
  '白昼继续缩短。南向窗户往往有更大的室内直射范围。',
  '冬季太阳较低，阳光更容易穿过阳台进入客厅。',
  '临近冬至，留意低角度阳光在家具和墙面留下的影子。',
]
export function Terms({ day }: { day: number }) {
  const current = terms.filter((t) => t.day <= Math.round(day)).length - 1
  const [i, select] = useState(current)
  return (
    <>
      <h2 className="explain">
        {terms[i].name} · {dateLabel(terms[i].day)}
      </h2>
      <p>{notes[i % 24]}</p>
      <div className="chips terms">
        {terms.slice(0, 24).map((t, j) => (
          <button key={j} aria-pressed={i % 24 === j} onClick={() => select(j)}>
            {t.name}
          </button>
        ))}
      </div>
      <p>节气日期按北京时间计算。这里可查阅节气知识，模拟日期保持不变。</p>
    </>
  )
}
