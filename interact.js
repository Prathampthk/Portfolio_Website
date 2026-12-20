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
const sunSvg='<svg class="celestial sun" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.8M8 12.7v1.8M1.5 8h1.8M12.7 8h1.8M3.4 3.4l1.3 1.3M11.3 11.3l1.3 1.3M12.6 3.4l-1.3 1.3M4.7 11.3l-1.3 1.3"/></svg>'
const moonSvg='<svg class="celestial moon" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 9.7A5.3 5.3 0 0 1 6.3 3a5.3 5.3 0 1 0 6.7 6.7Z"/></svg>'
const ktmFmt=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kathmandu',hour:'numeric',minute:'2-digit',hour12:true})
const chiFmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',hour:'numeric',minute:'2-digit',hour12:true})
const ktmHr=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kathmandu',hour:'numeric',hour12:false})
const chiHr=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',hour:'numeric',hour12:false})
const clocksEl=$('#clocks')
let clockTimer=0
const localDateOptions={year:'numeric',month:'numeric',day:'numeric'}
const ktmDate=new Intl.DateTimeFormat('en-US',{...localDateOptions,timeZone:'Asia/Kathmandu'})
const chiDate=new Intl.DateTimeFormat('en-US',{...localDateOptions,timeZone:'America/Chicago'})
function calendarDay(formatter,now){
 const parts=Object.fromEntries(formatter.formatToParts(now).map(({type,value})=>[type,value]))
 return Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day))/86400000
}
function cityTime(label,fmt,hrFmt,now,tomorrow=false){
 const hour=Number(hrFmt.format(now))%24
 const icon=hour>=6&&hour<18?sunSvg:moonSvg
 return `<span class="clock">${icon}<span class="clock-city">${label}</span><span class="clock-time-group${label==='Manigram, Nepal'?' clock-time-nepal':''}"><span class="clock-time">${fmt.format(now)}</span>${label==='Manigram, Nepal'?'<span class="clock-tomorrow">'+(tomorrow?'Tomorrow':'')+'</span>':''}</span></span>`
}
function updateClocks(){
 if(!clocksEl)return
 const now=new Date()
 const tomorrow=calendarDay(ktmDate,now)-calendarDay(chiDate,now)===1
 clocksEl.innerHTML=`${cityTime('Manigram, Nepal',ktmFmt,ktmHr,now,tomorrow)}${cityTime('Nashville, TN',chiFmt,chiHr,now)}`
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
let project,opener,turn
const prompts=[
 'One clerk sorts one letter per turn. Try adding a second clerk.',
 'Each teacher marks one paper per turn. How much sooner can three teachers finish the same six papers?',
 'Which paper answers your question, even if the title uses different words?'
]
const lesson=$('#lesson')
const library=$('#library')
const openLibrary=(()=>{
 const searches=[
  {
   question:'How do birds find their way home?',
   titles:['Building homes for birds','Birds of North America',"How animals navigate using Earth's magnetic field"],
   order:[2,0,1],best:2,
   why:'The best answer was already here. It was just buried in the results.'
  },{
   question:'Why do leaves change color in autumn?',
   titles:['How chlorophyll breaks down in autumn','Identifying leaves by shape','A guide to mixing colors'],
   order:[0,1,2],best:0,
   why:'The best result was already first.'
  },{
   question:'How do I replace a cracked phone screen?',
   titles:['A step-by-step guide to replacing broken phone screens','How touchscreens work','Choosing a screen protector'],
   order:[1,0,2],best:0,
   why:"The new ranking moved the useful answer down. That's why I test search systems before trusting them."
  }
 ]
 const catalog=$('#catalog'),slip=$('#request-slip'),insight=$('#insight')
 const search=$('#search-meaning'),next=$('#next-search'),replay=$('#replay-search')
 let index=0,moving=false,animations=[]
 function setOrder(cards){
  cards.forEach((card,i)=>{
   card.querySelector('b').textContent=String(i+1).padStart(2,'0')
   catalog.append(card)
  })
 }
 function original(i,focus=true){
  index=i
  const item=searches[i]
  slip.textContent=item.question
  catalog.replaceChildren()
  setOrder(item.titles.map(title=>{
   const li=document.createElement('li')
   const rank=document.createElement('b'),name=document.createElement('span')
   rank.setAttribute('aria-hidden','true')
   name.textContent=title
   li.append(rank,name)
   return li
  }))
  insight.textContent='Example '+(i+1)+' of 3 · Original order'
  search.hidden=false
  next.hidden=replay.hidden=true
  search.setAttribute('aria-describedby','request-slip')
  if(focus){search.focus({preventScroll:true});sim.scrollTop=0}
 }
 function reveal(){
  if(!moving)return
  moving=false
  animations=[]
  const item=searches[index],best=catalog.children[item.order.indexOf(item.best)]
  best.classList.add('useful')
  best.setAttribute('aria-label','Relevant result: '+best.querySelector('span').textContent)
  insight.textContent=item.why
  next.setAttribute('aria-describedby','insight')
  const returnFocus=document.activeElement===search||document.activeElement===document.body
  search.hidden=true
  next.hidden=replay.hidden=false
  if(returnFocus){
   next.focus({preventScroll:true})
   next.scrollIntoView({block:'nearest'})
  }
 }
 function finishMotion(){
  for(const a of animations)a.finish()
 }
 search.onclick=()=>{
  if(moving||search.hidden)return
  moving=true
  const cards=[...catalog.children],order=searches[index].order
  // Layout coordinates exclude the rotations on the paper. Reorder the same
  // nodes for screen readers, then animate from their old desk positions.
  const before=cards.map(card=>[card.offsetLeft,card.offsetTop,getComputedStyle(card).rotate])
  setOrder(order.map(id=>cards[id]))
  if(!reduced.matches)order.forEach((id,rank)=>{
   const card=cards[id],dx=before[id][0]-card.offsetLeft,dy=before[id][1]-card.offsetTop
   if(!dx&&!dy)return
   const lift=rank<id
   const start={translate:dx+'px '+dy+'px',rotate:before[id][2]}
   const end={translate:'0px 0px',rotate:getComputedStyle(card).rotate}
   const frames=lift?[
    {...start,scale:1,zIndex:2},
    {translate:(dx*.89+(dy?6:0))+'px '+(dy*.89-14)+'px',scale:1.035,zIndex:2,offset:.22},
    {translate:(dx*.13+(dy?8:0))+'px '+(dy*.13-12)+'px',scale:1.025,zIndex:2,offset:.76},
    {...end,scale:1,zIndex:2}
   ]:[start,end]
   animations.push(card.animate(frames,{duration:760,easing:'cubic-bezier(.32,0,.25,1)'}))
  })
  if(!animations.length)return reveal()
  Promise.all(animations.map(a=>a.finished)).then(reveal,()=>{})
 }
 reduced.addEventListener('change',()=>{if(reduced.matches)finishMotion()})
 sim.addEventListener('close',()=>{
  moving=false
  animations.forEach(a=>a.cancel())
  animations=[]
  sim.classList.remove('reading')
  library.hidden=true
 })
 next.onclick=()=>original((index+1)%searches.length)
 replay.onclick=()=>original(index)
 return ()=>{
  classroom.hidden=true
  sim.classList.remove('exam')
  library.hidden=false
  library.querySelector('details').open=false
  sim.classList.add('reading')
  sim.setAttribute('aria-labelledby','library-title')
  original(0,false)
 }
})()
// The questions are illustrative pairs, separate from the measured workload.
const classroom=$('#classroom'),chalk=$('#chalkboard'),choices=$('#choices')
const finding=$('#finding'),actions=$('#exam-actions'),nextPaper=$('#next-paper')
const examHeading=$('#exam-heading'),intro=$('#intro')
const title=examHeading.textContent,opening=intro.textContent
const scripts=[...classroom.querySelectorAll('.script')]
const examples=[
 {question:'What is the capital of Australia?',answers:['Canberra','Sydney'],correct:0,
  note:'Canberra was right. Switching to Sydney made the answer worse. That’s a regression.'},
 {question:'How many minutes are in two and a half hours?',answers:['125 minutes','150 minutes'],correct:1,
  note:'Two hours plus half an hour is 150 minutes. The update fixed the earlier mistake.'},
 {question:'When does pure water boil at standard atmospheric pressure?',answers:['100°C','212°F'],correct:2,
  note:'100°C and 212°F are the same temperature. Different units, equally correct answers.'}
]
let example=0,finished=false
function showClassroom(index,focus=true){
 stopRun()
 example=index
 finished=false
 sim.classList.add('exam')
 sim.setAttribute('aria-labelledby','exam-heading')
 classroom.hidden=false
 classroom.querySelector('details').open=false
 examHeading.textContent=title
 intro.textContent=opening
 const item=examples[index]
 chalk.textContent=item.question
 chalk.classList.toggle('long',index===2)
 scripts.forEach((sheet,i)=>{
  sheet.querySelector('svg')?.remove()
  sheet.querySelector('b').textContent=item.answers[i]
  sheet.removeAttribute('aria-label')
  sheet.querySelector('b').id='answer-'+i
  choices.querySelectorAll('button')[i].setAttribute('aria-describedby','answer-'+i)
  sheet.setAttribute('for',i?'updated-choice':'previous-choice')
  if(focus&&!reduced.matches)sheet.animate([
   {translate:'6% 55%',opacity:0},{translate:'0 0',opacity:1}
  ],{duration:320,delay:i*55,fill:'backwards',easing:'ease-out'})
 })
 choices.hidden=false
 actions.hidden=finding.hidden=true
 if(focus){sim.scrollTop=0;chalk.focus({preventScroll:true})}
}
function markAnswer(pick){
 if(choices.hidden)return
 const item=examples[example]
 scripts.forEach((sheet,i)=>{
  sheet.removeAttribute('for')
  const right=item.correct===2||item.correct===i
  const path=right?'M77 14 Q81 16 84 21 Q89 11 98 3':'M85 9 C56 -1 3 4 3 27 S64 55 89 42 Q111 20 79 7'
  sheet.insertAdjacentHTML('beforeend','<svg class="'+(right?'tick':'ring')+'" preserveAspectRatio="none" viewBox="0 0 100 52" aria-hidden="true"><path pathLength="1" d="'+path+'"/></svg>')
  sheet.setAttribute('aria-label',sheet.querySelector('span').textContent+', '+item.answers[i]+(right?', correct':', incorrect'))
  if(!reduced.matches)sheet.querySelector('path').animate([{strokeDashoffset:1},{strokeDashoffset:0}],
   {duration:340,delay:i*240,fill:'backwards',easing:'ease-out'})
 })
 choices.hidden=true
 actions.hidden=finding.hidden=false
 const correction=['Only the previous AI was right. ','Only the updated AI was right. ','Both are right. ']
 finding.textContent=(pick===item.correct?'':correction[item.correct])+item.note
 nextPaper.textContent=example===examples.length-1?'Finish →':'Next question →'
 nextPaper.focus({preventScroll:true})
 nextPaper.scrollIntoView({block:'nearest'})
}
choices.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>markAnswer(i))
nextPaper.onclick=()=>{
 if(finished){
  classroom.hidden=true
  sim.classList.remove('exam')
  sim.setAttribute('aria-labelledby','project')
  fresh()
  sim.scrollTop=0
  run.focus({preventScroll:true})
 }else if(example<examples.length-1)showClassroom(example+1)
 else{
  finished=true
  finding.hidden=true
  examHeading.textContent='You just evaluated an AI model.'
  intro.textContent="Now imagine checking thousands of answers after every update. That's what I built AgentEval to help automate."
  nextPaper.textContent='What if there were 1,000 answers to check? →'
  sim.scrollTop=0
  examHeading.tabIndex=-1
  examHeading.focus({preventScroll:true})
 }
}
$('#repeat').onclick=lesson.onclick=()=>showClassroom(0)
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
// The post office has its own turn clock, independent of AgentEval.
const openOffice=(()=>{
 const dialog=$('#office'),scene=$('.counter'),letters=$('.letters')
 const sort=$('#sort'),staff=$('#staff'),arrivals=$('#arrivals'),extra=$('#extra'),step=$('#post-step')
 const stamps=[...scene.querySelectorAll('.stamp')]
 let opener,busy,second,relief,accepting,running,received,sorted,turns,timer,motion=[]
 const desks=()=>[0,...(second?[1]:[]),...(relief?[2]:[])]
 const rate=()=>accepting?2:0
 const complete=()=>!accepting&&received===sorted&&received>0
 const pileLimit=12
 const duration=1100,stagger=65,contact=.51
 let clerksUsed=0
 function position(out,i){
  const j=Math.min(i,pileLimit-1)
  return {left:(out?86.7:13.1)+[0,.85,-.8,.5,-.58][j%5]+'%',top:78.3-j*1.42+'%',
   transform:'translate(-50%,-50%) rotate('+[0,4,-5,3,-3,5][j%6]+'deg) scaleY(.57)'}
 }
 function letter(out,i){
  const el=document.createElement('i')
  el.className=out?'envelope sealed':'envelope'
  Object.assign(el.style,position(out,i))
  letters.append(el)
  return el
 }
 function piles(waiting){
  letters.replaceChildren()
  for(let i=0;i<Math.min(pileLimit,waiting);i++)letter(false,i)
  for(let i=0;i<Math.min(pileLimit,sorted);i++)letter(true,i)
 }
 function render(){
  const n=desks().length,waiting=received-sorted,end=complete()
  scene.classList.toggle('paired',second)
  scene.classList.toggle('full',relief)
  stamps.forEach((el,i)=>el.hidden=!desks().includes(i))
  $('#waiting').textContent=waiting+' waiting'
  $('#sorted').textContent=sorted+' sorted'
  const turnCount=turns+(turns===1?' turn':' turns')
  const team=clerksUsed+(clerksUsed===1?' clerk':' clerks')
  const finished=end&&!busy
  dialog.classList.toggle('finished',finished)
  $('#pace').textContent=finished?team+' · '+turnCount:busy?rate()+' in · up to '+n+' out':turnCount
  let story
  if(finished){
   story=clerksUsed===2?'Sorting two letters at the same time is called parallel processing.':'All six letters are sorted, one at a time.'
  }else if(end){
   story='The tray is clear. All '+sorted+' letters sorted in '+turnCount+'.'
  }else if(!busy){
   if(waiting===1)story='Just one letter left for the final turn.'
   else if(second)story=waiting===2?'Both clerks can finish together this turn.':'Two clerks can finish the pile in '+Math.ceil(waiting/2)+' turns.'
   else story=turns?waiting+' letters left. One clerk can sort one each turn.':'Six letters just arrived. How quickly can you get them sorted?'
  }else if(!accepting){
   const left=Math.ceil(waiting/n)
   story=!waiting?'Arrivals are paused. No letters have come in yet.':'No new mail. The pile will clear in '+left+(left===1?' turn.':' turns.')
  }else if(n===1)story='Two arrive and one gets sorted. The pile grows by one each turn.'
  else if(n===3)story=waiting?'The extra clerk clears one waiting letter each turn.':'All caught up. There’s room for one more letter each turn.'
  else if(waiting)story='Two arrive and two get sorted. The pile stays at '+waiting+'.'
  else story=turns?'The clerks are keeping up. No letters are waiting.':'Two letters arrive each turn, one for each clerk.'
  if($('#story').textContent!==story)$('#story').textContent=story
  sort.textContent=end?'Replay →':!busy?'Sort mail →':running?'Pause':turns?'Resume →':'Start shift →'
  if(end&&[staff,step,extra,arrivals].includes(document.activeElement))sort.focus()
  staff.hidden=end
  staff.textContent=busy?(second?'Stop a clerk':'Restart clerk'):(second?'Remove clerk':'Add a clerk')
  $('#busy-tools').hidden=!busy||end
  step.hidden=running
  step.disabled=sort.disabled=!end&&!accepting&&!waiting
  arrivals.textContent=accepting?'Pause arrivals':'Resume arrivals'
  if(!relief&&(!second||!waiting)&&document.activeElement===extra)staff.focus()
  extra.hidden=!relief&&(!second||!waiting)
  extra.textContent=relief?'Send clerk back':'Add a third clerk'
  $('#shift').textContent=busy?'← Back to six letters':'Try a busier day →'
 }
 function settle(){
  clearTimeout(timer)
  motion.forEach(a=>a.cancel())
  motion=[]
  piles(received-sorted)
  render()
 }
 function reset(live){
  busy=second=accepting=live
  relief=running=false
  received=busy?0:6
  clerksUsed=turns=sorted=0
  settle()
 }
 function animate(el,frames,delay=0){
  motion.push(el.animate(frames,{duration,delay,fill:'both',easing:'linear'}))
 }
 function dispatch(id,i,waiting){
  const x=[37,62,77][id],y=id===2?85:80
  const mail=letter(false,waiting-i-1)
  const at=(left,top,angle,scale)=>({left:left+'%',top:top+'%',transform:'translate(-50%,-50%) rotate('+angle+'deg) scaleY('+scale+')'})
  const desk=at(x,y,0,.66),delay=i*stagger
  // One continuous glide on each side of a brief, stationary stamp contact.
  const start=position(false,waiting-i-1),end=position(true,sorted+i)
  animate(mail,[
   {left:start.left,offset:0,easing:'cubic-bezier(.36,0,.26,1)'},
   {left:desk.left,offset:.39},{left:desk.left,offset:.64,easing:'cubic-bezier(.4,0,.26,1)'},
   {left:end.left,offset:1}
  ],delay)
  const lift=at(x,63-i*3,-8+i*5,.87),slide=at(x,Math.min(73,parseFloat(end.top)-3),4-i*3,.7)
  const pose=(p,offset,easing)=>({top:p.top,transform:p.transform,offset,easing})
  animate(mail,[pose(start,0,'ease-out'),pose(lift,.155,'ease-in-out'),
   pose(desk,.39,'linear'),pose(desk,.64,'ease-out'),
   pose(slide,.83,'ease-in-out'),pose(end,1,'linear')],delay)
  const ink=document.createElement('span')
  mail.append(ink)
  animate(ink,[{opacity:0,offset:0},{opacity:0,offset:contact},{opacity:1,offset:contact+.012}],delay)
  const rest={left:x-5+'%',top:'72%'},press={left:x+'%',top:y+'%'}
  animate(stamps[id],[{...rest,offset:0},{...rest,offset:.2,easing:'ease-out'},
   {left:x+'%',top:'63%',offset:.405,easing:'ease-in'},
   {...press,offset:contact},{...press,offset:.57,easing:'ease-out'},
   {left:x+'%',top:'66%',offset:.675,easing:'ease-in-out'},{...rest,offset:.86},{...rest,offset:1}],delay)
 }
 function advance(){
  if(complete()||motion.length||(!accepting&&received===sorted))return
  const waiting=received-sorted+rate()
  const active=desks().slice(0,waiting)
  piles(waiting-active.length)
  if(!reduced.matches)active.forEach((id,i)=>dispatch(id,i,waiting))
  // Each turn commits once. Cancelling a visual transition never repeats a delivery.
  received+=rate()
  clerksUsed=Math.max(clerksUsed,active.length)
  sorted+=active.length
  turns++
  if(complete())running=false
  const finish=()=>{
   settle()
   if(running)timer=setTimeout(advance,reduced.matches?1450:370)
  }
  if(motion.length)timer=setTimeout(finish,duration+stagger*(active.length-1))
  else finish()
 }
 sort.onclick=()=>{
  if(complete()&&motion.length)return
  if(complete()){reset(busy);if(!busy)return}
  if(!busy)return advance()
  running=!running
  settle()
  if(running)advance()
 }
 step.onclick=()=>{if(!running&&!motion.length){advance();if(complete())sort.focus()}}
 function adjust(update){
  update()
  settle()
  if(running)timer=setTimeout(advance,420)
 }
 staff.onclick=()=>adjust(()=>{second=!second})
 arrivals.onclick=()=>adjust(()=>{accepting=!accepting;if(!accepting&&received===0)running=false;if(complete()){running=false;sort.focus()}})
 extra.onclick=()=>adjust(()=>{relief=!relief;if(!relief&&(!second||received===sorted))staff.focus()})
 $('#rewind').onclick=()=>{reset(busy);sort.focus()}
 $('#shift').onclick=()=>{reset(!busy);sort.focus()}
 dialog.onkeydown=e=>{
  if(e.key!=='Tab')return
  const first=dialog.querySelector('.close')
  const last=dialog.querySelector('details').open?dialog.querySelector('a:last-child'):dialog.querySelector('summary')
  if(e.shiftKey&&document.activeElement===first||!e.shiftKey&&document.activeElement===last){
   e.preventDefault()
   ;(e.shiftKey?last:first).focus()
  }
 }
 dialog.onclose=()=>{running=false;settle();opener.focus({preventScroll:true})}
 reduced.addEventListener('change',()=>{if(dialog.open&&reduced.matches)adjust(()=>{})})
 return button=>{
  opener=button
  dialog.querySelector('details').open=false
  reset(false)
  dialog.showModal()
  dialog.scrollTop=0
 }
})()

