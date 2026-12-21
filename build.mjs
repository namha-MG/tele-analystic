import {build} from 'esbuild'
import {copyFileSync,mkdirSync,readdirSync} from 'node:fs'
mkdirSync('site',{recursive:true})
for(const name of ['index.html','app.js','style.css','data.js','cache.js','portraits.png'])copyFileSync(name,'site/'+name)
const root='node_modules/.pnpm/'
const wasm=readdirSync(root).find(x=>x.startsWith('@mtcute+wasm@'))
copyFileSync(root+wasm+'/node_modules/@mtcute/wasm/mtcute.wasm','site/mtcute.wasm')
const publicKey=process.env.PUBLIC_TELEGRAM_APP_KEY||''
if(process.env.GITHUB_ACTIONS&&!publicKey)throw Error('Missing PUBLIC_TELEGRAM_APP_KEY')
await build({entryPoints:['browser.mjs'],bundle:true,format:'esm',minify:true,outfile:'site/browser.bundle.js',
 define:{PUBLIC_TELEGRAM_APP_KEY:JSON.stringify(publicKey)}})
