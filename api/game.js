const { randomBytes, randomInt, createHash } = require('node:crypto')
const cards = require('../cards.json')

async function redis(command) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) throw new GameError('Falta conectar Upstash Redis en Vercel.')
  const res = await fetch(url, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command), signal: AbortSignal.timeout(3500)
  })
  const data = await res.json()
  if (!res.ok || data.error) throw new Error('Redis')
  return data.result
}

class GameError extends Error {}
function text(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new GameError('Revisa el texto.')
  return value.trim()
}

function draw(r, d) {
  if (['Libre','Progresivo'].includes(d.mode)) r.mode = d.mode
  if (Number.isInteger(d.level) && cards[d.level]) r.level = d.level
  if (r.mode === 'Progresivo') r.level = Math.min(5, 1 + Math.floor(r.count / 5))
  if (['Todo','Rápida','Adivina',0,1,2,3,4,5].includes(d.filter)) r.filter = d.filter
  r.id++
  r.answers = [null,null]
  r.reactions = [null,null]
  r.typing = [0,0]
  r.match = false
  if (d.custom) {
    r.card = { kind:6, q:text(d.custom,240), options:[], target:null }
    return
  }
  const pool = cards[r.level].map((card,i)=>({...card,key:`${r.level}-${i}`})).filter(({kind})=>{
    if (r.filter === 'Rápida') return [1,2,3].includes(kind)
    if (r.filter === 'Adivina') return kind < 3
    return r.filter === 'Todo' || kind === r.filter
  })
  let left = pool.filter(c=>!r.used[c.key])
  if (!left.length) {
    for (const c of pool) delete r.used[c.key]
    left = pool
  }
  const varied = left.filter(c=>c.kind !== r.card?.kind)
  const choices = varied.length ? varied : left
  r.card = choices[randomInt(choices.length)]
  r.used[r.card.key] = true
  const guess = r.filter === 'Adivina' || (r.filter === 'Todo' && r.id%4 === 0 && r.card.kind < 3)
  r.card.target = guess ? r.count%2 : null
}

function update(r,d,key,now) {
  let me = r.keys.indexOf(key)
  if (me < 0) {
    if (!['join','create'].includes(d.action) || r.keys.length >= 2 || r.ended)
      throw new GameError('Sala privada, llena o cerrada.')
    const name = text(d.name,24)
    if (r.names.includes(name)) throw new GameError('Elige otro nombre.')
    me = r.keys.length
    r.keys.push(key)
    r.names.push(name)
  }
  if (!r.seen[me] || now-r.seen[me] >= 5000) r.seen[me] = now
  if (d.action === 'end') {
    r.ended = true
    r.answers = [null,null]
    r.card = null
  } else if (d.action === 'create') draw(r,d)
  else if (!r.ended && r.keys.length === 2 && d.id === r.id) {
    if (d.action === 'draw') draw(r,d)
    if (d.action === 'typing') r.typing[me] = now
    if (d.action === 'answer' && r.answers[me] === null) {
      r.answers[me] = text(d.value,450)
      if (r.answers.every(Boolean)) {
        r.count++
        r.match = r.answers[0].toLowerCase() === r.answers[1].toLowerCase()
        if (r.match) r.matches++
      }
    }
    if (d.action === 'react' && r.answers.every(Boolean) && ['❤️','😂','😳','🔥','👀'].includes(d.value))
      r.reactions[me] = d.value
  }
  const {keys,used,seen,typing,answers,...view} = r
  if (answers.every(Boolean)) view.answers = answers
  return {...view, me, sent:answers.map(Boolean), online:now-seen[1-me]<12000, typing:now-typing[1-me]<4000}
}

// Compare and set in Redis so a concurrent poll or answer cannot overwrite a turn.
const save = `if redis.call('GET',KEYS[1]) == ARGV[1] then
  return redis.call('SET',KEYS[1],ARGV[2],'EX',86400)
end
return 0`

module.exports = async function game(req,res) {
  res.setHeader('Cache-Control','private, no-store')
  try {
    if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json'))
      return res.status(405).json({error:'Se requiere POST JSON.'})
    const d = req.body
    const create = d.action === 'create'
    const code = create ? randomBytes(5).toString('hex').toUpperCase() : d.code
    if (typeof code !== 'string' || !/^[A-F0-9]{10}$/.test(code)) throw new GameError('Revisa el código de invitación.')
    let token = req.cookies?.entre_id
    if (!/^[a-f0-9]{64}$/.test(token)) {
      token = randomBytes(32).toString('hex')
      res.setHeader('Set-Cookie',`entre_id=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`)
    }
    const key = createHash('sha256').update(token).digest('hex')
    const id = `entre:${code}`
    for (let i=0;i<4;i++) {
      const raw = create ? null : await redis(['GET',id])
      if (!create && !raw) throw new GameError('Sala no encontrada o caducada.')
      const room = create ? {code,id:0,level:1,mode:'Progresivo',filter:'Todo',keys:[],names:[],seen:[],used:{},count:0,matches:0,ended:false} : JSON.parse(raw)
      const view = update(room,d,key,Date.now())
      const body = JSON.stringify(room)
      if (raw === body || await redis(create ? ['SET',id,body,'EX',86400,'NX'] : ['EVAL',save,1,id,raw,body]))
        return res.json(view)
    }
    throw new GameError('La sala ha cambiado. Inténtalo otra vez.')
  } catch (error) {
    if (error instanceof GameError) return res.json({error:error.message})
    return res.status(503).json({error:'No se pudo acceder a Redis. Reintenta en unos segundos.'})
  }
}
