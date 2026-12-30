import { App } from '../../../src/App.tsx'
import { ids } from '../../../src/locations.ts'
import { plan } from '../../../src/plans.ts'
import { draw } from '../../light.mjs'
import { mount, h } from '../../host.js'
import { serialize, diff, image } from '../../view.js'

const pointer = {touchstart:'Down',touchmove:'Move',touchend:'Up',touchcancel:'Cancel'}
Page({
  data:{tree:[],flat:false,overlay:''},
  onLoad() {
    this.measure()
    this.unmount=mount(h(App,{autoLocate:false,registerPicker:choose=>{this.choose=choose},scene:(_,settings,onTop)=>{
      this.settings=settings
      this.onTop=onTop
      this.start()
      return {
        update:frame=>{this.frame=frame;this.paint()},
        control:action=>{
          if (this._houseScene) this._houseScene.control(action)
          else if (action==='top'||action==='reset') this.start(true)
        },
        destroy:()=>this._houseScene?.destroy()
      }
    }}),root=>{this.root=root;this.flush()})
  },
  measure() {
    const info=wx.getWindowInfo()
    const top=wx.getMenuButtonBoundingClientRect()?.bottom || (info.statusBarHeight||0)+40
    this.insets='--safe-top:'+top+'px;--safe-bottom:'+Math.max(0,info.screenHeight-(info.safeArea?.bottom||info.screenHeight))+'px'
  },
  flush() {
    const tree=serialize(this,this.root)
    const patch={}
    diff(this.tree,tree,'tree',patch)
    this.tree=tree
    if (Object.keys(patch).length) this.setData(patch)
  },
  onReady() {this.ready=true;this.start()},
  onResize() {this.measure();if(this.root)this.flush();this.start()},
  start(retry=false) {
    if (!this.ready || !this.settings || this.closed) return
    const token=this.token=(this.token||0)+1
    this._houseScene?.destroy()
    this._houseScene=this.floor=null
    const flat=!retry && this.data.flat
    this.setData({flat,overlay:''},()=>{
      if (this.closed || token!==this.token) return
      wx.createSelectorQuery().in(this).select(flat?'#floor':'#house').fields({node:true,size:true}).exec(([res])=>{
        if (this.closed || token!==this.token) return
        try {
          const {node,width,height}=res
          if (flat) {
            const ratio=Math.min(2,wx.getWindowInfo().pixelRatio)
            node.width=width*ratio
            node.height=height*ratio
            const ctx=node.getContext('2d')
            ctx.scale(ratio,ratio)
            this.floor={ctx,width,height}
            this.onTop(true)
          } else {
            const overlay=svg=>this.setData({overlay:svg?image('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">'+svg+'</svg>'):''})
            this._houseScene=require('./scene.js').create(node,width,height,this.settings,this.onTop,overlay,e=>this.fallback(e))
            this.onTop(false)
          }
          this.paint()
        } catch(e) {this.fallback(e)}
      })
    })
  },
  fallback(e) {
    console.warn(e)
    if (this.data.flat) return wx.showToast({title:'画布初始化失败',icon:'none'})
    wx.showToast({title:'当前设备使用平面视图',icon:'none'})
    this.setData({flat:true},()=>this.start())
  },
  paint() {
    const f=this.frame
    if (!f || this.hidden) return
    if (this._houseScene) this._houseScene.update(f)
    if (this.floor) {
      const {ctx,width,height}=this.floor
      ctx.save()
      ctx.translate(0,height*.25)
      draw(ctx,width,height*.47,plan(f.index),f.sun,f.mirror,f.furniture)
      ctx.restore()
    }
  },
  floorTap(){this.settings()},
  orbit(e) {
    const canvas=this._houseScene?.canvas
    if (canvas) for (const t of e.changedTouches) canvas['onpointer'+pointer[e.type].toLowerCase()]({...t,pointerId:t.identifier,button:0,clientX:t.clientX??t.x,clientY:t.clientY??t.y})
  },
  target(e){return this.nodes.get(Number(e.currentTarget.dataset.id))},
  tap(e) {
    const node=this.target(e)
    if (!node) return
    if (node.localName==='summary') {this.expanded=!this.expanded;this.flush()}
    else node.payload.onClick?.({currentTarget:node,target:node})
  },
  dismiss(e){this.tap(e)},
  ignore(){},
  region(e) {
    const codes=e.detail.code
    const city=ids.get(codes[2]) || ids.get(codes[1])
    if (city) this.choose(city)
    else wx.showToast({title:'暂缺该地区坐标',icon:'none'})
  },
  change(e) {
    const node=this.target(e)
    const value=e.detail.value
    node.payload.onChange({target:{value:node.localName==='select'?node.childNodes[value].payload.value:value}})
  },
  track(e) {
    const node=this.target(e)
    if (!node) return
    const t=e.changedTouches[0]
    const fire=()=>node.payload['onPointer'+pointer[e.type]]?.({currentTarget:node,pointerId:t.identifier,clientX:t.clientX,clientY:t.clientY})
    if (e.type==='touchstart') {
      node.pending=[fire]
      wx.createSelectorQuery().in(this).select('#d'+node.id).boundingClientRect(rect=>{
        node.rect=rect
        if (rect) node.pending?.forEach(fn=>fn())
        node.pending=null
      }).exec()
    } else if (node.pending) node.pending.push(fire)
    else if (node.rect) fire()
  },
  onHide() {
    this.hidden=true
    for (const n of this.nodes?.values()||[]) if (n.payload.className==='play playing') n.payload.onClick()
  },
  onShow(){this.hidden=false;this.paint()},
  onUnload(){this.closed=true;this.unmount?.()}
})
