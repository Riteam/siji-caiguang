import * as T from 'three'
import { model, dispose } from '../src/model.ts'

export function create(node,width,height,ratio) {
  const gl = node.getContext('webgl2',{alpha:true,antialias:true})
  if (!gl || !gl.createVertexArray) throw Error('WebGL 2 unavailable')
  node.width = Math.round(width*ratio)
  node.height = Math.round(height*ratio)
  const canvas = {
    width:node.width,height:node.height,
    addEventListener: (...args)=>node.addEventListener?.(...args),
    removeEventListener: (...args)=>node.removeEventListener?.(...args)
  }
  const renderer = new T.WebGLRenderer({canvas,context:gl,alpha:true})
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const world = new T.Scene()
  const cam = new T.OrthographicCamera(-10,10,10,-10,.1,100)
  const sun = new T.DirectionalLight(0xffe2aa,4)
  const sky = new T.HemisphereLight(0xfffdfa,0xd8cabb,2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:50})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = .025
  world.add(sky,sun)
  let house, key, angle = -.33, pitch = .91
  function render() {
    const {w,d} = house.p
    const x = Math.sin(angle), z = Math.cos(angle)
    const h = Math.sin(pitch), c = Math.cos(pitch)
    const extent = .56 * Math.max((Math.abs(z)*w+Math.abs(x)*d)*height/width,
      (Math.abs(x)*w+Math.abs(z)*d)*h+3.8*c)
    cam.top = extent
    cam.bottom = -extent
    cam.right = extent*width/height
    cam.left = -cam.right
    cam.position.set(x*c*35,1.1+h*35,z*c*35)
    cam.lookAt(0,1.1,0)
    cam.updateProjectionMatrix()
    for (const cut of house.cuts) {
      const dir = (cut.axis==='z' ? x*house.root.scale.x : z)*c
      cut.g.scale.y = cut.side ? (dir*cut.side>.08 ? .17 : 1) : .52
    }
    renderer.render(world,cam)
  }
  return {
    update(index,furnished,mirror,s) {
      if (key !== index+':'+furnished) {
        if (house) { world.remove(house.root); dispose(house.root) }
        house = model(index,furnished,false)
        key = index+':'+furnished
        world.add(house.root)
      }
      house.root.scale.x = mirror ? -1 : 1
      sun.position.set(s.x,s.y,s.z).multiplyScalar(25)
      sun.intensity = s.y>0 ? 4.6 : 0
      sky.intensity = s.y>0 ? 1.9 : .62
      render()
    },
    rotate(dx,dy) {
      angle -= dx*.012
      pitch = Math.max(.32,Math.min(1.55,pitch+dy*.009))
      render()
    },
    close() {
      if (house) dispose(house.root)
      sun.shadow.dispose()
      renderer.dispose()
    }
  }
}
