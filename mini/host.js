import { h as create, Fragment, options, render } from 'preact'
export { Fragment }
export const performance = { now: () => Date.now() }
export const cancelAnimationFrame = id => clearTimeout(id)
export const requestAnimationFrame = fn => setTimeout(() => fn(Date.now()), 33)
export const navigator = {}

// Preact owns reconciliation and hooks. Only serializable presentation data crosses setData.
let serial = 0
export class Node {
  constructor(tag, data) {
    this.id = ++serial
    this.localName = tag
    this.nodeType = tag ? 1 : 3
    this.data = data
    this.childNodes = []
    this.payload = {}
    this.attributes = []
  }
  get firstChild() { return this.childNodes[0] }
  get nextSibling() {
    const list = this.parentNode?.childNodes
    return list?.[list.indexOf(this)+1]
  }
  insertBefore(node, before) {
    if (node === before) return
    node.remove()
    const i = this.childNodes.indexOf(before)
    this.childNodes.splice(i < 0 ? this.childNodes.length : i,0,node)
    node.parentNode = this
  }
  removeChild(node) { node.remove() }
  remove() {
    if (this.parentNode) {
      const list = this.parentNode.childNodes
      list.splice(list.indexOf(this),1)
      this.parentNode = null
    }
  }
  setAttribute(name,value) { this[name] = value }
  removeAttribute(name) { delete this[name] }
  showModal() {}
  close() {}
  setPointerCapture(id) { this.pointer = id }
  hasPointerCapture(id) { return this.pointer === id }
  getBoundingClientRect() { return this.rect }
}

export const document = {
  createElementNS: (_,tag) => new Node(tag),
  createTextNode: data => new Node(null,data)
}
export function h(type,props,...children) {
  if (typeof type !== 'string') return create(type,props,...children)
  const {key,ref,...payload} = props || {}
  return create(type,{key,ref,payload},...children)
}
export function mount(app,flush) {
  const root = new Node('root')
  let queued = false
  const previous = options.diffed
  options.diffed = vnode => {
    previous?.(vnode)
    if (!queued) {
      queued = true
      Promise.resolve().then(()=>{
        queued = false
        if (root.firstChild) flush(root.firstChild)
      })
    }
  }
  render(app,root)
  return () => {
    options.diffed = previous
    render(null,root)
  }
}
