import assert from 'node:assert/strict'
const player=()=>{
 let cookie=''
 return async(action,data={})=>{
  const res=await fetch(process.env.TEST_API||'http://127.0.0.1:8091/api.php',{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({action,...data})})
  cookie=res.headers.get('set-cookie')?.split(';')[0]||cookie
  assert.equal(res.status,200)
  return res.json()
 }
}
const a=player(),b=player()
const {code}=await a('create',{name:'Sol'})
const room=await b('join',{name:'Luz',code})
assert.equal(room.names.length,2)
assert.ok((await player()('join',{code,name:'Extra'})).error)
const turn={code,id:room.id}
await a('answer',{...turn,value:'secreto'})
assert.ok(!JSON.stringify(await b('poll',{code})).includes('secreto'))
assert.deepEqual((await b('answer',{...turn,value:'hola'})).answers,['secreto','hola'])
const next=await a('draw',{...turn,level:5,mode:'Libre'})
assert.equal(next.level,5)
assert.equal((await b('draw',turn)).id,next.id)
await Promise.all([a,b].map(p=>p('answer',{code,id:next.id,value:'Sí'})))
assert.deepEqual((await a('poll',{code})).answers,['Sí','Sí'])
assert.equal((await a('end',{code})).count,2)
if(process.env.TEST_API){
 let s=await a('create',{name:'Sol',mode:'Exprés',frequency:3,filter:7})
 const code=s.code
 await b('join',{code,name:'Luz'})
 assert.equal(s.card.kind,7)
 await a('letter',{code,id:s.id,value:'carta oculta',delay:3})
 s=await b('draw',{code,id:s.id})
 assert.equal(s.remaining,3)
 for(let i=1;i<=10;i++){
  const input={code,id:s.id,value:s.card.options[0]||'Sí'}
  await a('answer',input)
  s=await b('answer',input)
  assert.equal(JSON.stringify(s).includes('carta oculta'),i>=3)
  s=await a('draw',{code,id:s.id})
  if(i===3) assert.ok(s.event)
 }
 assert.ok(s.final)
 assert.ok((await b('end',{code})).ended)
 let bluff=await a('create',{name:'Sol',filter:13,frequency:0})
 const turn={code:bluff.code,id:bluff.id}
 await b('join',{...turn,name:'Luz'})
 await a('bluff',{...turn,lines:['Uno','Dos','Tres'],lie:1})
 assert.ok(!JSON.stringify(await b('poll',turn)).includes('Uno'))
 bluff=await b('bluff',{...turn,lines:['A','B','C'],lie:2})
 assert.deepEqual(bluff.lines,['Uno','Dos','Tres'])
 assert.ok(!bluff.bluff)
 await b('answer',{...turn,vote:1})
 assert.equal((await a('poll',turn)).stats.guesses,0)
 assert.equal((await a('answer',{...turn,vote:2})).stats.guesses,2)
 assert.equal((await a('draw',{...turn,filter:10})).remaining,null)
 await a('end',turn)
}
console.log('OK')
