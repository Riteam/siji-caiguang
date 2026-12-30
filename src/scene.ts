import { shading } from './shading.ts'
import { createIntro } from './intro.ts'
import * as T from 'three'
import { dispose, model } from './model.ts'
import { clamp, facing, rad, solar, daylight, type Place, type Sun } from './solar.ts'
import { reach } from './plans.ts'
export type Frame = {
  editing: boolean
  index: number
  furniture: boolean
  mirror: boolean
  bearing: number
  day: number
  place: Place
  sun: Sun
  lamps: boolean
  showBearing: boolean
  autoLowerInterior: boolean
  previewRect?: { top: number; height: number; width: number }
  details: boolean
  layers: boolean[]
}
export type Action = 'top' | 'reset' | 'in' | 'out'
const initial = { angle: 0.655, pitch: 0.8, zoom: 1, x: 0, y: 0, overhead: 0 }
const overhead = { ...initial, angle: 0, pitch: Math.PI / 2, overhead: 1 }

function fitView(
  w: number, d: number, width: number, height: number, fitHeight: number,
  { angle, pitch }: Pick<typeof initial, 'angle' | 'pitch'>,
) {
  const dx = Math.abs(Math.sin(angle))
  const dz = Math.abs(Math.cos(angle))
  const spread = w * dz + d * dx
  const deep = d * dz + w * dx
  const fitWidth = (width * 0.92) / (spread + 0.61)
  const vertical = 0.948 / (deep * Math.sin(pitch) + 2.99 * Math.cos(pitch) + 0.81)
  return {
    home: Math.min(fitWidth, fitHeight * vertical),
    full: Math.min(fitWidth, height * vertical),
  }
}

// Keep the scale stable during free orbit outside the settings preview.
function fitViews(w: number, d: number, width: number, height: number, fitHeight: number, pointerSpace: number) {
  return {
    normal: fitView(w, d, width, height, fitHeight, initial),
    top: fitView(w, d, width, height, Math.max(1, fitHeight - pointerSpace), overhead),
  }
}

const pointerGap = 6

// A single ground decal, including the lettering, so depth testing and orbit work as for the floor.
function groundPointer() {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 384
  const ctx = canvas.getContext('2d')!
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = 1
  function paint(frame: Frame) {
    const dark = frame.sun.alt < -4
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = dark ? '#ffbe61' : '#cf8726'
    ctx.beginPath()
    ctx.moveTo(384, 189)
    ctx.lineTo(314, 34)
    ctx.lineTo(384, 77)
    ctx.lineTo(454, 34)
    ctx.closePath()
    ctx.fill()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '600 110px "Microsoft YaHei", sans-serif'
    ctx.fillStyle = dark ? '#ffda98' : '#935a19'
    const angle = frame.editing ? ' · ' + frame.bearing + '°' : ''
    ctx.fillText(facing(frame.bearing) + angle, 384, 285, 742)
    map.needsUpdate = true
  }
  return { mesh, paint }
}

