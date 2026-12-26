export const endpoint='https://api.fda.gov/drug/shortages.json?limit=1000'
const fields=['generic_name','package_ndc','company_name','presentation','status','update_date','availability','update_type','shortage_reason']
// Normalize for matching only. Audit rows retain the original text.
export const clean=value=>(value??'').trim().replace(/\s+/g,' ')
export const key=r=>JSON.stringify(fields.slice(0,4).map(k=>clean(r[k])))
export async function hash(value){
  const bytes=new TextEncoder().encode(JSON.stringify(value))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
}
export function checkDate(stamp,today){
  const t=Date.parse(stamp)
  if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==stamp) throw Error('Malformed feed date')
  const age=(Date.parse(today)-t)/86400000
  if(age<0||age>7) throw Error('Feed outside 0–7 day window · '+stamp)
}
export async function collect(read,today,log){
  const rows=[],pages=[]
  let stamp,total
  do {
    const offset=rows.length,url=endpoint+(offset?'&skip='+offset:'')
    log('Read · offset '+offset)
    const {meta,results}=await read(url)
    const info=meta.results
    if(!offset){
      stamp=meta.last_updated
      total=info.total
      if(!Number.isInteger(total)||total<1||total>25000)throw Error('Unexpected record count')
      checkDate(stamp,today)
    }
    if(meta.last_updated!==stamp||info.total!==total||info.skip!==offset||
      !Array.isArray(results)||results.length!==Math.min(1000,total-offset))throw Error('Incomplete or shifting page')
    const digest=await hash(results)
    if(pages.some(p=>p.digest===digest))throw Error('Repeated page')
    pages.push({url,offset,digest,count:results.length})
    for(const raw of results){
      const r={}
      for(const [i,k] of fields.entries()){
        const value=raw[k]??''
        if(typeof value!=='string'||(i<6&&!value.trim()))throw Error('Missing or invalid '+k)
        r[k]=value
      }
      rows.push(r)
    }
    log('Validated · '+rows.length+' / '+total+' rows · '+stamp)
  }while(rows.length<total)
  return {stamp,rows,pages,id:await hash([stamp,rows,pages])}
}
function groups(rows,identify){
  const out=new Map()
  for(const r of rows){
    const k=identify(r)
    if(!out.has(k))out.set(k,[])
    out.get(k).push(r)
  }
  return out
}
export function profiles(rows){
  const names=groups(rows.filter(r=>clean(r.status)==='Current'),r=>clean(r.generic_name))
  if(names.size>600)throw Error('Peer comparison capacity exceeded')
  const points=Array.from(names,([name,items])=>{
    const n=items.length
    const rates=['unavailable','limited','available'].map(s=>items.filter(r=>clean(r.availability).toLowerCase().startsWith(s)).length/n)
    return {name,n,vector:[...rates,1/new Set(items.map(r=>clean(r.company_name))).size,1/Math.sqrt(n)]}
  })
  return points.map(p=>{
    const peers=points.filter(q=>q!==p).map(q=>({name:q.name,distance:Math.hypot(...q.vector.map((x,i)=>x-p.vector[i]))}))
      .sort((a,b)=>a.distance-b.distance||a.name.localeCompare(b.name)).slice(0,3)
    return {...p,peers,score:peers.reduce((s,q)=>s+q.distance,0)/(peers.length||1)}
  }).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name))
}
export function rank(old,data,points){
  if(!old)return []
  if(old.stamp>data.stamp)throw Error('Feed older than baseline')
  const a=groups(old.rows,key),b=groups(data.rows,key)
  const list=[]
  const canon=rows=>JSON.stringify(rows.map(r=>JSON.stringify(fields.map(k=>clean(r[k])))).sort())
  for(const k of new Set([...a.keys(),...b.keys()])){
    const before=a.get(k)||[],after=b.get(k)||[]
    if(canon(before)===canon(after))continue
    const row=after[0]||before[0]
    const profile=points.find(p=>p.name===clean(row.generic_name))
    const count=items=>items.filter(r=>clean(r.status)==='Current'&&/^unavailable/i.test(clean(r.availability))).length
    const tier=!after.length?1:count(after)>count(before)?0:2
    const reason=['More Current rows marked unavailable','Missing from feed · verify','Other change'][tier]
    list.push({row,before,after,tier,reason,score:profile?.score??0,profile})
  }
  return list.sort((x,y)=>x.tier-y.tier||y.score-x.score||key(x.row).localeCompare(key(y.row)))
}
export function fixture(today,stale){
  const records=['A','B','C','D','E','F'].map((s,i)=>({generic_name:'Example '+s,package_ndc:'SIM-'+s,company_name:'Demo Co',presentation:'Test carton',status:'Current',update_date:today,availability:i===4?'Limited Availability':'Available'}))
  const results=records.filter((_,i)=>i!==1).map((r,i)=>({...r,availability:i===0?'Unavailable':i===1?'Limited Availability':r.availability}))
  return {old:{rows:records,stamp:today},page:{meta:{last_updated:stale?'2000-01-01':today,results:{total:results.length,skip:0}},results}}
}

