const $=s=>document.querySelector(s)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const trip=$('#journey'),land=$('.landscape')
const chapters=[
 ['butwal','Manigram','I grew up in Manigram, a small town between Butwal and Lumbini in western Nepal.'],
 ['flight','Leaving home','With support from EducationUSA’s Opportunity Funds Program, I applied to colleges in the U.S. and found my way to Fisk University.'],
 ['nashville','Nashville','Nashville is home now. I worked on test automation at BMI. In the Mastercard × AUC DSI Data Challenge, my team, UnderCoder, studied how growth varied across Nashville neighborhoods.'],
 ['fisk','Fisk University','At Fisk, I study computer science, volunteer through the Sullivan Scholars program and help organize Nepali cultural events.']
]
const frames=[]
let current=0,fade
function visit(n,instant=false){
 const previous=frames[current],next=frames[n]
 if(!instant&&previous===next)return
 fade?.cancel()
 for(const img of frames)img.hidden=img!==next
 if(!instant&&!reduced.matches){
  previous.hidden=false
  land.append(next)
  const transition=next.animate([{opacity:0},{opacity:1}],{duration:380,easing:'ease-in-out'})
  fade=transition
  transition.onfinish=()=>{if(fade===transition)previous.hidden=true}
 }
 current=n
 const [_,title,copy]=chapters[n]
 $('.caption h2').textContent=title
 $('.caption p').textContent=copy
 $('#progress').textContent=(n+1)+' / 4'
 if(n===0&&document.activeElement===$('#prev'))$('#next').focus()
 $('#prev').hidden=n===0
 $('#next').textContent=n===3?'Finish':'Next →'
}
const names=$('#names')
names.onclick=()=>{
 const show=names.getAttribute('aria-pressed')!=='true'
 names.setAttribute('aria-pressed',show)
 names.setAttribute('aria-label',show?'प्रथम पाठक, show name in English':'Pratham Pathak, show name in Nepali')
}
let finger
land.ontouchstart=e=>{finger=e.touches.length===1?e.touches[0]:null}
land.ontouchend=e=>{
 if(!finger)return
 const dx=e.changedTouches[0].clientX-finger.clientX,dy=e.changedTouches[0].clientY-finger.clientY
 finger=null
 if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.4)visit(Math.max(0,Math.min(3,current-Math.sign(dx))))
}
$('.launch').onclick=()=>{
 if(!frames.length)for(const [asset] of chapters){
  const img=new Image();img.alt='';img.src=asset+'.webp';frames.push(img);land.append(img)
 }
 visit(0,true);trip.showModal()
}
trip.onclose=()=>{fade?.cancel();$('.launch').focus({preventScroll:true})}
$('#prev').onclick=()=>visit(Math.max(0,current-1))
$('#next').onclick=()=>current===3?trip.close():visit(current+1)
trip.onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
 e.preventDefault()
 visit(Math.max(0,Math.min(3,current+(e.key==='ArrowRight'?1:-1))))
 }
}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
const sim=$('#simulation'),board=$('.board'),run=$('#run'),change=$('#change'),reset=$('#reset')
let project,opener,workers,total,done,turn,ranked
const prompts=[
 'Send a second batch to build a backlog. Each consumer stores one event per turn.',
 'Both teams run the same six tests. Each worker handles one test per turn.',
 'Search for “river speed”. Only one passage explains how fast the water moves.'
]
// A dispatch is one half-turn. Each worker receives at most one of the six jobs.
let auto=false,inFlight=false,clock
function stopRun(){clearTimeout(clock);auto=false}
function pool(n){
 const complete=Math.min(6,turn*n)
 const active=inFlight?Math.min(n,6-complete):0
 const doc=(id,finished=false)=>'<i class="testdoc" data-token="'+n+'-'+id+'">'+id+(finished?'<em>✓</em>':'')+'</i>'
 const pile=(first,last,finished)=>Array.from({length:last-first},(_,j)=>doc(first+j+1,finished)).join('')
 const stations=Array.from({length:n},(_,i)=>'<div class="station '+(active>i?'engaged':'')+'"><b>W'+(i+1)+'</b>'+(active>i?doc(complete+i+1):'')+'</div>').join('')
 return '<section class="pool"><h3>'+n+(n===1?' worker':' workers')+'<span>'+(complete===6?'Finished in '+6/n+' turns':complete+' of 6 done')+'</span></h3><div class="track"><div class="pile">'+pile(complete+active,6,false)+'</div><div class="stations">'+stations+'</div><div class="pile">'+pile(0,complete,true)+'</div></div></section>'
}
function step(){
 if(turn===6){turn=0;inFlight=false}
 if(inFlight){turn++;inFlight=false}else inFlight=true
 if(turn===6)stopRun()
 display()
 if(auto)clock=setTimeout(step,inFlight?860:570)
}
function toggle(){
 if(auto){stopRun();display();return}
 auto=true;step()
}
function display(){
 const before=new Map([...board.querySelectorAll('[data-token]')].map(e=>[e.dataset.token,e.getBoundingClientRect()]))
 let html='',text=''
 const line=(title,items)=>'<div class="lane"><b>'+title+'</b><div>'+items+'</div></div>'
 const tokens=(start,end,kind)=>Array.from({length:end-start},(_,i)=>'<i class="'+kind+'" data-token="'+(start+i)+'"></i>').join('')
 if(project===0){
  html=line('Kafka queue · '+(total-done),tokens(done,total,'mail'))+
    '<div class="river">'+Array.from({length:workers},(_,i)=>'<b>Consumer '+(i+1)+'</b>').join('')+'</div>'+
    line('Stored · '+done,tokens(0,done,'mail saved'))
  text=(total-done)+' waiting, '+done+' stored. '+(done===total?'The queue is clear.':workers+' per turn.')
  run.textContent=done===total?'Replay':'Process '+Math.min(workers,total-done)
  change.textContent=workers===1?'Add consumer':'Remove consumer'
  change.disabled=done===total
  batch.disabled=total===12||done===total
 }else if(project===1){
  html='<div class="labels"><span>Queued</span><span>Workers</span><span>Completed</span></div>'+pool(1)+pool(3)
  text=turn===6?'All six tests finished in 6 turns with one worker and 2 turns with three.':
    (inFlight?'Running turn '+(turn+1)+'. ':'Turn '+turn+'. ')+'One worker finished '+turn+' of 6. Three workers finished '+Math.min(6,turn*3)+' of 6.'
  run.textContent=auto?'Pause':turn===6?'Replay':inFlight||turn?'Resume':'Run comparison'
  change.textContent=inFlight?'Finish turn':'Step'
  change.disabled=auto||turn===6
 }else{
  const docs=['River ecosystems','Water flow and velocity','Speed of sound']
  html=(ranked?[1,0,2]:[0,1,2]).map((id,i)=>'<div class="paper '+(id===1?'relevant':'')+'" data-token="'+id+'"><b>'+(i+1)+'</b><i style="--pos:'+['20%','48%','85%'][id]+'"></i><span>'+docs[id]+(id===1?'<strong>Relevant</strong>':'')+'</span></div>').join('')
  text=ranked?'Water flow and velocity is first. Reciprocal rank is 1.':'Water flow and velocity ranks second. Reciprocal rank is ½.'
  run.textContent=ranked?'Original order':'Rerank'
 }
 reset.disabled=project===0?!done&&total===6&&workers===1:!turn&&!inFlight
 $('#result').textContent=text
 board.innerHTML=html
 if(reduced.matches||!sim.open)return
 for(const e of board.querySelectorAll('[data-token]')){
  const a=before.get(e.dataset.token),b=e.getBoundingClientRect()
  if(!a){e.animate([{opacity:0,transform:'translateY(-16px)'},{opacity:1}],{duration:300});continue}
  const x=a.left-b.left,y=a.top-b.top
  if(Math.abs(x)+Math.abs(y)<1)continue
  const key=[{transform:'translate('+x+'px,'+y+'px)'}]
  if(project===0&&y< -60){
   const lane=board.querySelectorAll('.river b')[+e.dataset.token%workers].getBoundingClientRect()
   key.push({transform:'translate('+(lane.left+lane.width/2-b.left-b.width/2)+'px,'+(y*.5)+'px) rotate(-12deg)'})
  }
  key.push({transform:'none'})
  e.animate(key,{duration:project===0?650:440,easing:'ease-in-out'})
 }
}
function fresh(){
 stopRun();inFlight=false
 total=6;workers=1;turn=done=0;ranked=false
 batch.hidden=project!==0;change.hidden=project===2;reset.hidden=project===2
 display()
}
const batch=document.createElement('button')
batch.id='batch';batch.textContent='Send 6 more'
change.after(batch)
batch.onclick=()=>{total=12;display();run.focus()}
change.onclick=()=>{if(project===1)return step();workers=3-workers;display()}
run.onclick=()=>{
 if(project===0){if(done===total)return fresh();done=Math.min(total,done+workers)}
 if(project===1)return toggle()
 if(project===2)ranked=!ranked
 display()
}
reset.onclick=()=>{fresh();run.focus()}
sim.onclose=()=>{stopRun();opener.focus({preventScroll:true})}
document.querySelectorAll('[data-i]').forEach(button=>button.onclick=()=>{
 opener=button
 project=Number(button.dataset.i)
 $('#project').textContent=['StreamForge','AgentEval','EvalForge'][project]
 $('#explain').textContent=prompts[project]
 board.className='board demo'+project
 fresh();sim.showModal()
})
for(const dialog of [trip,sim])dialog.addEventListener('keydown',e=>{
 if(e.key!=='Tab')return
 const buttons=dialog.querySelectorAll('button:not(:disabled):not([hidden])')
 const first=buttons[0],last=buttons[buttons.length-1]
 if(e.shiftKey&&document.activeElement===first||!e.shiftKey&&document.activeElement===last){
 e.preventDefault();(e.shiftKey?last:first).focus()
 }
})
