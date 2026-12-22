const $=s=>document.querySelector(s)
const main=$('main'), modal=$('dialog')
const levels=['','Rompiendo el hielo','Conociéndonos de verdad','Complicidad','Coqueteo','Sin filtros · +18']
const kinds=['Pregunta','Elige una opción','Sí o no','¿Quién de los dos?','Completa la frase','Confiesa o reto','Personalizada']
kinds.push('¿Lo harías conmigo?','Nunca te he dicho','Del 1 al 10','Semáforo','Yo nunca','¿Qué pasaría si…?','Dos verdades y una mentira','5 segundos')
const modes=['Conocernos','Sin parar de reír','Primera cita','Subiendo de tono','Madrugada','Sin filtros','Caos','Exprés','Infinito']
const frequencies=[[5,'Equilibrada · cada 5'],[3,'Intensa · cada 3'],[8,'Tranquila · cada 8'],[-1,'Impredecible · de 2 a 7'],[0,'Sin eventos']]
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
function stars(){
 const c=$('canvas'),ctx=c.getContext('2d')
 c.width=innerWidth;c.height=innerHeight
 for(let i=0;i<c.width*c.height/3200;i++){
  ctx.fillStyle=`rgba(255,211,224,${Math.random()*.55})`
  ctx.beginPath();ctx.arc(Math.random()*c.width,Math.random()*c.height,Math.random()*1.25,0,7);ctx.fill()
 }
}
stars()
window.addEventListener('resize',stars)
function tarot(sun){
 const ink=sun?'#ffdfaf':'#ead9ff'
 const rays=repeat(72,i=>`<path transform="rotate(${i*5} 150 213)" d="M150 139V${i%2?115:95}"/>`)
 const hills=repeat(26,i=>`<path transform="translate(0 ${i*4})" d="M10 320 Q70 ${260+i*2} 153 330 T290 302" opacity=".52"/>`)
 return `<svg viewBox="0 0 300 450" aria-hidden="true" fill="none" stroke="${ink}" stroke-width=".85">
 <defs><radialGradient id="g${sun}" r=".76"><stop stop-color="${sun?'#f88369':'#ab7af3'}"/><stop offset=".56" stop-color="${sun?'#af3453':'#56318a'}"/><stop offset="1" stop-color="${sun?'#501539':'#241544'}"/></radialGradient>
 <clipPath id="clip${sun}"><rect x="10" y="10" width="280" height="430" rx="15"/></clipPath></defs>
 <rect x="1" y="1" width="298" height="448" rx="21" fill="url(#g${sun})"/>
 <g clip-path="url(#clip${sun})">${repeat(150,()=>`<circle cx="${Math.random()*300}" cy="${Math.random()*450}" r="${Math.random()}" fill="${ink}" stroke="none"/>`)}
 ${hills}<g opacity=".65">${rays}<circle cx="150" cy="213" r="103" stroke-dasharray="1 5"/><ellipse cx="150" cy="213" rx="123" ry="170"/></g>
 ${sun?`<circle cx="150" cy="213" r="65" fill="${ink}"/><g stroke="#b64a43" stroke-width="1.6"><path d="M104 208q14 13 27 0M169 208q14 13 27 0M115 214l-3 6m10-6 2 6m52-6-2 6m11-6 3 6M101 198q43-21 45 8l-5 22q8 6 16 0M166 197q16-9 32 1M133 242q17 9 34 0q-17 20-34 0Z"/></g>`:`<path fill="${ink}" d="M165 144a70 70 0 1 0 52 99q-104 17-52-99"/>`}
 ${repeat(4,i=>`<path transform="translate(${i%2?269:31} ${i<2?35:415})" fill="${ink}" d="M0-15Q1 0 10 0Q1 1 0 15Q-1 1-10 0Q-1 0 0-15"/>`)}
 <path d="M150 30l10 14-10 14-10-14Z" fill="${ink}"/>
 <text x="150" y="416" text-anchor="middle" font-family="Georgia" font-size="13" letter-spacing="5" stroke="none" fill="${ink}">${sun?'EL SOL':'LA LUNA'}</text></g>
 <rect x="10" y="10" width="280" height="430" rx="15"/></svg>`
}
let room,signature='',busy=false,timer,lastTyping=0
const invite=new URLSearchParams(location.search).get('sala')
const favorites=JSON.parse(localStorage.getItem('favoritas')||'[]')
function notice(text){
 clearTimeout(timer)
 const out=$('output')
 ;(modal.open?modal:document.body).append(out)
 out.textContent=text
 timer=setTimeout(()=>out.textContent='',3200)
}
function dialog(html){
 document.body.append($('output'))
 modal.innerHTML=html+'<button class="plain" onclick="modal.close()">Cerrar</button>'
 modal.showModal()
}
modal.onclose=()=>document.body.append($('output'))
$('#help').onclick=()=>dialog(`<h2>Cómo jugar</h2><p>Una persona crea la sala y comparte el enlace. La otra entra desde otro navegador o móvil.</p><p>Responded en secreto. Al contestar los dos, se revelan las respuestas. Tomad tiempo para hablar antes de cambiar de carta.</p><p>En progresivo subís cada cinco cartas respondidas. En libre podéis elegir cualquier nivel. Cambiar de carta descarta las respuestas de ambos.</p><p>Solo para mayores de 18. Pasar siempre está bien. Una respuesta no es consentimiento para actuar.</p>`)
$('#saved').onclick=()=>dialog('<h2>Favoritas</h2><p>Guardadas en este navegador</p>'+favorites.map((q,i)=>`<p>${esc(q)} <button class="plain" onclick="favorite(${i})">Quitar</button></p>`).join(''))
function favorite(i){
 if(i!==undefined) favorites.splice(i,1)
 else{
  const q=[room.card.q,...room.card.options,room.card.dare].filter(Boolean).join(' · ')
  if(!favorites.includes(q)) favorites.push(q)
  notice('Guardada en favoritas')
 }
 localStorage.setItem('favoritas',JSON.stringify(favorites))
 if(i!==undefined) $('#saved').click()
}
function home(){
 main.innerHTML=`<section class="hero"><div><small>✦ &nbsp; Un juego para dos</small><h1>Entre<br><em>nosotros</em></h1>
 <p>1.000 cartas para conocerse, reírse y descubrir si hay química.</p>
 <div class="actions"><button class="primary" onclick="setup(false)">Crear sala <i>→</i></button><button onclick="setup(true)">Unirme con código</button></div></div>
 <div class="art">${tarot(false)}${tarot(true)}</div></section>`
}
function setup(join){
 dialog(`<small>Partida privada · +18</small><h2>${join?'Unirme a una sala':'Crear una sala'}</h2>
 <form><input aria-label="Tu nombre" placeholder="Tu nombre" maxlength="24" required autofocus>
 ${join?`<input aria-label="Código" placeholder="Código de sala" value="${esc(invite||'')}" maxlength="10" required>`:selectors()}
 <p>Al entrar confirmas que tienes 18 años o más.</p><button class="primary">${join?'Entrar':'Crear e invitar'}</button></form>`)
 $('form').onsubmit=e=>{
  e.preventDefault()
  const fields=e.target.elements
  send(join?'join':'create',{name:fields[0].value,...(join?{code:fields[1].value.trim().toUpperCase()}:settings())})
 }
}
function selectors(){
 const options=['Todo','Adivina','Rápida',0,1,2,3,4,5,7,8,9,10,11,12,13,14]
 return `<label>Modo y nivel<select id="level" onchange="if(this.value==='Caos')$('#frequency').value=3"><option value="0">Progresivo · 5 cartas por nivel</option>${levels.slice(1).map((l,i)=>`<option value="${i+1}" ${room?.mode==='Libre'&&room.level===i+1?'selected':''}>Libre · ${i+1}. ${l}</option>`).join('')}
 ${modes.map(m=>`<option value="${m}" ${room?.mode===m?'selected':''}>${m}${m==='Exprés'?' · 10 cartas':m==='Sin filtros'?' · +18':''}</option>`).join('')}</select></label>
 <label>Dinámica<select id="filter">${options.map(v=>`<option value="${v}" ${room?.filter===v?'selected':''}>${kinds[v]||({Todo:'Todas las dinámicas',Adivina:'Adivina mi respuesta',Rápida:'Ronda rápida'})[v]}</option>`).join('')}</select></label>
 <label>Sorpresas<select id="frequency">${frequencies.map(([v,label])=>`<option value="${v}" ${room?.frequency===v?'selected':''}>${label}</option>`).join('')}</select></label>`
}
function settings(){
 const choice=$('#level').value,level=Number(choice)||1,filter=$('#filter').value
 return {level,mode:modes.includes(choice)?choice:Number(choice)?'Libre':'Progresivo',frequency:Number($('#frequency').value),filter:isNaN(filter)?filter:Number(filter)}
}
function letters(){
 dialog(`<small>Solo entre vosotros</small><h2>Correo secreto</h2>${inbox(room)}
 <textarea id="letter" maxlength="320" placeholder="Algo que quiero decirte…"></textarea>
 <label>Entregar<select id="delay"><option value="3">Dentro de 3 cartas</option><option value="5">Dentro de 5 cartas</option><option value="level">Al cambiar de nivel</option><option value="end">Al finalizar</option></select></label>
 <p>Al terminar se entregarán todos los mensajes pendientes.</p>
 <button class="primary" onclick="send('letter',{value:$('#letter').value,delay:Number($('#delay').value)||$('#delay').value})">Guardar en secreto</button>`)
}
function inbox(r){
 return (r.inbox||[]).map(l=>`<p><b>De ${esc(r.names[l.from])} · Carta ${l.at+1}</b><br>${esc(l.value)}</p>`).join('')
}
function tools(){
 dialog(`<small>Sin penalizaciones</small><h2>Comodines</h2>
 <button onclick="send('draw',{special:'spin'})">✦ Girar la ruleta</button>
 <button onclick="send('draw',{special:'heat',filter:'Todo'})">Subir un nivel esta ronda</button>
 <button onclick="send('draw',{special:'deep'})">Momento íntimo · Confesión</button>
 ${room.answers?`<button onclick="send('more')">Quiero saber más</button>`:room.card.kind!==13&&room.solo==null?`<button onclick="send('draw',{special:'return'})">Te la devuelvo · Solo tú respondes</button>`:''}
 <button onclick="configure();$('#custom').focus()">Pregunto yo</button><button onclick="letters()">Tengo algo que decirte</button>
 <p>Cambiar de carta descarta las respuestas en curso.</p>`)
}
function chemistry(r){
 const s=r.stats
 if(!s) return ''
 return `<p><b>${s.pairs?Math.round(100*s.hits/s.pairs)+' % de coincidencias':'Sin respuestas comparables aún'}</b><br>${s.hits} iguales · ${s.pairs-s.hits} diferentes<br>${s.guesses} aciertos · ${s.hearts} reacciones · ${s.events} sorpresas</p>`
}
function finish(){
 dialog(`<h2>¿Cerramos la noche?</h2>${chemistry(room)}<button class="primary" onclick="send('last')">Una última pregunta secreta</button><button onclick="send('end')">Terminar ahora para ambos</button>`)
}
function configure(){
 dialog(`<h2>Elegir carta</h2>${selectors()}<textarea id="custom" placeholder="O escribe tu propia pregunta…" maxlength="240"></textarea><button class="primary" onclick="send('draw',{...settings(),custom:$('#custom').value})">Cambiar carta para ambos</button>`)
}
async function send(action,data={}){
 if(busy&&['poll','typing'].includes(action)) return
 if(busy){
  if(room){
   const pending={code:room.code,id:room.id,...data}
   setTimeout(()=>send(action,pending),150)
  }
  return
 }
 busy=true
 try{
  const res=await fetch('api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,code:room?.code,id:room?.id,...data}),signal:AbortSignal.timeout(8000)})
  if(!res.headers.get('content-type')?.includes('application/json')){
   notice(`La API de salas no responde correctamente (HTTP ${res.status}). Revisa el despliegue.`)
   return
  }
  const next=await res.json()
  if(next.error){
   if(action==='resume'){home();if(invite) setup(true)}
   else notice(next.error)
   return
  }
  if(!['poll','typing','react'].includes(action)||room?.id!==next.id||next.ended) modal.close()
  const arrived=room&&next.inbox?.length>room.inbox?.length
  room=next
  history.replaceState(null,'','?sala='+room.code)
  render()
  if(arrived) notice('Tienes correo secreto ✧')
  else if(action==='letter') notice('Mensaje guardado')
  else if(action==='more') notice('Petición enviada')
 }catch(err){notice('No hay conexión. Vuelve a intentarlo.');if(!room) home()}
 finally{busy=false}
}
function panel(content){
 main.innerHTML=`<section class="panel">${content}</section>`
}
function render(){
 const r=room,me=r.me,other=1-me,c=r.card
 const key=[r.id,r.names.length,r.sent[me],!!r.answers,r.ended,r.written,!!r.lines,r.solo].join(':')
 if(signature!==key){
  signature=key
  if(r.ended) return panel(`<small>Fin de la partida</small><h2>${r.names.map(esc).join(' y ')}</h2><p>${r.count} cartas compartidas</p>${chemistry(r)}${inbox(r)}<button onclick="$('#saved').click()">♡ Mis favoritas</button><button class="primary" onclick="location.href='./'">Volver al inicio</button>`)
  if(r.names.length===1) return panel(`<small>Sala privada</small><h2>Invita a tu pareja de juego</h2><h2>${r.code}</h2><input readonly aria-label="Enlace" onclick="this.select()" value="${esc(location.href)}"><button class="primary" onclick="copyLink()">Copiar enlace</button><p>Esperando a la otra persona…</p><button class="plain" onclick="send('end')">Cancelar sala</button>`)
  const guess=c.target===null?'':c.target===me?'Responde por ti':`Adivina qué diría ${esc(r.names[other])}`
  const opts=c.kind===3?r.names:c.options
  let body=''
  if(r.answers){
   body=r.answers.map((a,i)=>`<p><b>${esc(r.names[i])}</b> <span id="reaction${i}"></span><br>${esc(a)}</p>`).join('')
   body+=`<p>${r.match?'✦ ¡Coincidencia!': ['¿Qué te sorprendió más?','¿Hay alguna historia detrás?','¿Qué te gustaría saber ahora?'][r.count%3]}</p>
   ${['❤️','😂','😳','🔥','👀'].map(v=>`<button class="plain" onclick="send('react',{value:'${v}'})">${v}</button>`).join('')}
   <button class="primary" onclick="send('draw')">${r.final?'Ver resumen':r.mode==='Exprés'&&r.count-(r.start||0)>=10?'Última pregunta':r.remaining===0?'Descubrir sorpresa':'Siguiente carta'}</button>`
  }else if(r.sent[me]) body='<p>Respuesta guardada en secreto.</p>'
  else if(c.kind===13) body=r.lines?r.lines.map((v,i)=>`<button onclick="send('answer',{vote:${i}})">${esc(v)}</button>`).join(''):r.written?'<p>Esperando las tres frases de tu pareja…</p>':`<p>Escribe tres frases sobre ti y marca la falsa.</p>${repeat(3,i=>`<input class="statement" maxlength="100" placeholder="Frase ${i+1}">`)}<select id="lie" aria-label="Mentira"><option value="-1">¿Cuál es mentira?</option>${repeat(3,i=>`<option value="${i}">La ${i+1}</option>`)}</select><button class="primary" onclick="send('bluff',{lines:[...document.querySelectorAll('.statement')].map(i=>i.value),lie:Number($('#lie').value)})">Enviar mis frases</button>`
  else if(c.kind===9) body=`<strong id="score">5</strong><input type="range" aria-label="Puntuación" min="1" max="10" value="5" oninput="$('#score').textContent=this.value"><button class="primary" onclick="send('answer',{value:$('#score').textContent})">Confirmar puntuación</button>`
  else if(opts.length) body=opts.map((o,i)=>`<button data-option="${i}">${esc(o)}</button>`).join('')
  else body=`${c.dare?`<p>O acepta el reto: ${esc(c.dare)}</p><button onclick="send('answer',{value:'Me atrevo · '+room.card.dare})">Me atrevo</button>`:''}
   <textarea id="reply" maxlength="450" placeholder="Tu respuesta secreta…" oninput="typing()"></textarea>
   <button class="primary" onclick="send('answer',{value:$('#reply').value})">Enviar respuesta</button>`
  panel(`${r.event||r.final?`<div class="event">${r.event==='Ruleta del destino'?'<span>✳</span>':'✦'} ${r.final?'La última carta':esc(r.event)}</div>`:''}
   <small>${r.level} · ${levels[r.level]}</small><p id="presence"></p>
   ${r.deadline&&!r.sent[me]?'<strong id="timer">5</strong>':''}
   ${r.lines&&!r.sent[me]?'<p>¿Cuál es la mentira de la otra persona?</p>':''}
   <b>${guess||kinds[c.kind]}</b> <button class="plain" aria-label="Guardar favorita" onclick="favorite()">♡</button>
   <h2>${esc(c.q)}</h2>${body}
   ${!r.answers?'<button class="plain" onclick="send(\'draw\')">Prefiero pasar</button>':''}
   ${r.final?'':`${!r.answers?' · <button class="plain" onclick="send(\'draw\',{filter:\'Todo\'})">Otra pregunta</button>':''}
   <div class="extras"><button class="plain" onclick="tools()">✧ Comodines</button><button class="plain" onclick="letters()" id="mail">Correo</button></div>
   <button class="plain" onclick="dialog('<h2>Vuestra conexión</h2>'+chemistry(room)+'<p>Solo cuentan las respuestas comparables. No mide la compatibilidad sentimental.</p>')">${r.stats?.pairs?Math.round(r.stats.hits/r.stats.pairs*100)+' % iguales':'Conexión'}${r.remaining!=null?' · '+(r.remaining?'Sorpresa en '+r.remaining:'Sorpresa lista'):''}</button>
   <button onclick="configure()">${r.mode} · Nivel y dinámica</button>
   <button class="plain" onclick="send('draw',{mode:'Libre',level:1+Math.floor(Math.random()*5),filter:'Todo'})">✦ Sorpresa · 1–5</button> ·
   <button class="plain" onclick="finish()">Finalizar (${r.count})</button>`}`)
  document.querySelectorAll('[data-option]').forEach((btn,i)=>btn.onclick=()=>send('answer',{value:opts[i]}))
 }
 if($('#presence')) $('#presence').textContent=r.names[other]+' · '+(!r.online?'Sin conexión':r.answers?'En línea':r.sent[other]?'Ya respondió':r.typing?'Escribiendo…':'En línea')
 if($('#presence')&&r.more?.includes(other)) $('#presence').textContent=r.names[other]+' quiere saber más. ¿Te apetece contarlo?'
 if($('#mail')) $('#mail').textContent=`✉ Correo (${r.inbox?.length||0})`
 if(r.answers) r.reactions.forEach((v,i)=>$('#reaction'+(1-i)).textContent=v||'')
}
async function copyLink(){
 try{await navigator.clipboard.writeText(location.href);notice('Enlace copiado')}
 catch{$('main input').select();notice('Copia el enlace seleccionado')}
}
function typing(){
 if(Date.now()-lastTyping>1800){lastTyping=Date.now();send('typing')}
}
home()
setInterval(()=>{
 if($('#timer')) $('#timer').textContent=Math.max(0,Math.ceil((room.deadline-Date.now())/1000))||'Sin prisa, puedes seguir'
},250)
if(invite) send('resume',{code:invite})
setInterval(()=>{if(room&&!room.ended) send('poll')},1600)
