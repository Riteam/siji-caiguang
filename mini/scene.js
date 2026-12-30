import { scene } from '../src/scene.ts'

// The adapter supplies the canvas, measurements and overlay used by the web renderer.
export function create(node,width,height,settings,onTop,paint,fail,intro) {
  const gl = node.getContext('webgl2',{alpha:true,antialias:true})
  if (!gl?.createVertexArray) throw Error('WebGL 2 unavailable')
  const canvas = {
    get width(){return node.width},set width(v){node.width=v},
    get height(){return node.height},set height(v){node.height=v},
    getContext:()=>gl, style:{}, remove(){}, setPointerCapture(){},
    getBoundingClientRect:()=>({x:0,y:0}),
    addEventListener:(...args)=>node.addEventListener?.(...args),
    removeEventListener:(...args)=>node.removeEventListener?.(...args)
  }
  let markup = ''
  const overlay = {
    get childNodes(){return markup ? [1] : []},
    replaceChildren(){this.innerHTML=''},
    set innerHTML(next){if (next!==markup) {markup=next;paint(next)}}
  }
  const host = {
    clientWidth:width,clientHeight:height,querySelector:()=>overlay,
    parentElement:{querySelector:sel=>({offsetTop:sel==='.daily'?height*.84:height*.09,offsetHeight:height*.1})}
  }
  const engine = scene(host,settings,onTop,canvas,fail,intro)
  return {...engine,canvas}
}