function display(){
 const before=new Map([...board.querySelectorAll('[data-token]')].map(e=>[e.dataset.token,e.getBoundingClientRect()]))
 let html='',text=''
 if(project===1){
  board.setAttribute('aria-hidden','true')
  lesson.textContent='← Back to the classroom'
  html='<div class="labels"><span>Waiting</span><span>Teachers</span><span>Marked</span></div>'+pool(1)+pool(3)
  text=turn===6?'One teacher took 6 turns. Three took 2. AgentEval splits checks across software workers the same way.':
    (inFlight?'Running turn '+(turn+1)+'. ':'Turn '+turn+'. ')+'One teacher marked '+turn+' of 6. Three teachers marked '+Math.min(6,turn*3)+' of 6.'
  run.textContent=auto?'Pause':turn===6?'Replay':inFlight||turn?'Resume':'Run comparison'
  change.textContent=inFlight?'Finish turn':'Step'
  change.disabled=auto||turn===6
 }
 reset.disabled=!turn&&!inFlight
 if($('#result').textContent!==text)$('#result').textContent=text
 board.innerHTML=html
 if(reduced.matches||!sim.open)return
 for(const e of board.querySelectorAll('[data-token]')){
  const a=before.get(e.dataset.token),b=e.getBoundingClientRect()
  if(!a){e.animate([{opacity:0,transform:'translateY(-16px)'},{opacity:1}],{duration:300});continue}
  const x=a.left-b.left,y=a.top-b.top
  if(Math.abs(x)+Math.abs(y)<1)continue
  const key=[{transform:'translate('+x+'px,'+y+'px)'}]
  key.push({transform:'none'})
  e.animate(key,{duration:440,easing:'ease-in-out'})
 }
}
function fresh(){
 lesson.hidden=project!==1
 $('#explain').textContent=prompts[project]
 board.setAttribute('aria-hidden','false')
 board.removeAttribute('aria-label')
 board.removeAttribute('role')
 stopRun();inFlight=false
 turn=0
 change.hidden=project===2;reset.hidden=project===2
 display()
}
change.onclick=step
run.onclick=toggle
reset.onclick=()=>{fresh();run.focus()}
sim.onclose=()=>{stopRun();opener.focus({preventScroll:true})}
document.querySelectorAll('[data-i]').forEach(button=>button.onclick=()=>{
 if(button.dataset.i==="0")return openOffice(button)
 opener=button
 project=Number(button.dataset.i)
 $('#project').textContent=['StreamForge','AgentEval','EvalForge'][project]
 $('#explain').textContent=prompts[project]
 board.className='board demo'+project
 if(project===1)showClassroom(0,false)
 else openLibrary()
 sim.showModal()
 sim.scrollTop=0
})
for(const dialog of [trip,sim])dialog.addEventListener('keydown',e=>{
 if(e.key!=='Tab')return
 if(dialog===sim&&(sim.classList.contains('exam')||sim.classList.contains('reading'))){
  const content=library.hidden?classroom:library
  const first=sim.querySelector('.close')
  const last=content.querySelector('details').open?content.querySelector('a:last-child'):content.querySelector('summary')
  if(e.shiftKey&&document.activeElement===first||!e.shiftKey&&document.activeElement===last){
   e.preventDefault()
   ;(e.shiftKey?last:first).focus()
  }
  return
 }
 const buttons=[...dialog.querySelectorAll('button:not(:disabled):not([hidden])')].filter(b=>!b.closest('[hidden]'))
 const first=buttons[0],last=buttons[buttons.length-1]
 if(e.shiftKey&&document.activeElement===first||!e.shiftKey&&document.activeElement===last){
 e.preventDefault();(e.shiftKey?last:first).focus()
 }
})

// Reinstalling Hope switches between the matching illustration and original photograph.
const hopeMedia=$('.hope-media')
const hopeToggle=hopeMedia.querySelector('.hope-toggle')
const hopePhoto=hopeMedia.querySelector('.hope-photo')
const hopeIllustration=hopeMedia.querySelector('.hope-illustration')
const hopeCaption=hopeMedia.querySelector('.hope-caption')
let hopeRequested=false
let hopeRequest=0
hopeToggle.addEventListener('click',async()=>{
 hopeRequested=!hopeRequested
 const request=++hopeRequest
 if(hopeRequested){
  try{
   hopePhoto.loading='eager'
   await hopePhoto.decode()
  }catch{
   if(request===hopeRequest)hopeRequested=false
   return
  }
 }
 if(request!==hopeRequest)return
 hopeMedia.classList.toggle('hope-revealed',hopeRequested)
 hopePhoto.setAttribute('aria-hidden',String(!hopeRequested))
 hopeIllustration.setAttribute('aria-hidden',String(hopeRequested))
 hopeCaption.setAttribute('aria-hidden',String(!hopeRequested))
 hopeToggle.textContent=hopeRequested?'← Back to illustration':'See the real classroom →'
})
