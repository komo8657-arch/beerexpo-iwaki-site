// Pure policy. The approval snapshot and URL list must come from outside info.json.
const text = v => typeof v === 'string' && v.trim() !== '' && !/[<>\u0000-\u001f]/.test(v)
const positive = v => Number.isSafeInteger(v) && v > 0
const id = v => v!=='all' && text(v) && /^[a-z0-9_-]+$/.test(v)
const local = v => text(v) && /^\/(?!\/)[a-zA-Z0-9_./-]+$/.test(v) && !v.includes('..')
const date = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v
const jst = v => typeof v === 'string' && date(v.slice(0,10)) &&
  /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d:[0-5]\d\+09:00$/.test(v)
const today = now => new Date(now + 32400000).toISOString().slice(0,10)
const enabled = t => t.approved === true
const closed = ['ended','postponed','cancelled','preparing','announced']
const legacyValues = {
  "event_name": "ビア博いわき 2026",
  "event_name_en": "BEER EXPO IWAKI 2026",
  "catchphrase": "140種類以上のクラフトビール<br>60ブルワリーのビールを取り扱う<br>タイムテーブル型ビアフェス",
  "subcatchphrase": "時間ごとに提供ビールが変わる、新しいスタイルのクラフトビールイベント",
  "date_short": "2026年5月29日（金）・30日（土）・31日（日）",
  "date_html": "2026年5月29日（金）<br>30日（土）・31日（日）",
  "time_html": "29日（金） 17:00 - 20:00<br>30日（土） 12:00 - 20:00<br>31日（日） 12:00 - 19:00",
  "venue_name": "平中央公園",
  "venue_address": "福島県いわき市平字三崎1",
  "fee_html": "2026年分は販売終了",
  "organizer": "ビア博いわき実行委員会"
}
const legacy = 'event_name event_name_en catchphrase subcatchphrase date_short date_html time_html venue_name venue_address fee_html organizer'.split(' ')

function allowed(url, list) {
  if (!text(url) || !Array.isArray(list) || !list.includes(url)) return false
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && u.href === url && !u.username && !u.password &&
      !u.port && !u.search && !u.hash && /^\/[a-zA-Z0-9_-][a-zA-Z0-9_/-]*$/.test(u.pathname)
  } catch { return false }
}

export function inspect(data, ctx = {}) {
  try { return validate(data,ctx) }
  catch { return {errors:['info：入力または前版の型を確認'],warnings:[],review:[]} }
}

