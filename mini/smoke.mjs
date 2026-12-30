import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const output = path => readFileSync(new URL('./dist/' + path, import.meta.url), 'utf8')
for (const route of JSON.parse(output('app.json')).pages) {
  const config = JSON.parse(output(route + '.json'))
  assert.ok(config && typeof config === 'object' && !Array.isArray(config), route + '.json')
  for (const ext of ['js', 'wxml', 'wxss']) assert.ok(output(route + '.' + ext).trim(), route + '.' + ext)
}

let page, toast
const read = name => readFileSync(new URL('./dist/pages/home/'+name+'.js',import.meta.url),'utf8')
const scene = {exports:{}}
vm.runInNewContext(read('scene'),{module:scene})
assert.equal(typeof scene.exports.create,'function')
const wx = {
  getWindowInfo:()=>({pixelRatio:2}),
  showToast:({title})=>{toast=title},
  createSelectorQuery() {
    return {
      in(){return this},select(){return this},fields(){return this},
      exec(callback) {
        const ctx = {scale(){},clearRect(){},save(){},translate(){},fillRect(){},restore(){}}
        callback([{width:320,height:240,node:{getContext:type=>type==='2d'?ctx:null}}])
      }
    }
  }
}
vm.runInNewContext(read('index'),{
  wx,Page:p=>{page=p},require:name=>{assert.equal(name,'./scene.js');return scene.exports},
  setInterval,clearInterval
})
page.setData = (d,done)=>{Object.assign(page.data,d);done?.()}
page.onLoad()
page.onReady()
assert.equal(page.data.time,'10:30')
assert.match(page.data.depth,/^2\.8/)
page.region({detail:{code:['110000','110100','110101']}})
assert.match(page.data.location,/东城/)
const event = (key,value)=>({currentTarget:{dataset:{key}},detail:{value}})
page.change(event('minute',0))
assert.equal(page.data.depth,'无直射')
page.season({detail:{value:12}})
assert.equal(page.data.term,'夏至')
page.toggle(event('mirror'))
assert.equal(page.data.mirror,true)
page.play(event('day'))
page.onHide()
assert.equal(page.data.playing,'')
page.switchMode()
assert.equal(page.data.three,false)
assert.match(toast,/切回平面/)
assert.ok(page.viewport)
page.onUnload()
console.log('Mini program page smoke test passed')
