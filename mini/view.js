const kebab = key => key.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())
export const image = svg => 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
const attr = name => ['viewBox','preserveAspectRatio'].includes(name) ? name : kebab(name)
function markup(node,fine) {
  const {localName:tag,payload:p,childNodes} = node
  if (p.className==='extra' && !fine) return ''
  const attrs = Object.entries(p).filter(([k])=>k!=='className')
    .map(([k,v])=>attr(k)+'="'+v+'"').join(' ')
  return '<'+tag+' '+attrs+'>'+childNodes.map(c=>markup(c,fine)).join('')+'</'+tag+'>'
}
function vector(node,color) {
  const p = node.payload
  const parent = node.parentNode.payload.className || ''
  const size = p.size || 24
  let svg = p.svg
  if (svg) {
    svg = svg.replace('fill="none"','fill="'+(p.fill || 'none')+'"')
      .replace('stroke-width="1.7"','stroke-width="'+(p.strokeWidth||1.7)+'"')
  } else {
    svg = markup(node,parent.includes('fine')).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')

    if (parent.includes('arc')) svg=svg.replace('<svg ','<svg width="500" height="100" ')
  }
  const style = p.svg && !(node.parentNode.parentNode?.payload.className==='camera' || parent.startsWith('play') && node.parentNode.parentNode?.payload.className==='timeText') ? 'width:'+size+'px;height:'+size+'px' : ''
  return {tag:'svg',cls:'t-svg',style,src:image(svg.replaceAll('currentColor',color))}
}

export function serialize(page,root) {
  page.nodes = new Map()
  const dark = root.payload.className.includes('dark')
  function visit(node,color,depth) {
    if (depth>=12) throw Error('WXML template depth exceeded')
    const {id,localName:tag,payload:p,childNodes:kids} = node
    if (!tag) return {id,tag:'text',text:String(node.data)}
    page.nodes.set(id,node)
    const cls = p.className || ''
    if (tag==='dialog') color='#423d32'
    if (cls==='brand') color='#da8f36'
    if (cls==='primary'||cls.includes('handle')||cls.includes('playing')||cls==='pill'&&p['aria-pressed']) color='#fff'
    if (cls.startsWith('play') && node.parentNode.payload.className==='timeText') color=dark?'#34374b':'white'
    if (cls==='locate') color='#a86f2c'
    if (p['aria-pressed'] && !cls) color='#875820'
    if (tag==='svg'||tag==='icon') return {id,...vector(node,color)}
    const n = {id,tag,cls:'t-'+tag+' '+cls+(p['aria-pressed']?' pressed':'')+(p['aria-checked']?' checked':'')}
    if (p['aria-label']) n.label=p['aria-label']
    if (p.onPointerDown) n.drag=true
    if (p.style) n.style=Object.entries(p.style).map(([k,v])=>kebab(k)+':'+v).join(';')
    if (tag==='main') n.style+=';'+page.insets
    if (cls==='viewer') return {...n,tag:'viewer'}
    if (cls==='locate') return {...n,tag:'region',children:[visit(kids[0],color,depth+1),{id:kids[1].id,tag:'text',text:'按省市区选择'}]}
    if (tag==='select') return {...n,range:kids.map(k=>k.firstChild.data),value:Math.max(0,kids.findIndex(k=>k.payload.value===p.value))}
    if (tag==='input') return p.type==='range'
      ? {...n,tag:'range',min:p.min,max:p.max,value:p.value}
      : {...n,placeholder:p.placeholder,value:p.value}
    const visible = tag==='details' && !page.expanded ? kids.slice(0,1) : kids
    n.children=visible.map(k=>visit(k,color,depth+1))
    return n
  }
  return [visit(root,dark?'#f6f5fc':'#403e38',0)]
}

// During playback, send only changed labels, positions and colors to the view.
export function diff(old,next,path,patch) {
  if (old===next) return
  if (!old || !next || typeof next!=='object' || old.id!==next.id ||
      old.length!==next.length || Object.keys(old).some(k=>!(k in next))) {
    patch[path]=next
    return
  }
  for (const k of Object.keys(next)) diff(old[k],next[k],path+(Array.isArray(next)?'['+k+']':'.'+k),patch)
}
