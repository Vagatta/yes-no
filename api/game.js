const { randomBytes, randomInt, createHash } = require('node:crypto')
const cards = require('../cards.json')
const extra = require('../lib/extra')
extra.forEach((group,i)=>cards[i+1].push(...group))
const themes={'Conocernos':[1,2,3],'Sin parar de reír':[1],'Primera cita':[1,3,4],'Madrugada':[2,3],'Sin filtros':[5],'Caos':[1,2,3,4,5],'Infinito':[1,2,3,4,5]}
const choose=list=>list[randomInt(list.length)]
const interval=f=>f===-1?randomInt(2,8):f
const finalQuestions=['¿Qué te ha gustado descubrir de mí?','¿Ha cambiado tu percepción de mí?','¿Qué plan te apetecería hacer conmigo?','¿Repetirías esta partida?','¿Qué te gustaría que pasara entre nosotros?']

class GameError extends Error {}
function text(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new GameError('Revisa el texto.')
  return value.trim()
}

function draw(r, d) {
  if (['Libre','Progresivo','Subiendo de tono','Exprés',...Object.keys(themes)].includes(d.mode)) {
    if(d.mode!==r.mode) r.start=r.count
    r.mode = d.mode
  }
  if([0,3,5,8,-1].includes(d.frequency)&&r.frequency!==d.frequency){
    r.frequency=d.frequency
    r.due=r.count+interval(r.frequency)
  }
  const n=r.count-(r.start||0)
  if (Number.isInteger(d.level) && cards[d.level]) r.level = d.level
  if (r.mode === 'Progresivo') r.level = Math.min(5, 1 + Math.floor(r.count / 5))
  if (r.mode==='Subiendo de tono') r.level=Math.min(5,3+Math.floor(n/3))
  if (r.mode==='Exprés') r.level=Math.min(5,1+Math.floor(n/2))
  if (themes[r.mode]) r.level=choose(themes[r.mode])
  if (['Todo','Rápida','Adivina',0,1,2,3,4,5,7,8,9,10,11,12,13,14].includes(d.filter)) r.filter = d.filter
  let filter=r.filter
  r.event=null
  r.bluff=[null,null]
  r.deadline=null
  r.more=[]
  r.solo=null
  r.id++
  r.answers = [null,null]
  r.reactions = [null,null]
  r.typing = [0,0]
  r.match = false
  if(d.action==='last'||(r.mode==='Exprés'&&n>=10)){
    r.final=true
    r.card={q:choose(finalQuestions),kind:0,options:[],target:null}
    return
  }
  if (d.custom) {
    r.card = { kind:6, q:text(d.custom,240), options:[], target:null }
    return
  }
  if(d.mode||d.special) r.burst=0
  if(d.special==='heat') r.level=Math.min(5,r.level+1)
  if(d.special==='deep'){r.level=3;filter=8}
  if(d.special==='spin'){
    filter=choose([5,7,8,9,10,11,12,13,14,'Adivina'])
    r.event='Ruleta del destino'
  }else if(r.burst){
    r.event='Relámpago · '+(4-r.burst)+'/3'
    r.burst--
    filter='Rápida'
  }else if(!d.mode&&!d.special&&r.frequency&&r.count>=r.due){
    const events=[['Relámpago · 1/3','Rápida'],['Confesión secreta',8],['¿Me conoces?','Adivina'],['Momento de química',9],['Carta sorpresa',12],['Sin guion',0],['Sube la temperatura',7]]
    const event=choose(events.filter(([label])=>label!==r.previous))
    r.event=r.previous=event[0]
    filter=event[1]
    if(filter==='Rápida') r.burst=2
    if(filter===7) r.level=Math.min(5,r.level+1)
    r.due=r.count+interval(r.frequency)
  }
  if(r.event==='Sin guion'){
    r.card={kind:0,q:'¿Qué pregunta te gustaría hacerme ahora? Al revelar, responded en voz alta o por chat.',options:[],target:null}
    return
  }
  if(filter===13){
    r.card={kind:13,q:'Dos verdades y una mentira',options:[],target:null}
    return
  }
  if(filter===14){
    r.card={kind:14,q:choose(['Una palabra para describirme','Una ciudad para escaparnos','Un sabor que te recuerda a casa','Una canción que me dedicarías','Una excusa para volver a vernos','El primer emoji que te inspiro','Un plan perfecto para mañana']),options:[],target:null}
    r.deadline=r.names.length===2?Date.now()+5000:null
    return
  }
  const pool = cards[r.level].map((card,i)=>({...card,key:`${r.level}-${i}`})).filter(({kind})=>{
    if (filter === 'Rápida') return [1,2,3].includes(kind)
    if (filter === 'Adivina') return kind < 3
    if(filter==='Todo'&&r.mode==='Sin parar de reír') return [3,5,11,12].includes(kind)
    if(filter==='Todo'&&r.mode==='Madrugada') return [0,4,8,12].includes(kind)
    return filter === 'Todo' || kind === filter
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
  const guess = filter === 'Adivina' || (filter === 'Todo' && r.id%4 === 0 && r.card.kind < 3)
  r.card.target = guess ? r.count%2 : null
}

function update(r,d,key,now) {
  r.frequency??=5
  r.due??=r.count+5
  r.letters??=[]
  r.stats??={pairs:0,hits:0,guesses:0,hearts:0,events:0}
  let me = r.keys.indexOf(key)
  if (me < 0) {
    if (!['join','create'].includes(d.action) || r.keys.length >= 2 || r.ended)
      throw new GameError('Sala privada, llena o cerrada.')
    const name = text(d.name,24)
    if (r.names.includes(name)) throw new GameError('Elige otro nombre.')
    me = r.keys.length
    r.keys.push(key)
    r.names.push(name)
    if(me===1&&r.card.kind===14) r.deadline=now+5000
  }
  if (!r.seen[me] || now-r.seen[me] >= 5000) r.seen[me] = now
  if (d.action === 'end') {
    r.ended = true
    r.answers = [null,null]
    r.card = null
  } else if (d.action === 'create') draw(r,d)
  else if (!r.ended && r.keys.length === 2 && d.id === r.id) {
    if(d.action==='letter'){
      if(![3,5,'level','end'].includes(d.delay)||r.letters.length>=30) throw new GameError('No se pueden guardar más mensajes.')
      r.letters.push({from:me,at:r.count,level:r.level,delay:d.delay,value:text(d.value,320)})
    }
    if (['draw','last'].includes(d.action)){
      if(r.final){r.ended=true;r.answers=[null,null];r.card=null}
      else if(d.special==='return'&&r.card.kind!==13&&!r.answers.every(Boolean)){
        r.solo=1-me
        r.answers[me]='Te la devuelvo'
        r.answers[1-me]=null
      }else draw(r,d)
    }
    if(d.action==='more'&&r.answers.every(Boolean)&&!r.more?.includes(me)) (r.more??=[]).push(me)
    if(d.action==='bluff'&&r.card.kind===13&&!r.bluff[me]){
      if(!Array.isArray(d.lines)||d.lines.length!==3||![0,1,2].includes(d.lie)) throw new GameError('Marca la mentira.')
      r.bluff[me]={lines:d.lines.map(v=>text(v,100)),lie:d.lie}
    }
    if (d.action === 'typing') r.typing[me] = now
    if (d.action === 'answer' && r.answers[me] === null) {
      if(r.card.kind===13){
        if(!r.bluff.every(Boolean)||![0,1,2].includes(d.vote)) throw new GameError('Elige una frase.')
        const {lines,lie}=r.bluff[1-me]
        r.answers[me]=`${lie===d.vote?'¡Acierto!':'No era esa.'} La mentira era: ${lines[lie]}`
        r.bluff[me].correct=lie===d.vote
      }else r.answers[me] = text(d.value,450)
      if (r.answers.every(Boolean)) {
        if(r.card.kind===13) r.stats.guesses+=r.bluff.filter(p=>p.correct).length
        if(!r.final) r.count++
        if(r.event) r.stats.events++
        r.match = r.answers[0].toLowerCase() === r.answers[1].toLowerCase()
        if(r.solo==null&&[1,2,3,7,9,10,11].includes(r.card.kind)&&r.card.target===null){
          r.stats.pairs++
          if(r.match) r.stats.hits++
        }
        if(r.card.target!==null&&r.match) r.stats.guesses++
        if (r.match) r.matches++
      }
    }
    if (d.action === 'react' && r.answers.every(Boolean) && ['❤️','😂','😳','🔥','👀'].includes(d.value))
      {if(!r.reactions[me]) r.stats.hearts++;r.reactions[me] = d.value}
  }
  const {keys,used,seen,typing,answers,letters,bluff,...view} = r
  for(const l of letters) if(r.ended||(l.delay==='level'?r.level!==l.level:typeof l.delay==='number'&&r.count>=l.at+l.delay)) l.open=true
  view.inbox=letters.filter(l=>l.open&&l.from!==me)
  view.remaining=r.frequency?Math.max(0,r.due-r.count):null
  if(r.card?.kind===13){
    view.written=!!bluff[me]
    if(bluff.every(Boolean)) view.lines=bluff[1-me].lines
  }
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
    if (!(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) ||
        !(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN))
      throw new GameError('Falta conectar Upstash Redis en Vercel.')
    const { redis } = require('../lib/client.js')
    for (let i=0;i<4;i++) {
      const raw = create ? null : await redis.get(id)
      if (!create && !raw) throw new GameError('Sala no encontrada o caducada.')
      const room = create ? {code,id:0,level:1,mode:'Progresivo',filter:'Todo',keys:[],names:[],seen:[],used:{},count:0,matches:0,ended:false} : JSON.parse(raw)
      const view = update(room,d,key,Date.now())
      const body = JSON.stringify(room)
      if (raw === body || await (create ? redis.set(id,body,{ex:86400,nx:true}) : redis.eval(save,[id],[raw,body])))
        return res.json(view)
    }
    throw new GameError('La sala ha cambiado. Inténtalo otra vez.')
  } catch (error) {
    if (error instanceof GameError) return res.json({error:error.message})
    console.error('Room storage:',error.name,error.code)
    return res.status(503).json({error:'No se pudo acceder a Redis. Reintenta en unos segundos.'})
  }
}
