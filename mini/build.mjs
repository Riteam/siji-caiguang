import { build } from 'esbuild'
import { mkdir, copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
await mkdir('dist/pages/home', { recursive: true })
for (const file of ['app.json','app.js','pages/home/index.json','pages/home/index.wxml','pages/home/index.wxss']) {
  await copyFile(file, 'dist/' + file)
}
await build({
  absWorkingDir: process.cwd(),
  entryPoints: ['pages/home/index.js'],
  outfile: 'dist/pages/home/index.js',
  bundle: true, target: 'es2018', format: 'cjs', external: ['./scene.js'], minify: true, logLevel: 'info'
})


await build({
  absWorkingDir: process.cwd(),
  entryPoints: ['scene.js'], outfile: 'dist/pages/home/scene.js',
  bundle: true, target: 'es2018', format: 'cjs', minify: true, logLevel: 'info',
  // Three initializes its loader even for procedural geometry. No fetch or animation loop is used.
  banner: {js: 'var AbortController = class { constructor(){this.signal={aborted:false}} abort(){this.signal.aborted=true} }; var self = {cancelAnimationFrame:function(){}};'}
})
