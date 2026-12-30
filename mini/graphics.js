export const document = {
  createElement() { return wx.createOffscreenCanvas({type:'2d',width:1,height:1}) }
}
export const devicePixelRatio = wx.getWindowInfo().pixelRatio
export const matchMedia = () => ({matches:false})
export const ResizeObserver = class { observe() {} disconnect() {} }
export const requestAnimationFrame = cb => setTimeout(()=>cb(Date.now()),16)
export const cancelAnimationFrame = id => clearTimeout(id)
