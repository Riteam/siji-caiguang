import { build } from 'esbuild'
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as icons from 'lucide-react'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read = file => readFile(file,'utf8')
const home = 'pages/home/index'
const out = 'dist/'+home
await mkdir('dist/pages/home', { recursive: true })
for (const file of ['app.json','app.js',home+'.json']) await copyFile(file,'dist/'+file)

// WXSS uses class names for HTML elements. Keep breakpoints and dimensions in style.css.
const css = postcss.parse(await read('../src/style.css'))
css.walkAtRules(rule=>{if(rule.params.includes('hover:')) rule.remove()})
css.walkRules(rule=>{
  if (rule.parent.name === 'keyframes') return
  if (/focus-visible|::backdrop/.test(rule.selector) || ['*','header > *'].includes(rule.selector)) return rule.remove()
  if (rule.selector.includes(':is(')) {
    const [all,list] = rule.selector.match(/:is\(([^)]+)\)/)
    rule.selector = list.split(',').map(v=>rule.selector.replace(all,v.trim())).join(', ')
  }
  rule.selector = rule.selector.replace(/\[aria-(pressed|checked)='true'\]/g,'.$1')
    .replace(/(^|[\s,(>])([a-z][a-z0-9]*)(?=[\s:,.{)]|$)/g,(_,sep,tag)=>sep+(tag==='canvas'?'.surface':'.t-'+tag))
})
css.walkDecls(d=>{
  if (d.prop === '--safe-top') return d.remove()
  d.value = d.value.replaceAll('dvh','vh').replace(/env\(safe-area-inset-(top|bottom)(?:, 0px)?\)/g,'var(--safe-$1)')
})
await writeFile(out+'.wxss',css.toString()+'\n'+await read(home+'.wxss'))
const template = await read(home+'.wxml')
const levels = 12
await writeFile(out+'.wxml',Array.from({length:levels},(_,i)=>template
  .replace('level0','level'+i).replaceAll('is="level1"','is="level'+(i+1)+'"')
  .replace(/<template is="level12"[^>]+\/>/g,'')).join('\n')+
  '<view capture-bind:touchstart="interrupt"><template is="level0" data="{{nodes:tree,flat:flat,overlay:overlay}}"/></view>')

// Resolve the very same Lucide icons at build time without shipping React DOM.
const sources = await Promise.all(['App','Panels','Timelines'].map(name=>read('../src/'+name+'.tsx')))
const names = new Set(sources.flatMap(s=>s.match(/import\s*\{[^}]+\}\s*from 'lucide-react'/g)
  .flatMap(line=>line.split('{')[1].split('}')[0].split(',').map(t=>t.trim().split(' ')[0]).filter(Boolean))))
const iconCode = [...names].map(name=>{
  const svg = renderToStaticMarkup(createElement(icons[name],{strokeWidth:1.7}))
  return 'export const '+name+' = props => h("icon",{...props,svg:'+JSON.stringify(svg)+'})'
}).join('\n')
const common = {absWorkingDir:process.cwd(),bundle:true,target:'es2018',format:'cjs',minify:true,logLevel:'info'}
await build({...common,entryPoints:[home+'.js'],outfile:out+'.js',external:['./scene.js'],
  tsconfigRaw:{compilerOptions:{jsx:'react'}},jsxFactory:'h',jsxFragment:'Fragment',inject:['./host.js'],alias:{react:'preact/hooks'},
  plugins:[{name:'mini-assets',setup(api){
    api.onResolve({filter:/^lucide-react$/},()=>({path:'icons',namespace:'mini'}))
    api.onLoad({filter:/.*/,namespace:'mini'},()=>({contents:iconCode}))
    api.onLoad({filter:/THIRD_PARTY_NOTICES\.txt$/},async arg=>({loader:'text',contents:await read(arg.path)+'\nPreact\n'+await read('../node_modules/preact/LICENSE')}))
  }}]})
await build({...common,entryPoints:['scene.js'],outfile:'dist/pages/home/scene.js',
  inject:['./graphics.js'],
  banner:{js:'var AbortController = class { constructor(){this.signal={aborted:false}} abort(){this.signal.aborted=true} }; var self = {cancelAnimationFrame:function(){}};'}
})
