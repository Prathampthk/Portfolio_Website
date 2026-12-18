const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 for(const [width,height] of [[1440,900],[390,844],[320,640],[768,1024],[1024,768],[1280,800]]){
 const p=await b.newPage({hasTouch:true,viewport:{width,height},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 p.on('requestfailed',r=>errors.push(r.url()))
 await p.addInitScript(()=>{
 window.shifts=0;new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.shifts+=e.value}).observe({type:'layout-shift',buffered:true})
 })
 await p.goto('http://127.0.0.1:8765/prototypes/pratham-v3-3/')
 await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode()}))})
 if(width===1440){
  assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://prathampthk.com.np/')
  const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('.resume').click()])
  assert.equal(await dl.failure(),null)
  assert(require('fs').readFileSync(await dl.path()).equals(require('fs').readFileSync('Pratham-Pathak-Resume.pdf')))
  await p.mouse.move(0,0)
 }
 await p.screenshot({path:'shots/'+width+'.png',fullPage:true})
 const report=await p.evaluate(()=>[document.documentElement.scrollWidth,window.shifts,performance.getEntriesByType('resource').reduce((a,r)=>a+r.transferSize,0)])
 console.log(width,report)
 assert(report[0]<=width&&report[1]<.1)
 if(process.argv.includes('--quick')){await p.close();continue}
 const cdp=await p.context().newCDPSession(p)
 const ax=(await cdp.send('Accessibility.getFullAXTree')).nodes
 for(const role of ['main','navigation','banner','contentinfo','heading','image','link','button']){
 const nodes=ax.filter(n=>n.role.value===role)
 assert(nodes.length)
 if(['image','heading','link','button'].includes(role))assert(nodes.every(n=>n.name.value),role)
 }
 await p.locator('.name a').focus();await p.keyboard.press('Shift+Tab');assert(await p.locator('.skip:focus-visible').count())
 await p.keyboard.press('Enter');await p.locator('.primary').first().click()
 assert(p.url().endsWith('#work'))
 assert((await p.request.head(new URL(await p.locator('.resume').getAttribute('href'),p.url()).href)).ok())
 assert(!await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>/flight|butwal|fisk|nashville/.test(r.name))))
 await p.evaluate(()=>scrollTo(0,0));const name=p.locator('#names'),box=await name.boundingBox()
 await name.tap();assert.deepEqual(await name.boundingBox(),box)
 await name.press('Enter')
 await p.locator('a[href="#about"]').click();assert(p.url().endsWith('#about'))
 await p.locator('.launch').press('Enter')
 await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
 assert(await p.locator('#prev').isHidden())
 for(let z=0;z<5;z++){await p.keyboard.press('Tab');assert(await p.locator('dialog[open] :focus-visible').count())}
 const rect=await p.locator('.landscape').boundingBox()
 for(const dx of [-1,1]){
 for(const [type,m] of [['touchStart',-.25],['touchMove',.25],['touchEnd',0]])await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:m?[{x:rect.x+rect.width*(.5+m*dx),y:rect.y+80}]:[]})
 assert.equal(await p.innerText('.caption h2'),dx===-1?'Leaving home':'Manigram')
 }
 for(const [i,title] of ['Manigram','Leaving home','Nashville','Fisk University'].entries()){
 if(i)await p.keyboard.press('ArrowRight')
 assert.equal(await p.innerText('.caption h2'),title)
 assert(await p.evaluate(()=>Math.abs(document.querySelector(".landscape").offsetWidth-document.querySelector("#journey").clientWidth)<2))
 assert(await p.evaluate(()=>document.querySelectorAll('.landscape img:not([hidden])').length===1&&!document.querySelector('.thread')))
 await p.screenshot({path:'shots/trip-'+width+'-'+i+'.png'})
 }
 await p.keyboard.press('ArrowLeft');assert.equal(await p.innerText('.caption h2'),'Nashville')
 await p.keyboard.press('Escape');assert(await p.locator('.launch:focus').count())
 for(let i=0;i<3;i++){
 await p.locator('summary').nth(i).press('Enter')
 await p.locator('.action').nth(i).press('Enter')
 if(i===0)await p.click('#batch')
 if(i===0)await p.click('#change')
 if(i===1){
  for(let j=0;j<2;j++)await p.locator('#change').press('Enter')
 }else await p.click('#run')
 const status=await p.innerText('#result')
 assert(status.includes(['10 waiting','Three workers finished 3','velocity is first'][i]),status)
 if(i===1){
 await p.click('#change')
 assert.equal(await p.locator('.engaged').count(),4)
 assert.equal(await p.locator('.testdoc').count(),12)
 }
 await p.screenshot({path:'shots/demo-'+width+'-'+i+'.png'})
 assert(await p.locator('dialog[open]').evaluate(e=>e.scrollWidth<=e.clientWidth+1))
 await p.keyboard.press('Escape')
 assert(await p.locator('.action:focus').count())
 }
 if([1440,390].includes(width)){
 await p.emulateMedia({reducedMotion:'no-preference'})
 await p.locator('.launch').click()
 await p.waitForTimeout(900)
 await p.keyboard.press('ArrowRight');await p.waitForTimeout(150)
 assert.equal(await p.evaluate(()=>document.querySelector('.landscape img:last-child').getAnimations()[0]?.effect.getTiming().duration),380)
 await p.screenshot({path:'shots/transition-'+width+'.png'})
 for(const key of ['Right','Right','Left','Left','Right'])await p.keyboard.press('Arrow'+key)
 await p.waitForTimeout(500)
 assert.equal(await p.innerText('.caption h2'),'Nashville')
 await p.keyboard.press('Escape')
 await p.locator('.action').nth(1).click()
 await p.click('#run');await p.waitForTimeout(1050);await p.click('#run')
 assert.equal(await p.locator('.testdoc em').count(),4)
 await p.click('#reset');await p.keyboard.press('Escape')
 }
 await p.evaluate(()=>document.documentElement.style.zoom='200%')
 if(width>=768)assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))

 assert.deepEqual(errors,[])
 await p.close()
 }
 }finally{await b.close()}
})()