// Bind attribution and the ordered page manifest to the approved rows.
export async function verify(snapshot){
  const {stamp,rows,pages,id}=snapshot
  if(!Array.isArray(rows)||!rows.length||rows.length>25000||!Array.isArray(pages)||
     pages.length!==Math.ceil(rows.length/1000)||await hash([stamp,rows,pages])!==id)
    throw Error('Baseline integrity check failed')
  for(const [i,p] of pages.entries()){
    const offset=i*1000
    if(p.offset!==offset||p.count!==Math.min(1000,rows.length-offset)||
       p.url!==endpoint+(offset?'&skip='+offset:'')||!(/^[a-f0-9]{64}$/).test(p.digest))
      throw Error('Invalid baseline source page')
  }
}

// Describe a grouped change without arbitrarily pairing duplicate rows.
export function brief({before,after,tier}){
  const values=(rows,k)=>rows.map(r=>clean(r[k])||'unknown').sort()
  const delta=fields.slice(4).filter(k=>JSON.stringify(values(before,k))!==JSON.stringify(values(after,k)))
  const display=rows=>rows.map(r=>(clean(r.status)||'unknown')+' / '+(clean(r.availability)||'unknown')).sort().join(', ')
  const summary=!after.length||!before.length||delta.some(k=>['status','availability'].includes(k))
    ?(display(before)||'not previously listed')+' → '+(display(after)||'missing · verify')
    :delta.length?delta.map(k=>k+' · '+values(before,k).join(', ')+' → '+values(after,k).join(', ')).join(' · ')
    :'Row combinations changed · inspect all records'
  const review=['Check affected package and supplier against the source before escalating.',
    'Look for a renamed presentation or identifier. Do not infer recovery.',
    'Verify the changed fields and reporting date before updating the local baseline.'][tier]
  return {summary,review,delta}
}


export function availabilitySummary(rows){
  const names=['Available','Limited','Unavailable','Other / unknown']
  const totals=[0,0,0,0]
  for(const row of rows){
    if(clean(row.status)!=='Current')continue
    const label=clean(row.availability).toLowerCase()
    const bucket=['available','limited','unavailable'].findIndex(key=>label.startsWith(key))
    totals[bucket<0?3:bucket]++
  }
  return names.map((name,i)=>({name,count:totals[i]}))
}
export function recovery(message){
  if(message.includes('429'))return 'Rate limited. Wait before checking again.'
  if(message.includes('outside'))return 'Check the source date and your clock. Wait for a fresh feed.'
  if(/baseline/i.test(message))return 'Inspect the saved baseline before trying again.'
  return 'Check connectivity and retry. If direct browser access fails, use the local server in the README.'
}
