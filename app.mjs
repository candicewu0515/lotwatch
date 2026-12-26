import {availabilitySummary,recovery,collect,brief,clean,verify,rank,profiles,fixture,checkDate} from './engine.mjs'
const $=id=>document.getElementById(id)
const add=(root,tag,text)=>{
  const node=document.createElement(tag)
  node.textContent=text
  root.append(node)
  return node
}
const log=s=>$('log').textContent+=s+'\n'
const date=()=>new Date().toISOString().slice(0,10)
const storage='lotwatch.reviewed.v3'
async function read(url){
  try{
    return await requestPage(url)
  }catch(e){
    if(![502,503,504].includes(e.status)&&e.name!=='TimeoutError')throw e
    log('Temporary failure · '+e.message+' · retrying this page once')
    await new Promise(resolve=>setTimeout(resolve,800))
    return requestPage(url)
  }
}
async function requestPage(url){
  const res=await fetch(location.hostname==='127.0.0.1'?'/feed'+new URL(url).search:url,{signal:AbortSignal.timeout(18000),credentials:'omit',cache:'no-store',redirect:'error'})
  if(!res.ok)throw Object.assign(Error('FDA HTTP '+res.status),{status:res.status})
  return res.json()
}
function explain(root,title,info){
  const box=add(root,'details','')
  add(box,'summary',title)
  add(box,'pre',JSON.stringify(info,null,2))
  return box
}
function source(box,snapshot,r){
  const i=snapshot.rows.indexOf(r)
  const page=snapshot.pages.find(p=>p.offset<=i&&i<p.offset+p.count)
  add(box,'a','openFDA · '+snapshot.stamp+' · source row '+(i+1)+' (current URL)').href=page.url
}
async function run(mode){
  const live=mode==='live',today=date(),out=$('result')
  const label=live?'LIVE · openFDA':'SIMULATED · fictional records'
  $('mode').textContent=label+' · Checking…'
  const checked=new Date().toISOString().slice(0,19).replace('T',' ')+' UTC'
  out.replaceChildren()
  $('log').textContent=''
  const buttons=document.querySelectorAll('header button')
  buttons.forEach(b=>b.disabled=true)
  try{
    const sim=fixture(today,mode==='stale')
    const data=await collect(live?read:async()=>sim.page,today,log)
    if(live&&!localStorage.getItem(storage)&&localStorage.getItem('lotwatch.reviewed.v2'))log('Legacy baseline preserved separately. Review a new snapshot for this version.')
    const saved=live?localStorage.getItem(storage):null
    const old=live?JSON.parse(saved):sim.old
    if(live&&old)await verify(old)
    const points=profiles(data.rows)
    const changes=rank(old,data,points)
    log('Compare · '+(old?'baseline '+old.stamp:'no approved baseline')+'   /   Rank · '+points.length+' Current names · kNN')
    const age=(Date.parse(today)-Date.parse(data.stamp))/86400000
    $('mode').textContent=label+' · Feed '+data.stamp+' · '+age+'d old'
    const panel=add(out,'article','')
    add(panel,'small','CHECKED '+checked)
    const buckets=availabilitySummary(data.rows)
    const current=buckets.reduce((sum,b)=>sum+b.count,0)
    add(panel,'h2',current+' Current rows out of '+data.rows.length)
    const grid=add(panel,'div','')
    grid.className='availability'
    for(const {name,count} of buckets){
      const cell=add(grid,'div','')
      add(cell,'strong',String(count))
      add(cell,'span',name)
    }
    add(panel,'p','Current describes a shortage listing. Availability describes the individual presentation. Counts include repeated rows and do not measure local stock.')
    add(out,'h2',old?changes.length+' changed package keys':'First read · review before saving')
    add(out,'p',old?'Unavailable increases first, then missing keys, then other edits. Peer distance breaks ties. Missing does not mean resolved.':'A first read cannot establish changes. Expand a profile, then save this snapshot locally.')
    const entries=[]
    if(changes.length){
      const label=add(out,'label','Filter changed packages')
      label.htmlFor='filter'
      const input=add(out,'input','')
      input.type='search'
      input.id='filter'
      input.placeholder='Name, NDC or supplier'
      const status=add(out,'p',changes.length+' of '+changes.length+' · Escape clears search')
      status.setAttribute('role','status')
      const filter=()=>{
        let shown=0
        const query=clean(input.value).toLowerCase()
        for(const {box,text} of entries){
          box.hidden=!text.includes(query)
          if(!box.hidden)shown++
        }
        status.textContent=(shown?shown+' of '+changes.length:'No matches')+' · Escape clears search'
      }
      input.oninput=filter
      input.onkeydown=e=>{
        if(e.key==='Escape'){
          e.preventDefault()
          input.value=''
          filter()
        }
      }
    }
    for(const c of changes){
      const note=brief(c)
      const box=explain(out,c.reason+' · '+c.row.generic_name+' · '+c.row.package_ndc+' — '+note.summary,
        {changedColumns:note.delta,before:c.before,after:c.after,peerComparison:c.profile||'No Current profile'})
      entries.push({box,text:clean([c.row.generic_name,c.row.package_ndc,c.row.company_name].join(' ')).toLowerCase()})
      const explanation=document.createElement('p')
      explanation.textContent=c.row.company_name+' · '+note.review+' '+(c.profile?'Peer distance '+c.score.toFixed(3)+' breaks ties within this tier.':'No Current profile. Tie-break value 0.')
      box.querySelector('pre').before(explanation)
      if(live){
        for(const [period,src,items] of [['Prior',old,c.before],['Latest',data,c.after]]){
          for(const row of items){
            const line=add(box,'p',period+' · ')
            source(line,src,row)
          }
        }
      }
    }
    const trace=explain(out,'Audit trail · '+data.rows.length+' rows · '+data.id.slice(0,12),{
      mode:label,utc:new Date().toISOString(),pages:live?data.pages:'Generated fixture',prior:old?.id,snapshot:data.id})
    if(live){
      for(const p of data.pages)add(trace,'a','Page at offset '+p.offset+'　').href=p.url
      const approve=add(out,'button','Approve as local baseline')
      approve.onclick=()=>{
        try{
          checkDate(data.stamp,date())
          if(localStorage.getItem(storage)!==saved)throw Error('Another tab changed your baseline')
          localStorage.setItem(storage,JSON.stringify(data))
          approve.disabled=true
          approve.textContent='Saved in this browser'
          log('Approved locally · '+data.id.slice(0,12))
        }catch(e){log('HOLD · '+e.message+' · reload and retry')}
      }
    }
    add(out,'h2','Unusual supply profiles')
    add(out,'p','Mean distance to up to three closest profiles. Unusual patterns are review cues, not risk estimates.')
    for(const point of points){
      const rows=data.rows.filter(r=>clean(r.generic_name)===point.name&&clean(r.status)==='Current')
      const box=explain(out,point.score.toFixed(3)+'　'+point.name+' · '+point.n+' rows',{point,rows})
      const lines=document.createElement('div')
      for(const row of rows){
        const line=add(lines,'p',row.package_ndc+' · '+row.company_name+' · '+(row.availability||'unknown')+' · Updated '+row.update_date+' ')
        if(live)source(line,data,row)
      }
      box.querySelector('pre').before(lines)
    }
  }catch(e){
    out.replaceChildren()
    $('mode').textContent=label+' · HOLD'
    log(e.message+' · No briefing issued. Baseline preserved.')
    const hold=add(out,'article','')
    hold.className='hold'
    add(hold,'small','CHECKED '+checked)
    add(hold,'h2','Review paused')
    add(hold,'p',recovery(e.message))
    add(hold,'p','No data substituted. Simulations are separate and never update your baseline.')
  }finally{buttons.forEach(b=>b.disabled=false)}
}
for(const mode of ['live','demo','stale'])$(mode).onclick=()=>run(mode)

