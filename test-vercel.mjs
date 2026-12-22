import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import game from './api/game.js'

const rooms = new Map()
const preview=process.argv.includes('--preview')
const server = createServer(async (req,res)=>{
  const path=req.url.split('?')[0]
  if(preview&&req.method==='GET'&&['/','/game.js','/style.css'].includes(path)){
    res.setHeader('Content-Type',({'/':'text/html','/game.js':'text/javascript','/style.css':'text/css'})[path]+'; charset=utf-8')
    return res.end(readFileSync(path==='/'?'index.html':path.slice(1)))
  }
  if(req.method!=='POST'||!['/api.php','/api/game','/'].includes(path)){res.writeHead(404);return res.end()}
  let raw = ''
  for await (const part of req) raw += part
  try{req.body=JSON.parse(raw)}catch{res.writeHead(400);return res.end()}
  res.setHeader('Content-Type','application/json')
  req.cookies = {entre_id:req.headers.cookie?.split('=')[1]}
  res.status = n=>{res.statusCode=n;return res}
  res.json = value=>res.end(JSON.stringify(value))
  if (path !== '/') return game(req,res)
  const [verb,key,value,id,expected,next] = req.body
  const cmd = verb.toUpperCase()
  if (cmd === 'GET') return res.json({result:rooms.get(key)??null})
  if (cmd === 'SET' && !rooms.has(key)) rooms.set(key,value)
  else if (cmd === 'EVAL' && rooms.get(id) === expected) rooms.set(id,next)
  else return res.json({result:0})
  res.json({result:'OK'})
})
await new Promise(resolve=>server.listen(preview?8092:0,'127.0.0.1',resolve))
const url = `http://127.0.0.1:${server.address().port}`
process.env.UPSTASH_REDIS_REST_URL = url
process.env.UPSTASH_REDIS_REST_TOKEN = 'local-test'
process.env.TEST_API = url+'/api/game'
if(preview) console.log(url)
else try { await import('./test.mjs') } finally { server.close() }
