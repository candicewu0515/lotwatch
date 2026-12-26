const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
 const p=await browser.newPage({viewport:{width:390,height:844}})
 await p.goto('http://127.0.0.1:8765/')
 const click=async id=>{
   await p.click('#'+id)
   await p.locator('#result article').first().waitFor({timeout:65000})
   console.log(id,await p.innerText('#mode'),await p.innerText('#log'))
 }
 await click('demo')
 assert.match(await p.innerText('.audit'),/6 package keys · 3 unchanged/)
 await p.locator('details summary').first().click()
 assert.match(await p.innerText('details[open]'),/Closest peer/)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 for(const id of ['fault','stale']){
   await click(id)
   assert.match(await p.innerText('#mode'),/HOLD/)
   assert.equal(await p.locator('#result button, #result details').count(),0)
 }
 await click('live')
 assert.equal(await p.locator('.hold').count(),0)
 await p.getByText('Approve as local baseline',{exact:true}).click()
 await p.getByText('Saved in this browser',{exact:true}).waitFor()
 await click('fault')
 await click('live')
 console.log(await p.innerText('.audit'))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
