import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read=p=>readFileSync(p,'utf8')
const sources=[stripTypeScriptTypes(read('src/core.ts'),{mode:'transform'}),
  ...['icons','motion','victory','ui','graphics','store','camera','tour','shift','bracket','relay','main'].map(x=>read('public/'+x+'.js'))]
const js=sources.map(s=>s.replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const css=['style','themes','responsive','studio','relay','arena','market','tour'].map(file=>read('public/'+file+'.css')).join('\n')
  .replace(/\/(arena|teams)\.webp/g,path=>'data:image/webp;base64,'+readFileSync('public'+path).toString('base64'))
const page=read('public/index.html')
  .replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="/main.js"></script>',()=>'<script>window.portable=true;(()=>{\n'+js+'\n})()</script>')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/Portfolio-Preview.html',page)
