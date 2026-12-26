import test from 'node:test'
import assert from 'node:assert/strict'
import {collect,fixture,rank,profiles,checkDate} from './engine.mjs'
const day='2026-12-21'
const get=p=>collect(async()=>p,day,()=>{})
test('stale, future and impossible dates fail closed',()=>{
  for(const d of ['2026-12-13','2026-12-22','2026-02-30'])assert.throws(()=>checkDate(d,day))
  checkDate('2026-12-14',day)
})
test('partial pages and malformed rows fail',async()=>{
  const {page}=fixture(day)
  page.meta.results.total++
  await assert.rejects(get(page),/Incomplete/)
  page.meta.results.total--
  delete page.results[0].status
  await assert.rejects(get(page),/status/)
})
test('more unavailable, missing, other edits',async()=>{
  const {old,page}=fixture(day)
  const data=await get(page)
  assert.deepEqual(rank(old,data,profiles(data.rows)).map(c=>c.tier),[0,1,2])
  assert.deepEqual(rank(null,data,[]),[])
  assert.throws(()=>rank({...old,stamp:'2026-12-22'},data,[]))
})
test('duplicate records retained and order ignored',()=>{
  const {old}=fixture(day)
  const copy={...old,rows:[...old.rows].reverse()}
  assert.deepEqual(rank(old,copy,[]),[])
  copy.rows.push(old.rows[0])
  assert.equal(rank(old,copy,[])[0].after.length,2)
})
test('nearest profiles include at most three other names',()=>{
  for(const p of profiles(fixture(day).old.rows)){
    assert.equal(p.peers.length,3)
    assert.ok(p.peers.every(q=>q.name!==p.name))
  }
})


import {availabilitySummary,recovery} from './engine.mjs'
test('listing status and reported availability stay separate',()=>{
  const rows=['Available','Unavailable, 45 days',' Limited Availability ','','Other'].map(availability=>({status:'Current',availability}))
  rows.push({status:'Resolved',availability:'Available'})
  assert.deepEqual(availabilitySummary(rows).map(x=>x.count),[1,1,1,2])
})
test('a stale feed and a rate limit require different recovery',()=>{
  assert.match(recovery('FDA HTTP 429'),/Wait/)
  assert.match(recovery('Feed outside 0–7 day window'),/clock/)
})
