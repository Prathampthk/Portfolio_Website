const $=s=>document.querySelector(s)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const trip=$('#journey'),stage=$('#journey .stage'),land=$('#journey .landscape'),scenery=$('#scenery'),art=$('#world'),plane=$('#plane'),wingFar=$('#wing-far'),wingNear=$('#wing-near'),fold=$('#fold'),captionCopy=$('#journey .caption-copy'),bulbsPanel=$('#bulbs-panel'),bulbsReadout=$('#bulbs-readout'),bulbButtons=[...document.querySelectorAll('#bulbs-panel .bulb')],prevBtn=$('#prev'),nextBtn=$('#next')
const STOPS=[
 {progress:'1 / 4',title:'Manigram',copy:'I grew up between Butwal and Lumbini. If a slipper broke on the way home, we\'d look for a thorn to hold it together.',pan:0,px:.34,py:.28,pitch:-10,roll:4,scale:1},
 {progress:'2 / 4',title:'Leaving home',copy:'I still remember watching David Malan explain binary with light bulbs in CS50. That’s when I started imagining myself studying computer science in the U.S.',pan:.34,px:.47,py:.18,pitch:-4,roll:-3,scale:.97},
 {progress:'3 / 4',title:'Nashville',copy:'Nashville became my second home. I worked at BMI here and studied how the city was changing. As Nashville grew, who was growing with it?',pan:.67,px:.506,py:.213,pitch:2,roll:5,scale:1.01},
 {progress:'4 / 4',title:'Fisk University',copy:'At Fisk, I’m learning to ask why a problem exists before trying to solve it. Through food, music and festivals, I get to share a little of Nepal with my friends.',pan:1,px:.78,py:.435,pitch:0,roll:0,scale:.94}
]
const CHANNELS=['pan','px','py','pitch','roll','scale']
let current=0,raf=0,fadeTimer=0,artLoaded=false,lastTick=0
let bits=[0,1,1],bulbsOpen=false
let state={pan:STOPS[0].pan,px:STOPS[0].px,py:STOPS[0].py,pitch:STOPS[0].pitch,roll:STOPS[0].roll,scale:STOPS[0].scale}
function evalSpline(keys,t){
 if(t<=keys[0].t)return keys[0].v
 const last=keys[keys.length-1]
 if(t>=last.t)return last.v
 let idx=0
 while(idx<keys.length-2&&t>keys[idx+1].t)idx++
 const k0=keys[idx],k1=keys[idx+1],h=k1.t-k0.t,u=(t-k0.t)/h,u2=u*u,u3=u2*u
 return (2*u3-3*u2+1)*k0.v+(u3-2*u2+u)*h*k0.m+(-2*u3+3*u2)*k1.v+(u3-u2)*h*k1.m
}
// Draw both faces around a level crease. A bank foreshortens one wing
// and exposes more of the folded paper beneath the other.
function projectWings(degrees){
 const bank=Math.sin(degrees*Math.PI/180)
 const spine=18+4*bank
 const nose='M34 17',hinge='L10 '+spine
 wingFar.setAttribute('d',nose+' L'+(2+5*bank)+' '+(7+13*bank)+hinge+'Z')
 wingNear.setAttribute('d',nose+hinge+' L'+(5-4*bank)+' '+(29+10*bank)+'Z')
 fold.setAttribute('d',nose+hinge+' L11 '+(spine+4-3*bank)+'Z')
 wingNear.setAttribute('fill','hsl(43 50% '+(93+8*bank)+'%)')
}

