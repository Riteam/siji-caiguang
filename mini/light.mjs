// Trace from the floor to the sun. Every intersected wall must have a clear opening.
export function lit(p, sun, x, z) {
  if (sun.y <= 0) return false
  const edge = (origin, v, limit) => v === 0 ? Infinity : ((v > 0 ? limit : 0) - origin) / v
  const exit = Math.min(edge(x, sun.x, p.w), edge(z, sun.z, p.d))
  if (exit * sun.y >= 2.76) return false
  for (const wall of p.walls) {
    const horizontal = wall.axis === 'x'
    const v = horizontal ? sun.z : sun.x
    if (!v) continue
    const t = (horizontal ? wall.z - z : wall.x - x) / v
    if (t <= 0) continue
    const pos = horizontal ? x + t * sun.x : z + t * sun.z
    const start = horizontal ? wall.x : wall.z
    if (pos < start || pos > start + wall.len) continue
    const height = t * sun.y
    if (!wall.holes.some(h => !(wall.side && h.kind === 'door') &&
      Math.abs(pos - h.center) < h.width / 2 && height >= h.sill && height <= h.top)) return false
  }
  return true
}

export function draw(ctx, width, height, p, sun, mirror, furnished) {
  ctx.clearRect(0, 0, width, height)
  const scale = Math.min((width - 28) / p.w, (height - 24) / p.d)
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.scale(mirror ? -scale : scale, scale)
  ctx.translate(-p.w / 2, -p.d / 2)
  function box(color, ...rect) {
    ctx.fillStyle = color
    ctx.fillRect(...rect)
  }
  box(sun.y > 0 ? '#dbc9ad' : '#80919b', 0, 0, p.w, p.d)
  for (let z = 0; z < p.d; z += .32) box('rgba(64,42,14,.09)',0,z,p.w,.025)
  const ray = mirror ? {...sun, x: -sun.x} : sun
  const dx = p.w / 154, dz = p.d / 120
  if (sun.y > 0) for (let j = 0; j < 120; j++) {
    let start = -1
    for (let i = 0; i <= 154; i++) {
      if (i < 154 && lit(p,ray,(i+.5)*dx,(j+.5)*dz)) {
        if (start < 0) start = i
      } else if (start >= 0) {
        box('#ffdf81',start*dx,j*dz,(i-start)*dx,dz+.035)
        start = -1
      }
    }
  }
  if (furnished) for (const [kind,x,z,w,d] of p.items) {
    if (kind === 'living') {
      const middle = z + Math.min(1.54,d/2), length = w < 3 ? 2 : 2.38
      box('#748d83',x+.03,middle-length/2,.88,length)
      box('#aa805d',x+w/2-.24,middle-.5175,.68,1.035)
      if (w >= 3) box('#aa805d',x+w-.42,middle-.945,.405,1.89)
    } else if (kind === 'table') {
      box('#b18e6a',x,z,w,d)
      for (const j of [-1,1]) for (const k of (z < .8 ? [1] : [-1,1]))
        box('#948776',x+w/2+j*w*.249-.215,z+d/2+k*.589-.21,.43,.42)
    } else if (kind === 'kitchen') {
      box('#b18e6a',x,z,w,.64)
      if (w > 2) box('#aaa9a6',x+w-.71,z+d-.76,.7,.72)
    } else if (kind === 'bed') {
      box('#fdf6e6',x,z,w,d)
      box('#acbdb1',x,z+.54,w,d-.54)
      box('#dfd8c7',x+.12,z+.08,w-.24,.32)
    } else if (kind === 'plant') box('#50775c',x-.18,z-.18,.36,.36)
    else box(kind === 'bath' ? '#cad6d4' : '#b18e6a',x,z,w,d)
  }
  for (const wall of p.walls) {
    const horizontal = wall.axis === 'x'
    const line = (color,a,b,t) => horizontal
      ? box(color,a,wall.z-t/2,b,t) : box(color,wall.x-t/2,a,t,b)
    let pos = horizontal ? wall.x : wall.z
    const end = pos + wall.len
    for (const h of [...wall.holes].sort((a,b)=>a.center-b.center)) {
      const from = h.center-h.width/2
      line('#354442',pos,from-pos,.15)
      if (h.kind !== 'door') line('#609da6',from,h.width,.085)
      pos = from+h.width
    }
    line('#354442',pos,end-pos,.15)
  }
  ctx.restore()
}