function validate(data,ctx) {
  const errors = [], warnings = [], review = ['画像内の年度・時刻と料金、販売元の在庫・規約・承認記録を目視照合']
  const result = {errors,warnings,review,identityBlocks:[]}
  const check = (ok,path,msg) => { if (!ok) errors.push(path+'：'+msg) }
  function shape(obj, path, keys, optional = []) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      errors.push(path+'：オブジェクト必須')
      return false
    }
    const required = keys.split(' ')
    for (const k of required) check(Object.hasOwn(obj,k),path+'.'+k,'必須項目なし')
    for (const k of Object.keys(obj)) check(required.includes(k)||optional.includes(k),path+'.'+k,'未知の項目')
    return true
  }
  if (!shape(data,'info','entryStops schemaVersion revision updatedAt validUntil event salesHold emergencyStop tickets alerts',legacy)) return result
  const {event:e,tickets,alerts,updatedAt,validUntil,revision,schemaVersion} = data
  if (!shape(e,'event','year name status days venue participation agePolicy admission organizer contact ogImage')) return result
  const {year,days,status} = e
  check(schemaVersion === 3,'schemaVersion','形式版3が必要')
  check(positive(revision),'revision','正整数が必要')
  check(Number.isInteger(year) && year>=1000 && year<=9999,'event.year','4桁の年が必要')
  check(jst(updatedAt),'updatedAt','実在するJST日時が必要')
  check(validUntil===null || (jst(validUntil)&&validUntil>updatedAt),'validUntil','更新より後のJST日時が必要')
  check(typeof data.salesHold==='boolean' && typeof data.emergencyStop==='boolean','salesHold/emergencyStop','真偽値必須')
  check([...closed,'upcoming','live'].includes(status),'event.status','未知の開催状態')
  check(text(e.name)&&text(e.organizer)&&local(e.contact),'event.name/organizer/contact','名称・主催者・内部窓口必須')
  check(e.ogImage===null||local(e.ogImage)&&/\.(jpg|png|webp)$/.test(e.ogImage),'event.ogImage','公開画像パス必須')
  for (const v of [e.name,e.ogImage,e.venue?.name,e.participation,e.agePolicy]) {
    if (typeof v==='string') check(!(v.match(/(?:19|20)\d{2}(?=年|\D|$)/g)||[]).some(y=>+y!==year),'event','別年度表記を確認')
  }
  if (e.venue!==null && shape(e.venue,'event.venue','name address')) check(text(e.venue.name)&&text(e.venue.address),'event.venue','会場名と住所必須')
  for(const k of ['participation','agePolicy']) check(e[k]===null||text(e[k]),'event.'+k,'文字列またはnull')
  if(shape(e.admission,'event.admission','kind yen note')){
    const {kind,yen,note}=e.admission
    check((note===null||text(note))&&((kind==='unknown'&&yen===null)||(kind==='free'&&yen===0)||(kind==='paid'&&positive(yen))),'event.admission','区分と金額を一致させる')
  }
  if (![days,tickets,alerts].every(Array.isArray)) {errors.push('event.days/tickets/alerts：配列必須');return result}
  // A legacy snapshot must be complete. New editions may omit the entire group.
  if (legacy.some(k=>Object.hasOwn(data,k))) {
    check(year===2026&&status==='ended','legacy','旧キーは2026終了版専用。移行時は旧11項目を一括で外す')
    for(const k of legacy) check(data[k]===legacyValues[k],k,'2026互換値と相違')
    check(data.event_name===e.name&&data.venue_name===e.venue?.name&&data.venue_address===e.venue?.address&&data.organizer===e.organizer,'legacy','正本との不一致')
    if(days.every(d=>date(d?.date)&&jst(d.open)&&jst(d.alcoholEnd))){
      const label=d=>Number(d.date.slice(8))+'日（'+'日月火水木金土'[new Date(d.date).getUTCDay()]+'）'
      const dates=days.map((d,i)=>(i?'':year+'年'+Number(d.date.slice(5,7))+'月')+label(d)).join('・')
      check(dates===data.date_short&&days.every(d=>d.date.slice(5,7)===days[0].date.slice(5,7)),'legacy','旧日程と異なる場合は旧11項目を外す')
      // The legacy endpoint describes last service, never closing time.
      const hours=days.map(d=>label(d)+' '+d.open.slice(11,16)+' - '+d.alcoholEnd.slice(11,16)).join('<br>')
      check(hours===data.time_html,'time_html','開場・酒類提供終了と不一致。移行時は旧11項目を一括で外す')
    } else check(false,'legacy','互換版の日付・開場・酒類提供終了が不正')
    warnings.push('旧11項目は2026互換用。HTML反映はeventのみ')
  }
  const byDay=new Map(), ids=new Set(), alertIds=new Set()
  for(const [i,d] of days.entries()){
    const p='event.days['+i+']'
    if(!shape(d,p,'date open close alcoholEnd lastEntry')) continue
    check(date(d.date)&&d.date.startsWith(year+'-')&&!byDay.has(d.date),p+'.date','同年度の重複しない実在日が必要')
    byDay.set(d.date,d)
    if (closed.includes(status)&&[d.open,d.close,d.alcoholEnd,d.lastEntry].every(v=>v===null)) continue
    for (const k of ['open','close','alcoholEnd','lastEntry']){
      if(k==='lastEntry'&&d[k]===null) continue
      check(jst(d[k])&&d[k].startsWith(d.date+'T'),p+'.'+k,'同日JST日時必須')
    }
    check(d.open<d.close&&d.open<=d.alcoholEnd&&d.alcoholEnd<=d.close&&
      (d.lastEntry===null||(d.open<=d.lastEntry&&d.lastEntry<=d.close)),p,'開閉場・提供終了・最終入場の順序不正')
  }
  const products=new Set()
  check(Array.isArray(data.entryStops)&&data.entryStops.every(day=>byDay.has(day))&&new Set(data.entryStops).size===data.entryStops.length,'entryStops','停止日は開催日を一意に指定')
  const first=[...byDay.keys()].sort()[0]
  if (['upcoming','live'].includes(status)) check(days.length>0,'event.days','開催日の指定が必要')
  for(const [i,t] of tickets.entries()){
    const p='tickets['+i+']'
    if(!shape(t,p,'productId id kind label scope day status start end yen units channel url place payments exchange terms cancel refund approved hold')) continue
    check(id(t.id)&&!ids.has(t.id),p+'.id','一意な券ID必須')
    check(id(t.productId)&&!products.has(t.productId),p+'.productId','年度内固定の販売単位ID必須・重複不可')
    products.add(t.productId)
    ids.add(t.id)
    check(['advance','onsite'].includes(t.kind)&&text(t.label),p+'.kind/label','券区分と名称必須')
    check(['hidden','scheduled','selling','paused','soldOut','closed'].includes(t.status),p+'.status','未知の販売状態')
    check(typeof t.approved==='boolean'&&typeof t.hold==='boolean',p+'.approved/hold','真偽値必須')
    const d=byDay.get(t.day??first)
    check(d&&((t.scope==='date'&&byDay.has(t.day))||(t.scope==='all'&&t.day===null&&t.kind==='advance')),p+'.day','対象日不明または全日券区分不正')
    const active=['selling','scheduled'].includes(t.status)
    check(t.status!=='selling'||t.approved===true,p+'.approved','販売中は要承認')
    check(t.status!=='paused'||t.hold===true,p+'.hold','停止の保持が必要')
    if(enabled(t)){
      check(active&&!closed.includes(status)&&!data.salesHold&&!data.emergencyStop&&!t.hold,p+'.approved','停止・完売・開催状態と矛盾')
      check(e.venue&&text(e.agePolicy)&&text(e.participation)&&e.admission?.kind!=='unknown',p,'参加・年齢・入場条件未確定')
      check(jst(validUntil)&&validUntil>t.start,'validUntil','販売開始後の期限必須')
      if(Number.isFinite(ctx.now)){
        check(ctx.now<Date.parse(validUntil),'validUntil','有効期限切れ')
        if(ctx.now>=Date.parse(t.end)) warnings.push(p+'.end：販売終了、次回更新で承認を解除')
      }
    }
    if(active||t.start!==null||t.end!==null){
      check(jst(t.start)&&jst(t.end)&&t.start<t.end,p+'.start/end','JST販売期間が不正')
      check(jst(t.start)&&jst(t.end)&&t.start.startsWith(year+'-')&&t.end.startsWith(year+'-'),p+'.start/end','開催年度内の販売期間が必要')
      check(d&&jst(d.open)&&jst(d.close)&&(t.kind==='advance'?t.end<=d.open:t.start>=d.open&&t.end<=d.close),p+'.end','対象日の販売可能範囲外')
    }
    for(const k of ['yen','units']) check((!active&&t[k]===null)||positive(t[k]),p+'.'+k,'正整数必須')
    check(['online','counter'].includes(t.channel),p+'.channel','販売方法不明')
    check(t.url===null?(!active||t.channel==='counter'):t.channel==='online'&&allowed(t.url,ctx===historical?[t.url]:ctx.urls),p+'.url','承認済み商品HTTPS完全一致が必要')
    check(t.place===null?(!active||t.channel==='online'):text(t.place),p+'.place','窓口の場所必須')
    check(Array.isArray(t.payments)&&(!active||t.payments.length>0)&&t.payments.every(text),p+'.payments','決済手段不正')
    for (const k of ['exchange','terms','cancel','refund']) check((!active&&t[k]===null)||text(t[k]),p+'.'+k,'販売条件が必要')
  }
  for(const [i,a] of alerts.entries()){
    const p='alerts['+i+']'
    const options=['year','title','updatedAt','day','action']
    if(!shape(a,p,'id level message start end link stopTargets',options)) continue
    check(id(a.id)&&!alertIds.has(a.id)&&['emergency','important','notice'].includes(a.level),p,'告知ID重複または区分不正')
    alertIds.add(a.id)
    const modern=options.some(k=>Object.hasOwn(a,k))
    if(modern){
      check(a.year===year,p+'.year','開催年度不一致')
      check(text(a.title)&&a.title.length<=80,p+'.title','見出しは80文字以内のテキスト')
      check(jst(a.updatedAt)&&a.updatedAt<=updatedAt&&a.updatedAt<a.end,p+'.updatedAt','更新日時が不正')
      check(['info','stop','weather','soldOut','restriction','cancelled','postponed'].includes(a.action),p+'.action','告知種別不明')
      check(a.day===undefined||a.day===null||byDay.has(a.day),p+'.day','対象開催日が存在しません')
      check(a.start?.startsWith(year+'-')&&a.end?.startsWith(year+'-'),p+'.start/end','開催年度内を指定')
    }
    check(text(a.message)&&a.message.length<=600,p+'.message','本文は600文字以内のテキスト')
    const internal=a.link==='/'||local(a.link)&&/^[a-zA-Z0-9_/-]+(?:\.html)?$/.test(a.link)
    check(a.link===null||internal||ctx===historical&&local(a.link),p+'.link','サイト内ページのみ指定可能')
    check(jst(a.start)&&jst(a.end)&&a.start<a.end,p+'.start/end','告知期間不正')
    if(Date.parse(a.end)<=ctx.now) warnings.push(p+' 期限切れ告知')
    const targets=a.stopTargets
    if(!Array.isArray(targets)){check(false,p+'.stopTargets','停止対象は配列');continue}
    check(new Set(targets).size===targets.length,p+'.stopTargets','対象重複')
    if(a.level==='emergency'||modern&&a.action!=='info') check(targets.length>0,p+'.stopTargets','停止対象の明示が必要')
    if(a.action==='info') check(!targets.length,p+'.action','停止を伴う場合は停止種別を指定')
    if(['cancelled','postponed'].includes(a.action))
      check(status===a.action&&a.level==='emergency'&&targets.includes('all'),p+'.action','開催状態と全体停止を確認')
    if(a.action==='weather') check(a.level==='emergency'&&targets.includes('all')&&data.salesHold,p+'.action','荒天中断は緊急・全体販売停止が必要')
    if(a.action==='restriction') check(a.day&&targets.includes('day:'+a.day),p+'.day','制限日と日別停止が必要')
    for(const k of targets){
      const t=tickets.find(t=>t?.id===k)
      const matchesDay=!a.day||t?.scope==='all'||t?.day===a.day
      let held=t&&matchesDay&&t.hold&&!t.approved
      if(a.action==='soldOut') held=t&&matchesDay&&t.status==='soldOut'&&!t.approved
      else if(k==='all') held=data.emergencyStop&&tickets.every(t=>t?.hold&&!t.approved)
      else if(typeof k==='string'&&k.startsWith('day:')){
        const key=k.slice(4)
        held=byDay.has(key)&&(!a.day||key===a.day)&&data.entryStops.includes(key)
      }
      check(held,p+'.stopTargets','告知終了後も対象を停止すること')
    }
  }

  if(e.ogImage===null) warnings.push('OGP代替画像を確認')
  for(const [k,v] of Object.entries({tickets,alerts,venue:e.venue,admission:e.admission,name:e.name})){
    const str=JSON.stringify(v)
    if(/未定|仮値|ダミー|TODO|TBD|サンプル/i.test(str)|| (str.match(/(?:19|20)\d{2}年/g)||[]).some(y=>+y.slice(0,4)!==year))
      warnings.push(k+'：旧年度・仮値を確認')
  }
  if('year' in ctx) check(ctx.year===year,'year','対象年度不一致')
  if('revision' in ctx) check(ctx.revision===revision,'revision','対象版不一致')
  if(ctx===historical) return result
  if(ctx.previous?.event && year!==ctx.previous.event.year)
    check(year>ctx.previous.event.year&&status==='preparing'&&data.salesHold&&!tickets.length&&!alerts.length&&!days.length&&e.admission?.kind==='unknown'&&e.ogImage!==ctx.previous.event.ogImage,'event.year','年度切替は新画像・準備中・全停止・日程と全券と告知を空にする')
  if(errors.length) return result
  const prev=ctx.previous
  if(prev){
    const prior=validate(prev, historical)
    check(!prior.errors.length,'previous',prior.errors.join(' / '))
    check(revision>prev.revision&&updatedAt>prev.updatedAt,'revision','前版より版と更新日時を進める')
    if(errors.length) return result
    if(year===prev.event.year){
      if(['ended','cancelled'].includes(prev.event.status)) check(status===prev.event.status,'event.status','終了・中止から同年度再開不可')
      for(const t of tickets){
        const old=prev.tickets.find(o=>o.productId===t.productId)
        if(old&&old.yen!==t.yen) warnings.push(t.id+' 価格差を確認')
        if(old&&!['preparing','announced'].includes(prev.event.status)&&stopped(prev,old)&&!stopped(data,t)&&!enabled(t))
          errors.push(t.id+' 再承認なしの停止解除')
      }
    }
  }
  if(ctx.releaseCheck===true && !tickets.some(enabled)){
    check(ctx.year===year&&ctx.revision===revision&&same(ctx.approvedSnapshot,data),'release','公開対象年・版・確認済み原稿が必要')
    if(revision===1) check(!prev&&Array.isArray(ctx.history)&&!ctx.history.length&&year===2026&&status==='ended'&&data.salesHold&&!tickets.length,'release','初版は2026終了版のみ')
    else if(!errors.length) verifyRecord(data,ctx,check,result)
  }
  if(tickets.some(enabled)){
    check(ctx.year===year&&ctx.revision===revision&&Number.isFinite(ctx.now)&&ctx.now>=Date.parse(updatedAt),'context','対象年・版・現在時刻の確認必須')
    check(same(ctx.approvedSnapshot,data),'approval','承認版不一致')
    if(!errors.length) verifyRecord(data,ctx,check,result)
    if(Date.parse(validUntil)-ctx.now<=86400000) warnings.push('有効期限まで24時間以内')
  }
  return result
}

