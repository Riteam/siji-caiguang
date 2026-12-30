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
const labels=[]
const wx = {
  getWindowInfo:()=>({pixelRatio:2,windowWidth:390,windowHeight:844,screenHeight:844,safeArea:{bottom:810}}),
  getMenuButtonBoundingClientRect:()=>({bottom:76}),
  showToast:({title})=>{toast=title},
  createSelectorQuery() {
    return {
      in(){return this},select(){return this},fields(){return this},
      boundingClientRect(cb){cb({left:0,top:0,width:320,height:90});return this},
      exec(callback) {
        const ctx = {fillText(text){labels.push(text)},scale(){},clearRect(){},save(){},translate(){},fillRect(){},restore(){}}
        callback?.([{width:390,height:844,node:{getContext:type=>type==='2d'?ctx:null}}])
      }
    }
  }
}
const env = {wx,setTimeout,clearTimeout,console:{...console,warn(){}}}
vm.runInNewContext(read('scene'),{...env,module:scene})
assert.equal(typeof scene.exports.create,'function')
vm.runInNewContext(read('index'),{
  ...env,Page:p=>{page=p},require:name=>{assert.equal(name,'./scene.js');return scene.exports}
})
page.setData = (d,done)=>{Object.assign(page.data,d);done?.()}
const wait = (ms=5)=>new Promise(resolve=>setTimeout(resolve,ms))
// WeChat supplies a renderer name on Page. The scene must never replace it.
Object.defineProperty(page,'renderer',{value:'webview',writable:false})
page.onLoad()
page.onReady()
await wait(160)
const nodes=()=>[...page.nodes.values()]
const find=key=>nodes().find(n=>n.payload['aria-label']===key||n.payload.className===key)
const event=n=>({currentTarget:{dataset:{id:n.id}}})
async function tap(key) {
  const node=find(key)
  assert.ok(node,key)
  page.tap(event(node))
  await wait()
}
const content=()=>JSON.stringify(page.tree)
assert.match(content(),/四季采光/)
assert.match(content(),/10:30/)
assert.match(content(),/深圳/)
assert.ok(page.floor)
assert.match(toast,/平面/)
await tap('房屋设置')
assert.match(content(),/三室两厅/)
page.change({...event(find('bearing')),detail:{value:90}})
await wait()
assert.equal(find("bearing").payload.value,90)
await wait(160)
assert.equal(page.frame.editing,true)
assert.equal(page.previewRect.height,(844-76-34)*.43)
assert.equal(labels.at(-1),'东 · 90°')
await tap('关闭')
await tap('location')
assert.match(content(),/热门城市/)
page.change({...event(nodes().find(n=>n.localName==='input')),detail:{value:'北京'}})
await wait()
assert.match(content(),/北京/)
page.region({detail:{code:['110000','110100','110101']}})
await wait()
assert.match(content(),/东城/)
await tap('term')
assert.match(content(),/二十四节气/)
await tap('关闭')
await tap('采光详情')
assert.match(content(),/太阳正午/)
await tap('speed')
assert.match(content(),/循环播放/)
await tap('关闭')
await tap('显示设置')
assert.match(content(),/自定义采光图层/)
assert.equal(page.frame.autoLowerInterior,true)
const wallSwitch=()=>nodes().find(n=>n.payload.className==='switch' && n.firstChild.data==='随视角自动降低内墙')
for (const expected of [false,true]) {
  page.tap(event(wallSwitch()))
  await wait(160)
  assert.equal(page.frame.autoLowerInterior,expected)
}
const bearingSwitch=nodes().find(n=>n.payload.className==='switch' && n.firstChild.data==='显示房屋朝向')
page.tap(event(bearingSwitch))
await wait(160)
assert.equal(page.frame.showBearing,false)
labels.length=0
page.paint()
assert.equal(labels.length,0)
await tap('关闭')
const rail=find('rail')
for (const type of ['touchstart','touchend']) page.track({...event(rail),type,changedTouches:[{identifier:1,clientX:160,clientY:20}]})
await wait()
assert.match(content(),/12:00/)
await tap('播放一天')
await wait(160)
assert.match(content(),/暂停一天/)
page.onHide()
await wait()
assert.match(content(),/播放一天/)
page.onResize()
assert.ok(page.floor)
page.onUnload()
assert.equal(page.renderer,'webview')
console.log('Shared mobile UI, native controls, timelines and fallback passed')
