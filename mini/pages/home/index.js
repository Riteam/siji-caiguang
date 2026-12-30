import { solar, daylight, days, terms, clock, dateLabel, facing, currentDay, nowBJ } from '../../../src/solar.ts'
import { plan, names, areas, reach } from '../../../src/plans.ts'
import { fallback, ids, label } from '../../../src/locations.ts'
import { draw } from '../../light.mjs'

Page({
  data: {
    day: 0, days, minute: 630, bearing: 180, index: 3, names, areas, terms: terms.slice(0,24),
    mirror: false, furnished: true, playing: '', location: label(fallback)
  },
  onLoad() {
    this.place = fallback
    this.update()
  },
  onReady() { this.resize() },
  onResize() { this.resize() },
  resize() {
    wx.createSelectorQuery().in(this).select('#floor').fields({node:true,size:true}).exec(([res])=>{
      if (!res || !res.node) return wx.showToast({title:'请升级微信以显示户型',icon:'none'})
      const {node,width,height} = res
      const ratio = Math.min(3,wx.getWindowInfo().pixelRatio)
      node.width = width*ratio
      node.height = height*ratio
      const ctx = node.getContext('2d')
      ctx.scale(ratio,ratio)
      this.viewport = {ctx,width,height}
      this.update()
    })
  },
  update(change = {}) {
    const {day,minute,bearing,index,mirror,furnished} = {...this.data,...change}
    const p = plan(index)
    const sun = solar(day,minute,this.place,bearing)
    const span = daylight(day,this.place)
    const depth = reach(p,sun,mirror)
    const term = terms.filter(t=>t.day<=day).pop()
    this.setData({...change, location:label(this.place), date:dateLabel(day), time:clock(minute),
      term:term.name, direction:facing(bearing), rise:clock(span.rise), set:clock(span.set),
      altitude:sun.alt.toFixed(1), azimuth:Math.round(sun.az)%360,
      depth:depth ? depth.depth.toFixed(2)+' m' : '无直射'})
    if (this.viewport) {
      const {ctx,width,height} = this.viewport
      draw(ctx,width,height,p,sun,mirror,furnished)
    }
  },
  region(e) {
    const place = ids.get(e.detail.code[2]) || ids.get(e.detail.code[1])
    if (!place) return wx.showToast({title:'暂缺该地区坐标',icon:'none'})
    this.place = place
    this.update()
  },
  change(e) {
    this.stop()
    const key = e.currentTarget.dataset.key
    this.update({[key]:Number(e.detail.value)})
  },
  toggle(e) {
    const key = e.currentTarget.dataset.key
    this.update({[key]:!this.data[key]})
  },
  today() {
    this.stop()
    const d = nowBJ()
    this.update({day:currentDay(d),minute:d.getUTCHours()*60+d.getUTCMinutes()})
  },
  season(e) {
    this.stop()
    this.update({day:terms[e.detail.value].day})
  },
  play(e) {
    const key = e.currentTarget.dataset.key
    const pause = key === this.data.playing
    this.stop()
    if (pause) return
    this.setData({playing:key})
    this.timer = setInterval(()=>{
      this.update(key === 'day' ? {day:(this.data.day+1)%(days+1)} : {minute:(this.data.minute+10)%1440})
    },150)
  },
  stop() {
    clearInterval(this.timer)
    if (this.data.playing) this.setData({playing:''})
  },
  onHide() { this.stop() },
  onUnload() { this.stop(); this.viewport = null }
})
