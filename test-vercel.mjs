import {createServer} from 'node:http'
import game from './api/game.js'

const rooms = new Map()
const server = createServer(async (req,res)=>{
  let raw = ''
  for await (const part of req) raw += part
  req.body = JSON.parse(raw)
  req.cookies = {entre_id:req.headers.cookie?.split('=')[1]}
  res.status = n=>{res.statusCode=n;return res}
  res.json = value=>res.end(JSON.stringify(value))
  if (req.url === '/api/game') return game(req,res)
  const [cmd,key,value,id,expected,next] = req.body
  if (cmd === 'GET') return res.json({result:rooms.get(key)??null})
  if (cmd === 'SET' && !rooms.has(key)) rooms.set(key,value)
  else if (cmd === 'EVAL' && rooms.get(id) === expected) rooms.set(id,next)
  else return res.json({result:0})
  res.json({result:'OK'})
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const url = `http://127.0.0.1:${server.address().port}`
process.env.KV_REST_API_URL = url
process.env.KV_REST_API_TOKEN = 'local-test'
process.env.TEST_API = url+'/api/game'
try { await import('./test.mjs') } finally { server.close() }
