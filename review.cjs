const {chromium}=require('playwright')
const fs=require('fs')
const dir=__dirname
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage({viewport:{width:375,height:812}})
 p.setDefaultTimeout(4000)
 const day=new Date().toISOString().slice(0,10)
 const rows=Array.from({length:1003},(_,i)=>({generic_name:'Example',package_ndc:'SIM-'+i,company_name:'Demo',presentation:'Test',status:'Current',availability:'Available',update_date:day}))
 await p.route('**/*',r=>{
   const url=new URL(r.request().url()),i=Number(url.searchParams.get('skip'))
   if(url.pathname==='/feed')return r.fulfill({json:{meta:{last_updated:day,results:{total:rows.length,skip:i}},results:rows.slice(i,i+1000)}})
   if(['/app.mjs','/engine.mjs','/index.html'].includes(url.pathname))return r.fulfill({body:fs.readFileSync(dir+url.pathname),contentType:url.pathname.endsWith('html')?'text/html':'text/javascript'})
   return r.abort()
 })
 await p.goto('http://127.0.0.1:8765/index.html')
 const live=async()=>{await p.click('#live');await p.waitForSelector('#result article')}
 const approve=p.getByText('Approve as local baseline',{exact:true})
 await live()
 await approve.click()
 rows[1001].availability='Unavailable'
 rows[1].availability='Limited Availability'
 await live()
 await p.fill('#filter','SIM-1001')
 check('approval blocked when one alert hidden',await approve.isDisabled())
 const get=async()=>{
   const w=p.waitForEvent('download')
   await p.click('#export')
   return JSON.parse(fs.readFileSync(await(await w).path()))
 }
 const obj=await get()
 check('source page and row linked',obj.changes[0].sources?.after[0]?.row===1002&&obj.changes[0].sources.after[0].url.includes('skip=1000'))
 check('all changes exported',obj.changes.length)
 await p.fill('#filter','')
 check('approval restored after clearing',await approve.isEnabled())
 await p.click('#demo')
 const sim=await get()
 check('two simulation identifiers',!!sim.prior&&!!sim.snapshot)
 rows[1000]={...rows[999]}
 await live()
 check('boundary repeat flagged', (await p.innerText('#result')).includes('Page boundary'))
 check('mobile fits',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
function check(name,value){
 console.log(name,value)
 require('node:assert/strict').equal(value,name==='all changes exported'?2:true,name)
}