const historical=Object.freeze({})
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const target=t=>t.day??'all'
const entryBlocked=(d,t)=>d.entryStops.some(day=>t.scope==='all'||t.day===day)
const stopped=(d,t)=>d.salesHold||d.emergencyStop||closed.includes(d.event.status)||
  entryBlocked(d,t)||t.hold||['paused','soldOut','closed'].includes(t.status)

// Screening happens even for pending registrations. Recompute from confirmed
// history: neither a new label nor the age of a pending record clears a match.
const individualStop=t=>t.hold||['paused','soldOut','closed'].includes(t.status)
const overlaps=(a,b)=>a.kind===b.kind&&(a.scope==='all'||b.scope==='all'||a.day===b.day)
const destination=t=>t.url??t.place
// Test the last instant before a stop, not just the advance approval flag.
function tradingAt(p,t,now){
  return enabled(t)&&!stopped(p,t)&&Date.parse(p.updatedAt)<=now&&now<Date.parse(p.validUntil)&&
    Date.parse(t.start)<=now&&now<Date.parse(t.end)&&
    (t.kind==='advance'?today(now)<(t.day??p.event.days.map(x=>x.date).sort()[0]):
      p.event.status==='live'&&today(now)===t.day)
}
function auditIdentities(d,c,result){
  const editions=[...c.history,d].filter(p=>p.event.year===d.event.year)
  for(const t of d.tickets){
    if(individualStop(t)) continue
    const conflicts=new Map()
    let previous=null
    for(const p of editions){
      const old=p.tickets.find(o=>o.productId===t.productId)
      const unchanged=old&&old.kind===t.kind&&
        old.start===t.start&&old.end===t.end&&old.yen===t.yen&&old.units===t.units&&
        target(old)===target(t)&&old.channel===t.channel&&destination(old)===destination(t)
      for(const a of p.tickets){
        if(a.productId===t.productId||!individualStop(a)||!overlaps(a,t)) continue
        // Only an already independently trading product with unchanged terms
        // may continue. A prior unapproved registration is never sufficient.
        if(!(previous&&unchanged&&tradingAt(p,old,Date.parse(p.updatedAt))&&tradingAt(previous.p,previous.old,Date.parse(p.updatedAt)-1))) conflicts.set(a.productId,{a,revision:p.revision})
      }
      previous=unchanged?{p,old}:null
    }
    for(const {a,revision} of conflicts.values()){
      const records=Array.isArray(c.identityReviews)?c.identityReviews.filter(r=>
        r?.source===a.productId&&r.product===t.productId):[]
      const r=records[0]
      const verified=records.length===1&&r.year===d.event.year&&r.revision===d.revision&&
        r.sourceRevision===revision&&r.sourceDay===target(a)&&r.day===target(t)&&
        r.kind===t.kind&&r.destination===destination(t)&&r.price===t.yen&&text(r.evidence)
      const order=c.permit?.orders?.find(o=>o.productId===t.productId)
      const resume=Array.isArray(order?.relatedResumes)?
        order.relatedResumes.find(v=>v.source===a.productId):order?.resume
      const clear=verified&&(r.decision==='distinct'||(r.decision==='same'&&
        resume?.source===a.productId&&resume.productId===t.productId&&
        resume.day===target(t)&&resume.revision===d.revision&&
        resume.stopRevision===revision&&text(resume.evidence)))
      if(clear) continue
      const message=t.id+'：停止商品 '+a.productId+' との同一性未確認（対象版の別商品確認または再開承認が必要）'
      if(enabled(t)){
        result.identityBlocks.push({id:t.id,message})
        result.errors.push(message)
      }else result.warnings.push(message)
    }
  }
}