export function scene(
  host: HTMLDivElement, settings: () => void, onTop: (v: boolean) => void,
  canvasNode?: HTMLCanvasElement, onError?: (error: unknown) => void, intro = createIntro(),
) {
  const world = new T.Scene(),
    cam = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 160)
  const renderer = new T.WebGLRenderer({
    canvas: canvasNode,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const post = shading(renderer)
  const canvas = renderer.domElement
  if (!canvasNode) host.prepend(canvas)
  const season = host.parentElement!.querySelector<HTMLElement>('.season')!
  const daily = host.parentElement!.querySelector<HTMLElement>('.daily')!
  const portrait = matchMedia('(orientation: portrait) and (max-width: 760px)')
  const sidePanel = matchMedia('(min-width: 761px)')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const input = canvasNode ? null : new AbortController()
  if (input) {
    const interrupt = () => {
      intro.stop()
      input.abort()
    }
    for (const event of ['pointerdown', 'wheel', 'keydown', 'click', 'input'])
      window.addEventListener(event, interrupt, { capture: true, passive: true, signal: input.signal })
  }
  let introScale = 1
  let preview = 0
  let previewTop = 0, previewHeight = 0, previewWidth = 0
  let fitHeight = 0,
    centerOffset = 0
  let house = model(3, true),
    f: Frame,
    angle = initial.angle,
    pitch = initial.pitch,
    zoom = initial.zoom,
    overheadMix = initial.overhead,
    panX = 0,
    panY = 0,
    width = 0,
    height = 0
  let dest = { ...initial }
  let views: ReturnType<typeof fitViews> | undefined
  const sky = new T.HemisphereLight(0xfffdfa, 0xe1d9d3, 2.04)
  const fill = new T.DirectionalLight(0xffffff, 1.05)
  fill.position.set(2, 5, 7)
  const sun = new T.DirectionalLight(0xffdf9f, 4.67)
  sun.castShadow = true
  const sh = sun.shadow
  sh.mapSize.set(2048, 2048)
  Object.assign(sh.camera, { left: -8.6, right: 8.6, top: 8.6, bottom: -8.6, near: 1, far: 60 })
  sh.bias = -0.00014
  sh.normalBias = 0.009
  const lamps = Array.from({ length: 4 }, () => new T.PointLight(0xffbe70, 0, 6, 1.6))
  world.add(house.root, sky, fill, sun, ...lamps)
  const tex = document.createElement('canvas')
  tex.width = tex.height = 512
  const k = tex.getContext('2d')!
  for (const [blur, alpha] of [
    [32, 0.27],
    [10, 0.23],
    [4, 0.13],
  ]) {
    k.filter = 'blur(' + blur + 'px)'
    k.fillStyle = 'rgba(60,41,24,' + alpha + ')'
    k.fillRect(68, 68, 376, 376)
  }
  const ground = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ transparent: true, map: new T.CanvasTexture(tex), depthWrite: false }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.309
  world.add(ground)
  const marker = groundPointer()
  world.add(marker.mesh)
  const overlay = host.querySelector('.overlay')!
  const line = (pts: string, color: string, dash = '') =>
    '<polyline points="' +
    pts +
    '" stroke="' +
    color +
    '" stroke-width="2" stroke-dasharray="' +
    dash +
    '" fill="none" stroke-linecap="round"/>'
  function drawInfo() {
    if (!f.details) {
      if (overlay.childNodes.length) overlay.replaceChildren()
      return
    }
    const { p } = house,
      { sun: s, layers: l } = f,
      sign = f.mirror ? -1 : 1
    function pt(x: number, y: number, z: number) {
      const v = new T.Vector3(x, y, z).project(cam)
      return [Math.round((v.x + 1) * 0.5 * width), Math.round((1 - v.y) * 0.5 * height)]
    }
    const r = Math.hypot(p.w, p.d) * 0.53
    const orb = (s: Sun) => pt(s.x * r, 1 + s.y * r, s.z * r)
    let html = ''
    if (l[0]) {
      const { rise, set } = daylight(f.day, f.place)
      html += line(
        Array.from({ length: 65 }, (_, i) =>
          orb(solar(f.day, rise + ((set - rise) * i) / 64, f.place, f.bearing)),
        ).join(' '),
        '#d59034',
        '4 5',
      )
      if (s.y > 0) {
        const [x, y] = orb(s)
        html +=
          '<circle cx="' + x + '" cy="' + y + '" r="8" fill="#ffb52c" stroke="white" stroke-width="2"/>'
      }
    }
    if (l[1] && s.y > 0) {
      const hit = reach(p, s, f.mirror)
      const x = hit ? sign * (hit.x - p.w * 0.5) : 0,
        z = hit ? p.d * 0.5 - p.balcony - hit.depth : 0
      const a = pt(x, 0.02, z)
      html += line([pt(x + s.x * r, 0.02 + s.y * r, z + s.z * r), a].join(' '), '#e39b2a', '7 4')
    }
    const result = reach(p, s, f.mirror)
    if (l[2] && result) {
      const x = sign * (result.x - p.w * 0.5),
        z = p.d * 0.5 - p.balcony
      const a = pt(x, 0.125, z),
        b = pt(x, 0.125, z - result.depth)
      html += line([a, b].join(' '), '#965c24')
      for (const [cx, cy] of [a, b])
        html += '<circle cx="' + cx + '" cy="' + cy + '" r="3" stroke="white" fill="#965c24"/>'
      html +=
        '<text x="' +
        b[0] +
        '" y="' +
        (b[1] - 7) +
        '" fill="#794b22" font-size="13" font-weight="600" text-anchor="middle" stroke="white" stroke-width="3" paint-order="stroke">' +
        result.depth.toFixed(2) +
        ' m</text>'
    }
    if (l[3]) {
      const north = -f.bearing * rad - angle
      const dx = Math.sin(north),
        dy = Math.cos(north)
      html +=
        '<g transform="translate(' +
        (width < 570 ? 38 : width * 0.24) +
        ',' +
        height * 0.74 +
        ')" fill="currentColor"><circle r="22" fill="#ffffff70" stroke="currentColor" stroke-opacity=".15"/><path d="M0,-5 L-5,10 L0,7 L5,10Z" transform="rotate(' +
        (180 - Math.atan2(dx, dy) / rad) +
        ')"/><text x="' +
        dx * 33 +
        '" y="' +
        (dy * 33 + 5) +
        '" text-anchor="middle" font-size="12">北</text></g>'
    }
    overlay.innerHTML = html
  }
  let raf = 0,
    prev: number | undefined
  function request() {
    if (!raf) raf = requestAnimationFrame(onError ? ms => {
      try { draw(ms) } catch (error) { onError(error) }
    } : draw)
  }
  function draw(ms: number) {
    raf = 0
    if (!f || intro.paused) return
    if (reducedMotion.matches) intro.stop()
    // Limit sustained idle rendering to about 30 fps. Input bypasses this limit.
    if (intro.rotating && prev !== undefined && ms - prev < 32) {
      request()
      return
    }
    const nextWidth = host.clientWidth
    const nextHeight = host.clientHeight
    if (!nextWidth || !nextHeight) return
    // setSize clears the WebGL buffer. Resize only in the frame that repaints it,
    // never in a ResizeObserver callback between rendering and browser paint.
    const resized = nextWidth !== width || nextHeight !== height
    if (resized) {
      width = nextWidth
      height = nextHeight
      renderer.setSize(width, height, false)
      // Reserve space in the default camera framing, never in the drawing buffer.
      const desktop = width > 760 && (height > 520 || matchMedia('(pointer: fine)').matches)
      const top = desktop ? season.offsetTop + season.offsetHeight : 0
      const bottom = desktop ? daily.offsetTop : height
      fitHeight = bottom > top ? bottom - top : height
      centerOffset = bottom > top ? (top + bottom - height) / 2 : 0
      views = undefined
    }
    const elapsed = prev === undefined ? 0 : Math.max(0, ms - prev)
    const dt = clamp(elapsed, 1, 40)
    prev = ms
    let moving = false
    function smooth(a: number, b: number, speed = 58) {
      if (Math.abs(b - a) < 0.0003) return b
      moving = true
      return b + (a - b) * Math.exp(-dt / speed)
    }
    const motion = intro.advance(Math.min(elapsed, 80))
    if (motion) {
      introScale = motion.scale
      angle = dest.angle = initial.angle + motion.angle
      moving = true
    } else {
      introScale = reducedMotion.matches ? 1 : smooth(introScale, 1)
      angle = smooth(angle, dest.angle)
    }
    pitch = smooth(pitch, dest.pitch)
    zoom = smooth(zoom, dest.zoom)
    overheadMix = smooth(overheadMix, dest.overhead)
    panX = smooth(panX, dest.x)
    panY = smooth(panY, dest.y)
    const { p, root, cuts } = house,
      { w, d } = p
    const sign = f.mirror ? -1 : 1
    root.scale.x = sign
    const dx = Math.sin(angle),
      dz = Math.cos(angle),
      sa = Math.sin(pitch),
      ca = Math.cos(pitch)
    cam.position.set(dx * ca * 43, 1.09 + 43 * sa, dz * ca * 43)
    cam.up.set(-dx * sa, ca, -dz * sa)
    cam.lookAt(0, 1.09, 0)
    const pointerSize = clamp(width * 0.1, 44, 52)
    const pointerSpace = f.showBearing ? pointerSize + pointerGap : 0
    views ??= fitViews(w, d, width, height, fitHeight, pointerSpace)
    const homeScale = T.MathUtils.lerp(views.normal.home, views.top.home, overheadMix)
    const fullScale = T.MathUtils.lerp(views.normal.full, views.top.full, overheadMix)
    // Keep the previous maximum magnification even when the initial view is smaller.
    const normalScale =
      (zoom <= 1 ? zoom * homeScale : T.MathUtils.lerp(homeScale, 3 * fullScale, (zoom - 1) / 2)) *
      (f.details && f.layers[0] ? 0.84 : 1)
    const sheet = f.editing && (portrait.matches || sidePanel.matches)
      ? host.parentElement!.querySelector('dialog[open]')
      : null
    const targetPreview = sheet || f.previewRect ? 1 : 0
    // Measure the final sheet layout without its slide-in transform. Keep it for the return animation.
    if (f.previewRect) {
      previewTop = f.previewRect.top
      previewHeight = f.previewRect.height
      previewWidth = f.previewRect.width
    } else if (sheet && (!preview || resized)) {
      const main = host.parentElement!
      if (sidePanel.matches) {
        previewWidth = sheet.getBoundingClientRect().left
        previewTop = main.querySelector('header')!.offsetHeight
        previewHeight = height - previewTop
      } else {
        previewWidth = width
        previewTop = parseFloat(getComputedStyle(main).getPropertyValue('--safe-top')) || 0
        previewHeight = height - sheet.getBoundingClientRect().height - previewTop
      }
    }
    preview = reducedMotion.matches ? targetPreview : smooth(preview, targetPreview, 95)
    // At oblique angles the marker fits in the empty corners of the projected plan.
    const gutter = pointerSpace * (dx ** 6 + dz ** 6)
    const previewScale = preview
      ? fitView(w, d, previewWidth - Math.abs(dx) * gutter, height, previewHeight - Math.abs(dz) * sa * gutter, { angle, pitch }).home * 0.96
      : normalScale
    const scale = T.MathUtils.lerp(normalScale * introScale, previewScale, preview)
    // Convert CSS pixels to ground units, keeping the decal flat at every zoom level.
    const length = pointerSize / scale
    marker.mesh.scale.set(2 * length, length, 1)
    marker.mesh.position.set(
      (p.pane.center - w / 2) * sign,
      ground.position.y,
      d / 2 + (pointerGap + pointerSize / 2) / scale,
    )
    const x = T.MathUtils.lerp(panX, (previewWidth - width + dx * gutter) / 2, preview)
    const y = T.MathUtils.lerp(
      panY + centerOffset - pointerSpace * overheadMix / 2,
      previewTop + (previewHeight - height - dz * sa * gutter) / 2,
      preview,
    )
    cam.left = (-width / 2 - x) / scale
    cam.right = (width / 2 - x) / scale
    cam.top = (height / 2 + y) / scale
    cam.bottom = (-height / 2 + y) / scale
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    for (const c of cuts) {
      const v = (c.axis === 'z' ? dx * sign : dz) * ca
      const front = c.side ? v * c.side : Math.abs(v) * ((c.mid - 0.5) * v > 0 ? 1.16 : 0.7)
      const target = c.side
        ? 1 - 0.826 * clamp((front - 0.045) / 0.245)
        : f.autoLowerInterior ? 1 - 0.675 * clamp((front - 0.15) / 0.35) : 1
      c.g.scale.y = smooth(c.g.scale.y, target, 81)
    }
    post.render(world, cam)
    drawInfo()
    if (moving) request()
  }
  const resize = new ResizeObserver(request)
  resize.observe(host)
  const pointers = new Map<number, { x: number; y: number }>()
  let drag = false,
    right = false,
    downX = 0,
    downY = 0
  function pinch() {
    const [a, b] = [...pointers.values()]
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : null
  }
  function pan(x: number, y: number) {
    dest.x = clamp(dest.x + x, -width * 0.38, width * 0.38)
    dest.y = clamp(dest.y + y, -height * 0.38, height * 0.38)
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    downX = e.clientX
    downY = e.clientY
    right = e.button === 2
    drag = pointers.size > 1 || right
  }
  canvas.onpointermove = (e) => {
    const last = pointers.get(e.pointerId)
    if (!last) return
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) drag = true
    if (!drag) return
    const before = pinch(),
      x = e.clientX - last.x,
      y = e.clientY - last.y
    last.x = e.clientX
    last.y = e.clientY
    const after = pinch()
    if (before && after) {
      dest.zoom = clamp((dest.zoom * after.d) / Math.max(before.d, 1), 0.62, 3)
      pan(after.x - before.x, after.y - before.y)
    } else if (right) pan(x, y)
    else {
      dest.angle -= x * 0.008
      dest.pitch = clamp(dest.pitch + y * 0.006, 0.22, Math.PI / 2)
      onTop(dest.pitch === Math.PI / 2)
    }
    request()
  }
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId)
    drag = true
  }
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (drag) return
    const b = canvas.getBoundingClientRect(),
      ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(((e.clientX - b.x) / width) * 2 - 1, 1 - ((e.clientY - b.y) / height) * 2),
      cam,
    )
    if (
      ray.intersectObject(house.root).some((i) => ((i.object as T.Mesh).material as T.Material).colorWrite)
    )
      settings()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    dest.zoom = clamp(dest.zoom * Math.exp(-e.deltaY * 0.001), 0.62, 3)
    request()
  }
  return {
    update(next: Frame) {
      if (f && (f.index !== next.index || f.showBearing !== next.showBearing)) views = undefined
      marker.mesh.visible = next.showBearing
      if (f && (f.index !== next.index || f.furniture !== next.furniture)) {
        world.remove(house.root)
        dispose(house.root)
        house = model(next.index, next.furniture)
        world.add(house.root)
      }
      if (!f || next.bearing !== f.bearing || next.editing !== f.editing || (next.sun.alt < -4) !== (f.sun.alt < -4)) {
        marker.paint(next)
      }
      f = next
      const { w, d } = house.p,
        s = f.sun
      const day = clamp((s.alt + 8) / 16),
        warm = clamp((18 - s.alt) / 18),
        lamp = f.lamps && !f.details ? clamp((3 - s.alt) / 8) : 0
      ground.scale.set((w + 0.15) * 1.36, (d + 0.15) * 1.36, 1)
      sky.color.set(0x9ab5ee).lerp(new T.Color(0xf5f7ff), day)
      sky.intensity = 0.46 + day * 1.13
      fill.intensity = 0.18 + day * 1.14
      fill.color.set(0x94aeff).lerp(new T.Color(0xfff9f0), day)
      sun.position.set(s.x, s.y, s.z).multiplyScalar(25)
      sun.color.set(0xffdb9e).lerp(new T.Color(0xff9e59), warm)
      sun.intensity = s.y > 0 ? 4.75 * clamp(s.y / 0.25) ** 0.52 : 0
      sun.visible = s.y > 0
      for (let i = 0; i < 4; i++) {
        lamps[i].position.set(w * (i % 2 ? 0.26 : -0.26), 1.98, d * (i < 2 ? -0.26 : 0.23))
        lamps[i].intensity = lamp * (w > 8 ? 10 : 6)
      }
      request()
    },
    control(a: Action) {
      intro.stop()
      if (a === 'reset' || a === 'top') {
        const top = a === 'top' && dest.pitch !== Math.PI / 2
        dest = { ...(top ? overhead : initial) }
        // Return by the shortest arc, including after a long idle orbit.
        dest.angle += Math.round((angle - dest.angle) / (2 * Math.PI)) * 2 * Math.PI
        onTop(top)
      } else dest.zoom = clamp(dest.zoom * (a === 'in' ? 1.2 : 1 / 1.2), 0.62, 3)
      request()
    },
    destroy() {
      input?.abort()
      cancelAnimationFrame(raf)
      resize.disconnect()
      dispose(world)
      post.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
