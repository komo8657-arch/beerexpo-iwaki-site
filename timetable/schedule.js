// Calendar and service data use local civil time in Japan.
const stamp=(date,t)=>Date.parse(date+'T'+t+'+09:00')
const dayMs=86400000
export function timeline(days,slots){
 const dates=days.map(d=>({
  midnight:stamp(d.date,'00:00'),open:stamp(d.date,d.open),
  close:stamp(d.date,d.close),cutoff:stamp(d.date,d.cutoff)
 }))
 const intervals=new Map()
 for(const s of slots){
  const date=days[s.d].date
  const start=Math.max(stamp(date,s.start),dates[s.d].open)
  const end=Math.min(stamp(date,s.end),dates[s.d].cutoff,dates[s.d].close)
  if(!(start<end))throw Error('提供予定の範囲を確認してください')
  intervals.set(s,{start,end})
 }
 const period=s=>intervals.get(s)
 const ordered=[...slots].sort((a,b)=>period(a).start-period(b).start||a.lane.id-b.lane.id)
 const bands=dates.flatMap((_,d)=>{
  const rows=ordered.filter(s=>s.d===d)
  const points=[...new Set(rows.flatMap(s=>Object.values(period(s))))].sort((a,b)=>a-b)
  return points.map((start,i)=>({d,start,end:points[i+1],rows:rows.filter(s=>period(s).start<=start&&start<period(s).end)})).filter(b=>b.rows.length)
 })
 const edges=[...new Set([...dates.flatMap(d=>[...Object.values(d),d.midnight+dayMs]),...bands.flatMap(b=>[b.start,b.end]),...slots.filter(s=>s.soldAt).map(s=>stamp(days[s.d].date,s.soldAt))])].sort((a,b)=>a-b)
 function at(ms){
  const today=dates.findIndex(d=>ms>=d.midnight&&ms<d.midnight+dayMs)
  const here=dates[today]
  const before=ms<dates[0].midnight
  const after=ms>=dates.at(-1).close
  const stopped=s=>s.state==='提供中止'||s.state==='売り切れ'&&(!s.soldAt||ms>=stamp(days[s.d].date,s.soldAt))
  const currentBand=bands.find(b=>b.start<=ms&&ms<b.end)
  const unavailable=currentBand?.rows.every(stopped)??false
  const active=unavailable?undefined:currentBand
  const upcoming=bands.find(b=>b.start>ms)
  const phase=before?'before':after?'after':!here?'waiting':ms<here.open?'preopen':
   ms>=here.close?'closed':unavailable?'unavailable':active?'active':upcoming?.d!==today?'ended':
   bands.some(b=>b.d===today&&b.end<=ms)?'gap':'waiting'
  const status=s=>stopped(s)?'stopped':ms>=period(s).end?'past':ms>=period(s).start?'now':'future'
  const next=s=>s.d===today&&!stopped(s)&&ordered.find(x=>x.lane.id===s.lane.id&&period(x).start>ms)===s
  const focus=[active,upcoming,bands.at(-1)].find(b=>b?.rows.some(s=>!stopped(s)))?.rows.find(s=>!stopped(s))
  return {today,phase,status,next,focus,before,active,currentBand,upcoming,ms,edge:edges.find(x=>x>ms)}
 }
 return {at,bands,period}
}

// Wake at a boundary; check for clock jumps at most once per minute.
export function observe(schedule,render){
 let handle,previous
 function tick(){
  clearTimeout(handle)
  const state=schedule.at(Date.now())
  if(!previous||state.edge!==previous.edge)render(state)
  previous=state
  handle=setTimeout(tick,Math.max(1,Math.min(60000,(state.edge??Infinity)-Date.now())))
 }
 function resume(){if(!document.hidden)tick()}
 window.addEventListener('pageshow',tick)
 window.addEventListener('focus',resume)
 document.addEventListener('visibilitychange',resume)
 document.addEventListener('resume',resume)
 tick()
 return ()=>{clearTimeout(handle);window.removeEventListener('pageshow',tick);window.removeEventListener('focus',resume);document.removeEventListener('visibilitychange',resume);document.removeEventListener('resume',resume)}
}
