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
console.log('OK')
