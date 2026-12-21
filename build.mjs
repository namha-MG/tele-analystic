import {build} from 'esbuild'
import {copyFileSync,mkdirSync,readdirSync} from 'node:fs'
mkdirSync('site',{recursive:true})
for(const name of ['index.html','app.js','style.css','data.js','portraits.png'])copyFileSync(name,'site/'+name)
const root='node_modules/.pnpm/'
const wasm=readdirSync(root).find(x=>x.startsWith('@mtcute+wasm@'))
copyFileSync(root+wasm+'/node_modules/@mtcute/wasm/mtcute.wasm','site/mtcute.wasm')
await build({entryPoints:['browser.mjs'],bundle:true,format:'esm',minify:true,outfile:'site/browser.bundle.js'})
