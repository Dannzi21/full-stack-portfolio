import {createServer,type ServerResponse} from 'node:http'
import {readFileSync,existsSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {stripTypeScriptTypes} from 'node:module'
import {projects,type Project} from './core.ts'
import {PortfolioStore,Conflict} from './database.ts'

const root=fileURLToPath(new URL('../',import.meta.url))
const path=(p:string)=>resolve(root,p)
const read=(p:string)=>readFileSync(path(p),'utf8')

export function application(database:string){
  const store=new PortfolioStore(database)
  const streams=new Set<ServerResponse>()
  const assets=new Map<string,[string,string]>()
  const react=existsSync(path('node_modules/react/umd/react.production.min.js')) &&
              existsSync(path('node_modules/react-dom/umd/react-dom.production.min.js'))
  if(react){
    assets.set('/react.js',['text/javascript',read('node_modules/react/umd/react.production.min.js')])
    assets.set('/react-dom.js',['text/javascript',read('node_modules/react-dom/umd/react-dom.production.min.js')])
  }
  assets.set('/',['text/html',read('public/index.html').replace('<!--libraries-->',react?'<script src="/react.js"></script><script src="/react-dom.js"></script>':'')])
  assets.set('/style.css',['text/css',['style','themes','responsive','studio','relay','arena','market','tour'].map(file=>read('public/'+file+'.css')).join('\n')])
  const artwork=new Map<string,Buffer>(['arena','teams'].map(file=>['/'+file+'.webp',readFileSync(path('public/'+file+'.webp'))] as const))
  assets.set('/core.js',['text/javascript',stripTypeScriptTypes(read('src/core.ts'),{mode:'transform'})])
  for(const file of ['ui','shift','bracket','relay','icons','motion','victory','graphics','store','camera','tour','main'])assets.set('/'+file+'.js',['text/javascript',read('public/'+file+'.js')])
  const server=createServer(async(req,res)=>{
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','no-store')
    const json=(code:number,body:unknown)=>res.writeHead(code,{'Content-Type':'application/json'}).end(JSON.stringify(body))
    const host=req.headers.host??''
    if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
       (req.headers.origin && req.headers.origin!=='http://'+host))return json(403,{error:'Local requests only.'})
    const url=req.url?.split('?')[0]??''
    if(req.method==='GET'&&artwork.has(url))return res.writeHead(200,{'Content-Type':'image/webp'}).end(artwork.get(url))
    const item=assets.get(url)
    if(req.method==='GET' && item)return res.writeHead(200,{'Content-Type':item[0]+';charset=utf-8'}).end(item[1])
    if(url==='/api/events' && req.method==='GET'){
      res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'})
      streams.add(res)
      res.write(': ready\n\n')
      const timer=setInterval(()=>res.write(': ping\n\n'),15000)
      res.on('close',()=>{streams.delete(res);clearInterval(timer)})
      return
    }
    const key=url.slice(5) as Project
    if(!url.startsWith('/api/')||!projects.includes(key))return json(404,{error:'Resource not found.'})
    if(req.method==='GET')return json(200,store.read(key))
    if(req.method!=='POST')return json(405,{error:'Use GET or POST.'})
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return json(415,{error:'JSON only.'})
    try{
      const chunks:Buffer[]=[]
      let bytes=0
      for await(const part of req){
        bytes+=part.length
        if(bytes>16384)return json(413,{error:'Body too large.'})
        chunks.push(part)
      }
      const body=JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if(!Number.isSafeInteger(body?.version)||typeof body?.command?.action!=='string')return json(400,{error:'Missing revision or action.'})
      const result=store.write(key,body.version,body.command)
      json(200,result)
      const matchId=key==='bracket'&&body.command.action==='score'?body.command.id:undefined
      const event=JSON.stringify({key,version:result.version,matchId})
      for(const stream of streams)stream.write('data: '+event+'\n\n')
    }catch(e){
      if(e instanceof Conflict)return json(409,{error:e.message})
      if(e instanceof SyntaxError)return json(400,{error:'Invalid JSON.'})
      if(e instanceof Error && !('code' in e))return json(422,{error:e.message})
      json(500,{error:'Cannot save changes.'})
    }
  })
  server.on('close',()=>store.db.close())
  return server
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT||4317)
  mkdirSync(path('data'),{recursive:true})
  application(path('data/demo.sqlite')).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
}
