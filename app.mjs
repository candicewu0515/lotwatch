import {hash,key,reconcile,driver,availabilitySummary,recovery,collect,brief,clean,verify,rank,profiles,fixture,checkDate} from './engine.mjs?v=reviewB'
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
const positions=new WeakMap()
function locate(snapshot,r){
  if(!positions.has(snapshot)){
    positions.set(snapshot,new Map(snapshot.rows.map((row,i)=>[row,i])))
  }
  const i=positions.get(snapshot).get(r)
  const page=snapshot.pages[Math.floor(i/1000)]
  return {url:page.url,row:i+1,pageRow:i-page.offset+1,stamp:snapshot.stamp}
}
function source(box,snapshot,r){
  const ref=locate(snapshot,r),i=ref.row-1
  add(box,'a','openFDA · '+snapshot.stamp+' · source row '+(i+1)+' (current URL)').href=ref.url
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
    if(mode==='compare'){
      // Three equally tiered edits. F is the only limited profile.
      sim.old.rows.forEach(r=>r.availability='Available')
      sim.page.results=sim.old.rows.map((r,i)=>({...r,
        update_type:[0,2].includes(i)?'Description corrected':'',
        availability:i===5?'Limited Availability':'Available'}))
      sim.page.meta.results.total=sim.page.results.length
    }
    const data=await collect(live?read:async()=>sim.page,today,log)
    if(live&&!localStorage.getItem(storage)&&localStorage.getItem('lotwatch.reviewed.v2'))log('Legacy baseline preserved separately. Review a new snapshot for this version.')
    const saved=live?localStorage.getItem(storage):null
    const old=live?JSON.parse(saved):sim.old
    if(live&&old)await verify(old)
    if(!live)old.id=await hash([old.stamp,old.rows])
    const boundaries=data.pages.slice(1).filter(({offset})=>
      JSON.stringify(data.rows[offset-1])===JSON.stringify(data.rows[offset])
    ).map(({offset})=>[offset,offset+1])
    if(boundaries.length){
      const warning=add(out,'article','')
      warning.className='coverage'
      add(warning,'h2','Page boundary · repeated rows')
      add(warning,'p','Matching tracked fields across rows '+boundaries.map(pair=>pair.join(' / ')).join(', ')+'. These may be legitimate duplicates. Both rows were kept. Check the source pages before approving.')
      log('Page boundary · check adjacent records')
    }
    let approval,notice
    let hiddenCount=0
    const points=profiles(data.rows)
    const changes=rank(old,data,points)
    const byName=new Map(points.map(p=>[p.name,p]))
    if(mode==='fault'){
      log('Simulation · deliberately omitted one ranked package')
      changes.shift()
    }
    const audit=reconcile(old,data,changes)
    log(audit?'Reconciled · '+audit.total+' keys · '+audit.unchanged+' unchanged · '+changes.length+' changed':'Baseline absent · comparison deferred')
    log('Compare · '+(old?'baseline '+old.stamp:'no approved baseline')+'   /   Rank · '+points.length+' Current names · kNN')
    const age=(Date.parse(today)-Date.parse(data.stamp))/86400000
    $('mode').textContent=label+' · Feed '+data.stamp+' · '+age+'d old'
    if(mode==='compare'){
      const chart=add(out,'article','')
      chart.className='audit compare'
      add(chart,'small','SIMULATED · SAME PRIORITY TIER')
      add(chart,'h2','What does the model change?')
      const rules=[...changes].sort((a,b)=>a.tier-b.tier||key(a.row).localeCompare(key(b.row)))
      add(chart,'p','Rules alone break ties alphabetically. The model brings unusual profiles forward within a tier.')
      const table=add(chart,'table','')
      const head=add(table,'tr','')
      for(const title of ['Package','Rules','With kNN','Distance'])add(head,'th',title)
      changes.forEach((c,i)=>{
        const tr=add(table,'tr','')
        const prior=rules.indexOf(c)
        if(prior!==i)tr.dataset.moved='true'
        add(tr,'th',c.row.package_ndc)
        for(const value of [prior+1,i+1,c.score.toFixed(3)])add(tr,'td',String(value))
      })
      add(chart,'p','SIM-F moves up because its limited availability differs from all five available peers. SIM-A and SIM-C only changed update type. This example illustrates ordering, not prediction accuracy.')
    }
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
    if(audit){
      const report=add(out,'article','')
      report.className='audit'
      add(report,'small','INDEPENDENT ROW CHECK PASSED')
      add(report,'h2',audit.total+' package keys · '+audit.unchanged+' unchanged')
      const grid=add(report,'div','')
      grid.className='availability'
      audit.counts.forEach((n,i)=>{
        const cell=add(grid,'div','')
        add(cell,'strong',String(n))
        add(cell,'span',['Unavailable increases','Missing · verify','Other edits'][i])
      })
      add(report,'p',changes.length?'Review first: '+changes[0].row.generic_name+' · '+changes[0].row.package_ndc+'. '+brief(changes[0]).review:'No differences in the tracked fields. No new alert.')
      add(report,'p','A separate count checks coverage, evidence rows and priority tiers against both snapshots. It cannot verify FDA reporting accuracy.')
    }
    if(audit){
      const save=add(out,'button','Download review JSON · '+(live?'live':'simulation'))
      save.id='export'
      save.onclick=()=>{
        const report={mode:label,checked,feed:data.stamp,prior:old.id,snapshot:data.id,
          pages:live?data.pages:[],priorPages:live?old.pages:[],audit,boundaries,hiddenAtExport:hiddenCount,
          changes:changes.map(c=>({...c,summary:brief(c),sources:live?{
            before:c.before.map(r=>locate(old,r)),after:c.after.map(r=>locate(data,r)),
            alternatives:c.alternatives.map(r=>locate(data,r))
          }:'Fictional fixture'})),
          warnings:$('log').textContent,scope:'All changes, including filtered rows. Inventory review only.'}
        const a=document.createElement('a')
        a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
        a.download='lotwatch-'+(live?'live':'simulated')+'-'+today+'.json'
        a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),2000)
      }
    }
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
        hiddenCount=changes.length-shown
        if(approval&&approval.textContent!=='Saved in this browser'){
          approval.disabled=hiddenCount>0
          notice.textContent=hiddenCount?hiddenCount+' hidden. Clear the package filter before approving all changes.':'Approval replaces the entire local baseline.'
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
      explanation.textContent+=' '+driver(c.profile,byName)
      box.querySelector('pre').before(explanation)
      if(c.alternatives.length){
        const hint=add(box,'p','Possible relabel · same NDC and supplier. Verify separately. No records merged.')
        box.querySelector('pre').before(hint)
        for(const r of c.alternatives){
          const item=add(box,'p',r.generic_name+' · '+r.presentation+' ')
          if(live)source(item,data,r)
        }
      }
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
      reconciliation:audit,mode:label,utc:new Date().toISOString(),pages:live?data.pages:'Generated fixture',prior:old?.id,snapshot:data.id})
    if(live){
      for(const p of data.pages)add(trace,'a','Page at offset '+p.offset+'　').href=p.url
      if(audit&&audit.total-audit.unchanged>0&&audit.counts[1]>=10&&audit.counts[1]*4>=new Set(old.rows.map(key)).size){
        const warning=add(out,'article','')
        warning.className='coverage'
        add(warning,'h2','Baseline locked · verify coverage')
        add(warning,'p','At least 10 prior keys and at least 25% disappeared. This local safeguard may also flag legitimate updates. Inspect the sources and retry later.')
        log('Coverage warning · baseline replacement blocked')
      }else{
      if(changes.length){
        notice=add(out,'p','Approval replaces the entire local baseline.')
        notice.setAttribute('role','status')
      }
      const approve=approval=add(out,'button','Approve as local baseline')
      approve.onclick=()=>{
        try{
          if(hiddenCount)throw Error('Clear the package filter first')
          checkDate(data.stamp,date())
          if(localStorage.getItem(storage)!==saved)throw Error('Another tab changed your baseline')
          localStorage.setItem(storage,JSON.stringify(data))
          approve.disabled=true
          approve.textContent='Saved in this browser'
          if(notice)notice.textContent='Baseline updated in this browser.'
          log('Approved locally · '+data.id.slice(0,12))
        }catch(e){log('HOLD · '+e.message+' · reload and retry')}
      }
    }
    }
    add(out,'h2','Unusual supply profiles')
    add(out,'p','Mean distance to up to three closest profiles. Unusual patterns are review cues, not risk estimates.')
    const lookup=add(out,'label','Find a Current profile by name, package NDC or supplier')
    lookup.htmlFor='lookup'
    const search=add(out,'input','')
    search.id='lookup'
    search.type='search'
    const hits=add(out,'p',points.length+' profiles')
    hits.setAttribute('role','status')
    const catalog=[]
    search.oninput=()=>{
      let visible=0
      const q=clean(search.value).toLowerCase()
      for(const item of catalog){
        item.box.hidden=!item.text.includes(q)
        if(!item.box.hidden)visible++
      }
      hits.textContent=visible+' of '+catalog.length+' profiles · expand for all Current rows in a matching profile'
    }
    for(const point of points){
      const rows=data.rows.filter(r=>clean(r.generic_name)===point.name&&clean(r.status)==='Current')
      const box=explain(out,point.score.toFixed(3)+'　'+point.name+' · '+point.n+' rows',{point,rows})
      catalog.push({box,text:clean(rows.map(r=>[r.generic_name,r.company_name,r.package_ndc].join(' ')).join(' ')).toLowerCase()})
      box.addEventListener('toggle',()=>{
      if(!box.open||box.dataset.loaded)return
      box.dataset.loaded='yes'
      const lines=document.createElement('div')
      add(lines,'p',driver(point,byName))
      for(const row of rows){
        const line=add(lines,'p',row.package_ndc+' · '+row.company_name+' · '+(row.availability||'unknown')+' · Updated '+row.update_date+' ')
        if(live)source(line,data,row)
      }
      box.querySelector('pre').before(lines)
      })
    }
  }catch(e){
    out.replaceChildren()
    $('mode').textContent=label+' · HOLD'
    log(e.message+' · No briefing issued. Baseline preserved.')
    const hold=add(out,'article','')
    hold.className='hold'
    add(hold,'small','CHECKED '+checked)
    add(hold,'h2','Review paused')
    add(hold,'p',e.message.startsWith('Audit mismatch')?'A package was omitted or misranked. The comparison failed its independent check. Run Simulate changes for the intact example.':recovery(e.message))
    add(hold,'p','No data substituted. Simulations are separate and never update your baseline.')
  }finally{buttons.forEach(b=>b.disabled=false)}
}
for(const mode of ['live','demo','compare','stale','fault'])$(mode).onclick=()=>run(mode)