// Each channel has its own clock in milliseconds. Use monotone Hermite
// tangents so the glider passes through intermediate points without stops.
function curve(points){
 return points.map(([t,v],i)=>{
  const prev=points[i-1],next=points[i+1]
  const a=prev?(v-prev[1])/(t-prev[0]):0
  const b=next?(next[1]-v)/(next[0]-t):0
  return {t,v,m:a*b>0?2*a*b/(a+b):0}
 })
}
const arrivals=[0,1600,3700,5500]
const legs=[
 {px:[[390,.46],[680,.498],[1170,.474]],
  py:[[415,.136],[960,.216],[1370,.182]],
  pitch:[[180,-17],[470,2],[735,9],[1130,-7]],
  roll:[[115,-17],[335,7],[625,19],[880,-13],[1310,3]],
  scale:[[320,1.055],[1050,.953]],camera:870},
 {px:[[490,.539],[915,.592],[1670,.547]],
  py:[[400,.197],[1100,.317],[1790,.212]],
  pitch:[[490,13],[1000,2],[1350,-12],[1900,1]],
  roll:[[340,14],[750,22],[1020,-7],[1290,-21],[1770,5]],
  scale:[[830,1.06],[1670,.978]],camera:1200},
 {px:[[540,.652],[1180,.749],[1520,.775]],
  py:[[775,.359],[1070,.331],[1550,.425]],
  pitch:[[315,13],[830,-6],[1280,10],[1660,-3]],
  roll:[[245,17],[695,-14],[990,10],[1520,-4]],
  scale:[[380,1.03],[1320,.958]],camera:980}
].map((leg,i)=>{
 const start=STOPS[i],end=STOPS[i+1],duration=arrivals[i+1]-arrivals[i]
 leg.pan=[[150,start.pan],[leg.camera,start.pan+.58*(end.pan-start.pan)]]
 return Object.fromEntries(CHANNELS.map(k=>[k,
  curve([[0,start[k]],...leg[k],[duration,end[k]]])]))
})
let elapsed=0,speed=0
function sampleFlight(){
 const i=elapsed<arrivals[1]?0:elapsed<arrivals[2]?1:2
 for(const k of Object.keys(legs[i]))state[k]=evalSpline(legs[i][k],elapsed-arrivals[i])
 render(state)
}
function render(s){
 const vw=land.clientWidth,vh=land.clientHeight,imgW=scenery.offsetWidth||vh*4
 const maxShift=Math.max(0,imgW-vw)
 scenery.style.transform=`translate3d(${(-(maxShift*s.pan)).toFixed(2)}px,0,0)`
 const landingOffset=Math.max(.55*vw,.883*imgW-maxShift)-.78*vw
 const x=vw*s.px+landingOffset*Math.max(0,(s.pan-.67)/.33)-plane.clientWidth/2,y=vh*s.py-plane.clientHeight/2
 projectWings(s.roll)
 plane.style.transform=`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${s.pitch.toFixed(2)}deg) scale(${s.scale.toFixed(3)})`
}
function renderBulbs(){
 const weights=[4,2,1]
 let dec=0
 bulbButtons.forEach((b,idx)=>{
  const on=bits[idx]===1
  dec+=on?weights[idx]:0
  b.setAttribute('aria-pressed',on)
  b.setAttribute('aria-label',`Bulb worth ${weights[idx]}`)
  b.querySelector('.bit-digit').textContent=bits[idx]
 })
 bulbsReadout.textContent=`${bits.join('')} = ${dec}`
}
function setBulbsOpen(open){
 bulbsOpen=open&&current===1
 bulbsPanel.hidden=!bulbsOpen
 const btn=$('#bulbs-toggle')
 if(btn)btn.setAttribute('aria-expanded',bulbsOpen)
}
bulbButtons.forEach(b=>b.onclick=()=>{
 const idx=Number(b.dataset.bit)
 bits[idx]=bits[idx]?0:1
 renderBulbs()
})
function stopAnim(){cancelAnimationFrame(raf);raf=0;speed=0}
function updateText(i){
 const stop=STOPS[i],copyEl=$('#copy')
 $('#progress').textContent=stop.progress
 $('#journey .caption h2').textContent=stop.title
 if(i===1){
  copyEl.innerHTML='I still remember watching David Malan explain binary with <button type="button" id="bulbs-toggle" class="inline-trigger" aria-expanded="false" aria-controls="bulbs-panel">light bulbs</button> in CS50. That’s when I started imagining myself studying computer science in the U.S.'
  $('#bulbs-toggle').onclick=()=>setBulbsOpen(!bulbsOpen)
 }else{
  copyEl.textContent=stop.copy
 }
 setBulbsOpen(i===1&&bulbsOpen)
 if(i===0&&document.activeElement===prevBtn)nextBtn.focus()
 prevBtn.hidden=i===0
 nextBtn.textContent=i===STOPS.length-1?'Finish':'Next →'
}
// Back retraces the same route. Brake before reversing mid-flight.
function tick(now){
 const dt=Math.min(60,Math.max(0,now-lastTick))
 lastTick=now
 const target=arrivals[current],dir=Math.sign(target-elapsed)
 const old=speed
 speed+=Math.max(-dt/70,Math.min(dt/70,dir-speed))
 elapsed=Math.max(0,Math.min(arrivals.at(-1),elapsed+(old+speed)*dt/2))
 if((target-elapsed)*dir<=0)elapsed=target
 sampleFlight()
 if(elapsed!==target&&trip.open)raf=requestAnimationFrame(tick)
 else stopAnim()
}
function visit(target){
 const nextIdx=Math.max(0,Math.min(STOPS.length-1,target))
 if(nextIdx===current)return
 if(bulbsPanel.contains(document.activeElement)||document.activeElement.id==='bulbs-toggle')nextBtn.focus()
 current=nextIdx
 clearTimeout(fadeTimer)
 if(current!==1)setBulbsOpen(false)
 if(reduced.matches){
  stopAnim()
  captionCopy.classList.remove('fading')
  elapsed=arrivals[current]
  const to=STOPS[current]
  state={pan:to.pan,px:to.px,py:to.py,pitch:to.pitch,roll:to.roll,scale:to.scale}
  updateText(current);render(state);return
 }
 captionCopy.classList.add('fading')
 fadeTimer=setTimeout(()=>{
  updateText(current)
  captionCopy.classList.remove('fading')
 },140)
 if(!raf){
  speed=Math.sign(arrivals[current]-elapsed)
  lastTick=performance.now()
  raf=requestAnimationFrame(tick)
 }
}
function loadArt(){
 if(artLoaded)return
 artLoaded=true
 art.src='journey-panorama.webp'
 art.decode().then(()=>{
  scenery.classList.add('ready')
  if(trip.open&&!raf)render(state)
 }).catch(()=>{
  art.hidden=true
 })
}
const names=$('#names')
names.onclick=()=>{
 const show=names.getAttribute('aria-pressed')!=='true'
 names.setAttribute('aria-pressed',show)
 names.setAttribute('aria-label',show?'प्रथम पाठक, show name in English':'Pratham Pathak, show name in Nepali')
 names.dataset.hint=show?'English':'प्रथम'
}
new ResizeObserver(()=>{if(trip.open&&!raf)render(state)}).observe(stage)
reduced.addEventListener('change',()=>{
 if(!trip.open)return
 if(reduced.matches){
  clearTimeout(fadeTimer);stopAnim()
  captionCopy.classList.remove('fading')
  elapsed=arrivals[current]
  const to=STOPS[current]
  state={pan:to.pan,px:to.px,py:to.py,pitch:to.pitch,roll:to.roll,scale:to.scale}
  updateText(current)
 }
 render(state)
})
let finger
stage.ontouchstart=e=>{finger=e.touches.length===1?e.touches[0]:null}
stage.ontouchend=e=>{
 if(!finger)return
 const dx=e.changedTouches[0].clientX-finger.clientX,dy=e.changedTouches[0].clientY-finger.clientY
 finger=null
 if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.4)visit(current-Math.sign(dx))
}
$('.launch').onclick=()=>{
 clearTimeout(fadeTimer);stopAnim()
 current=0;elapsed=0;bits=[0,1,1];bulbsOpen=false;renderBulbs()
 const s0=STOPS[0]
 state={pan:s0.pan,px:s0.px,py:s0.py,pitch:s0.pitch,roll:s0.roll,scale:s0.scale}
 captionCopy.classList.remove('fading')
 updateText(0)
 trip.scrollTop=0
 trip.showModal()
 $('#journey .close').focus({preventScroll:true})
 render(state)
 loadArt()
}
trip.onclose=()=>{clearTimeout(fadeTimer);stopAnim();bits=[0,1,1];bulbsOpen=false;renderBulbs();setBulbsOpen(false);captionCopy.classList.remove('fading');$('.launch').focus({preventScroll:true})}
prevBtn.onclick=()=>visit(current-1)
nextBtn.onclick=()=>{
 if(current<STOPS.length-1)visit(current+1)
 else if(nextBtn.textContent==='Finish')trip.close()
}
trip.onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
 e.preventDefault()
 visit(current+(e.key==='ArrowRight'?1:-1))
 }
}
const sunSvg='<svg class="celestial" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.8M8 12.7v1.8M1.5 8h1.8M12.7 8h1.8M3.4 3.4l1.3 1.3M11.3 11.3l1.3 1.3M12.6 3.4l-1.3 1.3M4.7 11.3l-1.3 1.3"/></svg>'
const moonSvg='<svg class="celestial" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 9.7A5.3 5.3 0 0 1 6.3 3a5.3 5.3 0 1 0 6.7 6.7Z"/></svg>'
const ktmFmt=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kathmandu',hour:'numeric',minute:'2-digit',hour12:true})
const chiFmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',hour:'numeric',minute:'2-digit',hour12:true})
const ktmHr=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kathmandu',hour:'numeric',hour12:false})
const chiHr=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',hour:'numeric',hour12:false})
const clocksEl=$('#clocks')
let clockTimer=0
function cityTime(label,fmt,hrFmt,now){
 const h=Number(hrFmt.format(now))%24
 return `<span class="clock">${h>=6&&h<=17?sunSvg:moonSvg}${label} ${fmt.format(now)}</span>`
}
function updateClocks(){
 if(!clocksEl)return
 const now=new Date()
 clocksEl.innerHTML=`${cityTime('Manigram',ktmFmt,ktmHr,now)}<span aria-hidden="true">·</span>${cityTime('Nashville',chiFmt,chiHr,now)}`
}
function scheduleClocks(){
 clearTimeout(clockTimer)
 if(document.hidden)return
 updateClocks()
 clockTimer=setTimeout(scheduleClocks,60000-(Date.now()%60000)+50)
}
document.addEventListener('visibilitychange',scheduleClocks)
scheduleClocks()
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
const sim=$('#simulation'),board=$('.board'),run=$('#run'),change=$('#change'),reset=$('#reset')
let project,opener,workers,total,done,turn,ranked
const prompts=[
 'One clerk sorts one letter per turn. Try adding a second clerk.',
 'Each teacher marks one paper per turn. How much sooner can three teachers finish the same six papers?',
 'Which paper answers your question, even if the title uses different words?'
]
const lesson=$('#lesson'),library=$('#library'),question=$('#question')
let grading=false,checked=false
const searches=[
 {titles:['Choosing paint colors','Identifying trees by their leaves','Chlorophyll in autumn'],best:2,why:'As chlorophyll breaks down, yellow and orange pigments become visible.'},
 {titles:['Repairing a phone screen','Background apps and battery use','A history of mobile phones'],best:1,why:'Apps can use power even when the screen is off.'},
 {titles:['Building a garden birdhouse','Identifying songbirds','Magnetic navigation in animals'],best:2,why:'Some birds use Earth’s magnetic field to navigate.'}
]
question.onchange=()=>{ranked=false;display()}
lesson.onclick=()=>{
 stopRun()
 grading=!grading
 checked=false
 display()
}
function searchView(){
 const {titles,best,why}=searches[question.selectedIndex]
 const ids=[0,1,2]
 if(ranked)ids.unshift(...ids.splice(best,1))
 const html=ids.map((id,i)=>{
  const match=ranked&&id===best
  return '<div class="paper'+(match?' relevant':'')+'" data-token="'+id+'"><b>'+(i+1)+'</b><i style="--pos:'+['20%','48%','85%'][id]+'"></i><span>'+titles[id]+(match?'<strong>Best match</strong>':'')+'</span></div>'
 }).join('')
 run.textContent=ranked?'Show original order':'Find a better match'
 const text=ranked?why+' Moving the paper from #'+(best+1)+' to #1 is called reranking.':'The librarian starts with matching words.'
 return {html,text}
}
// A dispatch is one half-turn. Each worker receives at most one of the six jobs.
let auto=false,inFlight=false,clock
function stopRun(){clearTimeout(clock);auto=false}
function pool(n){
 const complete=Math.min(6,turn*n)
 const active=inFlight?Math.min(n,6-complete):0
 const doc=(id,finished=false)=>'<i class="testdoc" data-token="'+n+'-'+id+'">'+id+(finished?'<em>✓</em>':'')+'</i>'
 const pile=(first,last,finished)=>Array.from({length:last-first},(_,j)=>doc(first+j+1,finished)).join('')
 const stations=Array.from({length:n},(_,i)=>'<div class="station '+(active>i?'engaged':'')+'"><b>T'+(i+1)+'</b>'+(active>i?doc(complete+i+1):'')+'</div>').join('')
 return '<section class="pool"><h3>'+n+(n===1?' teacher':' teachers')+'<span>'+(complete===6?'Finished in '+6/n+' turns':complete+' of 6 done')+'</span></h3><div class="track"><div class="pile">'+pile(complete+active,6,false)+'</div><div class="stations">'+stations+'</div><div class="pile">'+pile(0,complete,true)+'</div></div></section>'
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
// A separate, turn-based sample. IDs [0, done) are stored, [done, total) wait.
const mode=$('#traffic'),outage=$('#outage'),intake=$('#intake'),reserve=$('#reserve'),crash=$('#crash')
let traffic=null
const incoming=()=>traffic.paused?0:2
const capacity=()=>2-Number(traffic.stopped)+Number(traffic.extra)
const drained=()=>traffic.paused&&total===done
function advance(){
 if(!traffic||drained())return
 total+=incoming()
 done+=Math.min(total-done,capacity())
 turn++
 if(drained()){
  stopRun()
  if(document.activeElement===change)run.focus()
 }
 display()
 if(auto)clock=setTimeout(advance,1250)
}
function trafficView(line,tokens){
 const waiting=total-done,rate=incoming(),limit=capacity()
 const stations=['<b>Clerk 1</b>',traffic.stopped?'<b class="stopped">2 · Stopped</b>':'<b>Clerk 2</b>']
 if(traffic.extra)stations.push('<b>Clerk 3</b>')
 // Bound the drawing, never the counts. Keep IDs stable across both lanes.
 const count=n=>n+(n>12?' (12 shown)':'')
 const html=line('Waiting · '+count(waiting),tokens(done,Math.min(done+12,total),'mail'))+
  '<div class="river">'+stations.join('')+'</div>'+
  line('Sorted · '+count(done),tokens(Math.max(0,done-12),done,'mail saved'))
 $('#explain').textContent=total+' letters received. Each turn, '+rate+' arrive and clerks can sort '+limit+'.'
 board.setAttribute('role','img')
 board.setAttribute('aria-label',waiting+' waiting, '+done+' sorted. '+(traffic.stopped?'Clerk 2 stopped.':'All clerks working.'))
 run.textContent=auto?'Pause':drained()?'Replay':turn?'Resume':'Run'
 change.textContent='Step'
 change.disabled=auto||drained()
 outage.textContent=traffic.stopped?'Restart consumer':'Stop a consumer'
 intake.textContent=traffic.paused?'Resume arrivals':'Pause arrivals'
 reserve.textContent=traffic.extra?'Remove clerk':'Add clerk'
 let message
 if(drained())message='Every letter is sorted. The queue is empty.'
 else if(rate>limit)message='The queue grows by one envelope per turn.'
 else if(!waiting)message='The clerks can keep up with new mail.'
 else if(!rate)message='With no new mail, the clerks can catch up.'
 else if(rate===limit)message=traffic.stopped?'Restart the stopped clerk to shrink the pile.':'The pile stays the same size. Pause arrivals or add a clerk.'
 else message='The extra clerk shrinks the pile by one letter per turn.'
 return {html,message}
}
mode.onclick=()=>{
 fresh(!traffic)
 run.focus()
}
for(const [button,key] of [[outage,'stopped'],[intake,'paused'],[reserve,'extra']]){
 button.onclick=()=>{
  traffic[key]=!traffic[key]
  display()
 }
}
crash.onclick=()=>{
 const retry=$('#retry')
 retry.hidden=!retry.hidden
 crash.setAttribute('aria-expanded',String(!retry.hidden))
 if(!retry.hidden)retry.scrollIntoView({block:'nearest'})
}
function display(){
 const before=new Map([...board.querySelectorAll('[data-token]')].map(e=>[e.dataset.token,e.getBoundingClientRect()]))
 let html='',text=''
 if(project===1){
  board.setAttribute('aria-hidden',String(!grading))
  lesson.textContent=grading?'Compare marking speeds →':'Check an AI update →'
  $('#explain').textContent=grading?'What is the capital of Australia?':prompts[1]
  change.hidden=reset.hidden=grading
  board.classList.toggle('grading',grading)
 }
 const line=(title,items)=>'<div class="lane"><b>'+title+'</b><div>'+items+'</div></div>'
 const tokens=(start,end,kind)=>Array.from({length:end-start},(_,i)=>'<i class="'+kind+'" data-token="'+(start+i)+'"></i>').join('')
 if(project===0){
  if(traffic){
   const view=trafficView(line,tokens)
   html=view.html
   text=view.message
  }else{
   html=line('Waiting · '+(total-done),tokens(done,total,'mail'))+
     '<div class="river">'+Array.from({length:workers},(_,i)=>'<b>Clerk '+(i+1)+'</b>').join('')+'</div>'+
     line('Sorted · '+done,tokens(0,done,'mail saved'))
   text=(total-done)+' waiting, '+done+' sorted. '+(done===total?'All the letters are sorted.':workers+' per turn.')
   run.textContent=done===total?'Replay':'Sort '+Math.min(workers,total-done)
   change.textContent=workers===1?'Add clerk':'Remove clerk'
   change.disabled=done===total
   batch.disabled=total===12||done===total
  }
 }else if(grading){
  html=['Canberra','Sydney'].map((answer,i)=>
   '<div class="answer"><span>'+(i?'After update':'Before update')+'</span><b>'+answer+'</b>'+
   (checked?'<strong>'+(i?'Incorrect':'Correct')+'</strong>':'')+'</div>').join('')
  text=checked?'Canberra is correct. Losing a previously correct answer is a regression. AgentEval compares runs to flag drops like this.':'Would you keep the update? Check both answers against the same question.'
  run.textContent=checked?'Try again':'Check answers'
 }else if(project===1){
  html='<div class="labels"><span>Waiting</span><span>Teachers</span><span>Marked</span></div>'+pool(1)+pool(3)
  text=turn===6?'One teacher took 6 turns. Three took 2. AgentEval splits checks across software workers the same way.':
    (inFlight?'Running turn '+(turn+1)+'. ':'Turn '+turn+'. ')+'One teacher marked '+turn+' of 6. Three teachers marked '+Math.min(6,turn*3)+' of 6.'
  run.textContent=auto?'Pause':turn===6?'Replay':inFlight||turn?'Resume':'Run comparison'
  change.textContent=inFlight?'Finish turn':'Step'
  change.disabled=auto||turn===6
 }else{
  const view=searchView()
  html=view.html
  text=view.text
 }
 reset.disabled=project===0?!traffic&&!done&&total===6&&workers===1:!turn&&!inFlight
 if($('#result').textContent!==text)$('#result').textContent=text
 board.innerHTML=html
 if(reduced.matches||!sim.open)return
 for(const e of board.querySelectorAll('[data-token]')){
  const a=before.get(e.dataset.token),b=e.getBoundingClientRect()
  if(!a){e.animate([{opacity:0,transform:'translateY(-16px)'},{opacity:1}],{duration:300});continue}
  const x=a.left-b.left,y=a.top-b.top
  if(Math.abs(x)+Math.abs(y)<1)continue
  const key=[{transform:'translate('+x+'px,'+y+'px)'}]
  if(project===0&&y< -60){
   const active=board.querySelectorAll('.river b:not(.stopped)')
   const lane=active[+e.dataset.token%active.length].getBoundingClientRect()
   key.push({transform:'translate('+(lane.left+lane.width/2-b.left-b.width/2)+'px,'+(y*.5)+'px) rotate(-12deg)'})
  }
  key.push({transform:'none'})
  e.animate(key,{duration:project===0?650:440,easing:'ease-in-out'})
 }
}
function fresh(live=false,answers=true){
 grading=project===1&&answers
 checked=false
 $('#postnote').hidden=project!==0
 lesson.hidden=project!==1
 library.hidden=project!==2
 question.selectedIndex=0
 traffic=live?{stopped:false,paused:false,extra:false}:null
 mode.hidden=project!==0
 mode.textContent=live?'← Back to six letters':'Try a busy shift →'
 crash.hidden=!live
 crash.setAttribute('aria-expanded','false')
 $('#retry').hidden=true
 for(const b of [outage,intake,reserve])b.hidden=!live
 sim.classList.toggle('traffic',live)
 $('#explain').textContent=prompts[project]
 board.setAttribute('aria-hidden',String(project===0&&!live))
 board.removeAttribute('aria-label')
 board.removeAttribute('role')
 stopRun();inFlight=false
 total=live?2:6;workers=1;turn=done=0;ranked=false
 batch.hidden=live||project!==0;change.hidden=project===2;reset.hidden=project===2
 display()
}
const batch=document.createElement('button')
batch.id='batch';batch.textContent='Send 6 more'
change.after(batch)
batch.onclick=()=>{total=12;display();run.focus()}
change.onclick=()=>{if(traffic)return advance();if(project===1)return step();workers=3-workers;display()}
run.onclick=()=>{
 if(traffic){
  if(auto){stopRun();display();return}
  if(drained())fresh(true)
  auto=true
  return advance()
 }
 if(project===0){if(done===total)return fresh();done=Math.min(total,done+workers)}
 if(grading){checked=!checked;display();return}
 if(project===1)return toggle()
 if(project===2)ranked=!ranked
 display()
}
reset.onclick=()=>{fresh(!!traffic,false);run.focus()}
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
 const buttons=[...dialog.querySelectorAll('button:not(:disabled):not([hidden])')].filter(b=>!b.closest('[hidden]'))
 const first=buttons[0],last=buttons[buttons.length-1]
 if(e.shiftKey&&document.activeElement===first||!e.shiftKey&&document.activeElement===last){
 e.preventDefault();(e.shiftKey?last:first).focus()
 }
})
