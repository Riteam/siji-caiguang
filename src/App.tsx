import { useState, useRef, useEffect, useMemo } from 'react'
import {
  MapPin,
  ChevronDown,
  SlidersHorizontal,
  RotateCcw,
  Box,
  Scan,
  House as HomeIcon,
  Clock3,
  Layers2,
  Plus,
  Minus,
  Settings2,
  ChevronRight,
} from 'lucide-react'
import { clock, clamp, days, nowBJ, currentDay, daylight, solar, skyColor, type Place } from './solar.ts'
import { nearest, fallback, label } from './locations.ts'
import { plan, reach } from './plans.ts'
import type { scene as Engine, Action } from './scene.ts'
import { Location, Sheet, Switch, Terms, House, type Home } from './Panels.tsx'
import { Season, Daily, type Track, type Mode } from './Timelines.tsx'
import notices from '../THIRD_PARTY_NOTICES.txt?raw'
const titles = {
  location: '选择位置',
  house: '房屋设置',
  speed: '播放设置',
  term: '二十四节气',
  options: '显示设置',
  layers: '采光图层',
}
type Panel = keyof typeof titles
export function App({ scene, autoLocate = true, registerPicker }: { scene: typeof Engine; autoLocate?: boolean; registerPicker?: (choose: (place: Place) => void) => void }) {
  const [home, setHome] = useState<Home>({ index: 3, mirror: false, furniture: true, bearing: 180 })
  const [place, setPlace] = useState(fallback),
    [day, setDay] = useState(0),
    [time, setTime] = useState(630)
  const [details, setDetails] = useState(false),
    [layers, setLayers] = useState([true, true, true, true, true])
  const [lamps, setLamps] = useState(true),
    [showBearing, setShowBearing] = useState(true),
    [autoLowerInterior, setAutoLowerInterior] = useState(true),
    [top, setTop] = useState(false),
    [panel, setPanel] = useState<Panel>()
  const [playing, play] = useState<Mode>(),
    [speed, rate] = useState(1),
    [loop, repeat] = useState(true),
    [lightOnly, only] = useState(false)
  const [info, notice] = useState(''),
    [err, error] = useState(false)
  const engine = useRef<ReturnType<typeof scene> | null>(null),
    stage = useRef<HTMLDivElement>(null)
  const resume = useRef<Mode>(undefined),
    locToken = useRef(0)
  const daylightNow = useMemo(() => daylight(day, place), [day, place])
  const { rise, set, noon } = daylightNow
  const sun = solar(day, time, place, home.bearing)
  const depth = reach(plan(home.index), sun, home.mirror)
  const open = (key: Panel) => {
    play(undefined)
    setPanel(key)
  }
  const close = () => setPanel(undefined)
  function choose(v: Place) {
    locToken.current++
    setPlace(v)
    close()
    notice('')
  }
  function locate() {
    const key = ++locToken.current
    const fail = () => {
      if (key === locToken.current) notice('未能获取定位，当前使用' + label(place))
    }
    if (!navigator.geolocation) {
      fail()
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        if (key !== locToken.current) return
        const city = nearest(c.longitude, c.latitude)
        if (!city) {
          fail()
          return
        }
        setPlace(city)
        notice('已定位至' + label(city) + '附近')
      },
      fail,
      { timeout: 6500, maximumAge: 60000 },
    )
  }
  useEffect(() => {
    registerPicker?.(choose)
    if (autoLocate) locate()
    try {
      engine.current = scene(stage.current!, () => open('house'), setTop)
    } catch (e) {
      console.error(e)
      error(true)
    }
    return () => engine.current?.destroy()
  }, [])
  useEffect(() => {
    if (!info) return
    const id = setTimeout(() => notice(''), 3500)
    return () => clearTimeout(id)
  }, [info])
  const editing = panel === 'house'
  useEffect(() => {
    engine.current?.update({ ...home, day, place, sun, details, lamps, layers, editing, showBearing, autoLowerInterior })
  }, [home, day, time, place, details, lamps, layers, editing, showBearing, autoLowerInterior])
  useEffect(() => {
    if (!playing) return
    const lower = playing === 'season' || !lightOnly ? 0 : rise,
      upper = playing === 'season' ? days : lightOnly ? set : 1440
    let pos = playing === 'season' ? day : time,
      prev = performance.now(),
      id = 0
    if (pos >= upper || pos < lower) pos = lower
    const update = playing === 'season' ? setDay : setTime
    function step(stamp: number) {
      pos +=
        (Math.max(0, Math.min(180, stamp - prev)) * speed * (upper - lower)) /
        (playing === 'season' ? 36000 : 24000)
      prev = stamp
      if (pos >= upper) {
        if (loop) pos = lower + (pos - upper)
        else {
          update(upper)
          play(undefined)
          return
        }
      }
      update(pos)
      id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [playing, speed, lightOnly, loop, place])
  const track = (mode: Mode): Track => ({
    value: mode === 'season' ? day : time,
    playing: playing === mode,
    start: () => {
      resume.current = playing === mode ? undefined : playing
      play(undefined)
    },
    end: () => {
      play(resume.current)
      resume.current = undefined
    },
    change: mode === 'season' ? setDay : setTime,
    toggle: () => play(playing === mode ? undefined : mode),
  })
  const now = () => {
    const n = nowBJ()
    play(undefined)
    setDay(currentDay(n))
    setTime(n.getUTCHours() * 60 + n.getUTCMinutes())
  }
  const action = (v: Action) => engine.current?.control(v)
  const bg = skyColor(sun.alt, time > noon, day)
  const dark = sun.alt < -4
  return (
    <main
      style={{ backgroundColor: bg }}
      className={
        (dark ? 'dark ' : '') + (editing ? 'editing ' : '') + (details ? 'analysing' : '')
      }
    >
      <header>
        <div className="brand">
          <svg
            viewBox="0 0 36 36"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 20 18 9l14 11M8 19v10h20V19M18 2v3M5 7l2 2m24-2-2 2" />
            <path d="M12 27a6 6 0 0 1 12 0" fill="currentColor" />
          </svg>
          四季采光
        </div>
        <button className="location" onClick={() => open('location')}>
          <MapPin size={16} />
          <span>{label(place)}</span>
          <ChevronDown size={14} />
        </button>
        <div className="tools">
          <button className="plain" onClick={now} title="此刻" aria-label="此刻">
            <Clock3 size={17} />
            <span>此刻</span>
          </button>
          <button
            className="pill"
            aria-pressed={details}
            onClick={() => setDetails(!details)}
            aria-label="采光详情"
            title="采光详情"
          >
            <Layers2 size={17} />
            <span>采光详情</span>
          </button>
          <button
            className="options"
            title="显示设置"
            aria-label="显示设置"
            onClick={() => open('options')}
          >
            <SlidersHorizontal size={18} />
          </button>
        </div>
      </header>
      <Season t={track('season')} open={() => open('term')} details={details} />
      <div className="viewer" ref={stage}>
        <svg className="overlay" />
        {err && <p className="err">无法启动 3D 视图。请在支持 WebGL 2 的浏览器中开启硬件加速后刷新。</p>}
      </div>
      <div className="camera">
        <button title="房屋设置" aria-label="房屋设置" onClick={() => open('house')}>
          <HomeIcon />
        </button>
        <button
          title={top ? '立体视角' : '俯视图'}
          aria-label={top ? '立体视角' : '俯视图'}
          onClick={() => action('top')}
        >
          {top ? <Box /> : <Scan />}
        </button>
        <button title="恢复视角" aria-label="恢复视角" onClick={() => action('reset')}>
          <RotateCcw />
        </button>
        <button className="zoom" title="放大" aria-label="放大" onClick={() => action('in')}>
          <Plus />
        </button>
        <button className="zoom" title="缩小" aria-label="缩小" onClick={() => action('out')}>
          <Minus />
        </button>
      </div>
      {details && (
        <aside onClick={() => open('layers')}>
          <button>
            <Settings2 size={15} />
            采光图层
            <ChevronRight size={13} />
          </button>
          {layers[4] && (
            <>
              <div>
                高度角 <b>{sun.alt.toFixed(1)}°</b>
              </div>
              <div>
                方位角 <b>{sun.az.toFixed(1)}°</b>
              </div>
              <div>
                太阳正午 <b>{clock(noon)}</b>
              </div>
            </>
          )}
          {layers[2] && (
            <div>
              客厅空房进深 <b>{depth ? depth.depth.toFixed(2) + ' m' : '无直射'}</b>
            </div>
          )}
        </aside>
      )}
      <Daily
        t={track('time')}
        rise={rise}
        set={set}
        speed={speed}
        speedMenu={() => open('speed')}
        details={details}
      />
      {info && (
        <div className="notice" role="status">
          {info}
        </div>
      )}
      {panel && (
        <Sheet title={titles[panel]} close={close}>
          {panel === 'location' && (
            <Location
              place={place}
              choose={choose}
              locate={() => {
                close()
                locate()
              }}
            />
          )}
          {panel === 'house' && <House home={home} set={setHome} done={close} />}
          {panel === 'term' && <Terms day={day} />}
          {panel === 'speed' && (
            <>
              <h3>播放速度</h3>
              <div className="chips">
                {[0.5, 1, 2, 4].map((v) => (
                  <button aria-pressed={speed === v} key={v} onClick={() => rate(v)}>
                    {v}×
                  </button>
                ))}
              </div>
              <Switch label="循环播放" value={loop} set={repeat} />
              <Switch label="一天仅播放白昼" value={lightOnly} set={only} />
              <p>播放四季时固定北京时间，播放一天时固定日期。拖动另一条时间轴后会自动续播。</p>
            </>
          )}
          {panel === 'options' && (
            <>
              <Switch label="入夜自动开灯" value={lamps} set={setLamps} />
              <Switch label="显示房屋朝向" value={showBearing} set={setShowBearing} />
              <Switch label="随视角自动降低内墙" value={autoLowerInterior} set={setAutoLowerInterior} />
              <Switch label="采光详情" value={details} set={setDetails} />
              <button className="row" onClick={() => open('layers')}>
                自定义采光图层
                <ChevronRight size={16} />
              </button>
              <button className="row" onClick={() => open('speed')}>
                播放设置
                <ChevronRight size={16} />
              </button>
              <h3>观察房屋</h3>
              <p>拖动旋转，双指或滚轮缩放，双指或右键拖动平移。轻点房屋调整户型与朝向。</p>
              <p>
                模拟采用北京时间及理想晴天。室内房门关闭，屋顶与隐藏的墙体仍遮光。未考虑周围楼栋、天气与玻璃透光率，结果仅供体验参考。
              </p>
              <details>
                <summary>第三方软件与数据来源</summary>
                <pre>{notices}</pre>
              </details>
            </>
          )}
          {panel === 'layers' && (
            <>
              {['太阳轨迹', '阳光方向', '客厅进深标尺', '北向指示', '太阳角度与正午时间'].map((name, i) => (
                <Switch
                  label={name}
                  key={name}
                  value={layers[i]}
                  set={(val) => setLayers(layers.map((l, j) => (i === j ? val : l)))}
                />
              ))}
              <p>
                标尺估算客厅主窗到地面最远直射点的垂直进深，不计家具。详情模式会关闭室内灯光。所有时间均为北京时间。
              </p>
              <button
                className="primary"
                onClick={() => {
                  setDetails(true)
                  close()
                }}
              >
                查看采光详情
              </button>
            </>
          )}
        </Sheet>
      )}
    </main>
  )
}