// Private, append-only sequence of confirmed editions. Never infer approval from a candidate.
function verifyRecord(d,c,check,result){
  const {history,permit}=c
  if(!c.previous||!Array.isArray(history)||!history.length||!same(history.at(-1),c.previous)||
    history.length!==d.revision-1){
    check(false,'history','確認履歴欠落または前版不一致')
    return
  }
  if(d.tickets.some(enabled)&&(!permit||permit.year!==d.event.year||permit.revision!==d.revision||
    !text(permit.reference)||!Array.isArray(permit.orders))){
    check(false,'permit','独立した承認資料が必要')
    return
  }
  for(const [i,p] of history.entries()){
    if(p.revision!==i+1||validate(p,historical).errors.length||
       (i&&(history[i-1].updatedAt>=p.updatedAt||history[i-1].event.year>p.event.year))||
       p.event.year>d.event.year||p.event.year===d.event.year&&['ended','cancelled'].includes(p.event.status)&&p.event.status!==d.event.status){
      check(false,'history','過去版の形式・順序・年度または終了状態不正')
      return
    }
  }
  auditIdentities(d,c,result)
  const sales=d.tickets.filter(enabled)
  if(!sales.length) return
  check(permit.orders.length===sales.length,'permit','対象数不一致')
  for(const t of sales){
    const r=permit.orders.find(o=>o.productId===t.productId)
    check(r&&r.day===target(t)&&r.price===t.yen&&r.units===t.units&&r.from===t.start&&r.until===t.end&&
      r.destination===(t.url??t.place)&&r.channel===t.channel&&r.kind===t.kind,t.id,'商品承認条件不一致')
    let stop=0, registered=false
    for(const p of history){
      if(p.event.year!==d.event.year) continue
      const old=p.tickets.find(o=>o.productId===t.productId)
      if(old) check(target(old)===target(t)&&old.kind===t.kind,t.id,'商品識別子の転用')
      for(const other of p.tickets){
        if(other.productId!==t.productId&&(other.id===t.id||t.url&&other.url===t.url))
          check(false,t.id,'固定商品識別子の不一致')
      }
      // An absent SKU must never clear earlier stops. A new SKU needs prior registration.
      if(old) registered=true
      if(p.emergencyStop||entryBlocked(p,t)||p.event.status==='postponed'||
        (p.salesHold&&!['preparing','announced'].includes(p.event.status))||
        (old&&(old.hold||['paused','soldOut','closed'].includes(old.status)))) stop=p.revision
    }
    check(registered,t.id,'固定商品識別子の事前登録なし')
    // Conservative: a fresh release reference is required on every later sale edition.
    if(stop) check(r?.resume?.stopRevision===stop&&r.resume.revision===d.revision&&
      r.resume.day===target(t)&&r.resume.productId===t.productId&&text(r.resume.evidence),t.id,'停止履歴に対する再承認が必要')
  }
}
export function decide(data, ticketId, ctx={}) {
  const deny = reason => ({allowed:false,reason})
  try {
    const {errors,identityBlocks=[]}=inspect(data,ctx)
    const general=errors.filter(msg=>!identityBlocks.some(b=>b.message===msg))
    if(general.length) return deny(general.join(' / '))
    const unresolved=identityBlocks.find(b=>b.id===ticketId)
    if(unresolved) return deny(unresolved.message)
    if(closed.includes(data.event.status)) return deny(data.event.status)
    if(data.emergencyStop||data.salesHold) return deny('全体停止')
    const t=data.tickets.find(x=>x.id===ticketId)
    if(!t||t.hold||!enabled(t)) return deny(t?.status==='soldOut'?'完売':'未承認または停止')
    if(entryBlocked(data,t)) return deny('日別入場停止')
    if(t.kind==='advance'&&today(ctx.now)>=(t.day??data.event.days.map(d=>d.date).sort()[0])) return deny('前売対象日到達')
    if(ctx.now<Date.parse(t.start)||ctx.now>=Date.parse(t.end)) return deny('期間外')
    if(t.kind==='onsite'&&(data.event.status!=='live'||today(ctx.now)!==t.day)) return deny('当日開催中ではない')
    return {allowed:true,reason:'承認済み・期間内',channel:t.channel,url:t.url}
  } catch { return deny('データ形式異常') }
}
