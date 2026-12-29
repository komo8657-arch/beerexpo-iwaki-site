import {publicAlerts,alertMarkup} from '../src/js/alerts.js'
import {inspect,decide} from '../src/js/event-policy.js'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

// Only the trusted build operator provides this file, outside the project.
export function salesBuild(data,root,now=Date.now()){
  const file=process.env.EVENT_RELEASE_FILE
  let record={}
  if(file){
    const rel=path.relative(fs.realpathSync(root),fs.realpathSync(file))
    if(!rel.startsWith('..'+path.sep)) throw Error('確認資料は制作ツリー外に配置')
    record=JSON.parse(fs.readFileSync(file,'utf8'))
  }
  const ctx={...record,now,releaseCheck:Boolean(file)}
  const {errors}=inspect(data,ctx)
  if(errors.length) throw Error('info.json: '+errors.join(' / '))
  if(!file&&(!data.salesHold||data.tickets.length||data.alerts.length))
    throw Error('通常ビルドは全体停止・券と告知なしに限定')
  const {event,revision,schemaVersion,updatedAt,validUntil}=data
  const live=['upcoming','live'].includes(event.status)
  const first=event.days.map(d=>d.date).sort()[0]
  const close=Math.max(...event.days.map(d=>Date.parse(d.close)),0)
  const rows=data.tickets.filter(t=>t.status!=='hidden').map(t=>{
    const {label,kind,day}=t
    const item={label,kind,day}
    if(data.emergencyStop||data.salesHold||t.hold||data.entryStops.some(d=>!day||d===day))
      return {...item,state:'paused'}
    if(['soldOut','closed'].includes(t.status)) return {...item,state:t.status}
    if(!t.approved) return {...item,state:'unknown'}
    const start=Date.parse(t.start)
    const end=Math.min(close,Date.parse(t.end),kind==='advance'?Date.parse((day??first)+'T00:00:00+09:00'):Infinity)
    if(Math.max(start,now)>=end) return {...item,state:'closed'}
    if(kind==='onsite'&&event.status==='upcoming')
      return {...item,state:'planned',start,end}
    // Preflight the earliest possible trading instant. Never extend the E-4 window.
    if(!decide(data,t.id,{...ctx,now:Math.max(start,now)}).allowed)
      return {...item,state:'paused'}
    const {yen,units,payments,terms,exchange,refund,cancel,url,place}=t
    return {...item,state:'window',start,end,yen,units,payments,terms,exchange,refund,cancel,url,place}
  })
  const paused=data.emergencyStop||data.salesHold
  const panel=live&&(rows.length||data.emergencyStop)
  const alerts=publicAlerts(data)
  const json=JSON.stringify({...(alerts.length?{alerts}:{}),schemaVersion,revision,event,updatedAt,validUntil,close,paused,rows:live?rows:[]})
  const digest=createHash('sha256').update(json).digest('hex')
  const message=event.status==='ended'?'':event.status==='preparing'?'次回開催に向けて準備中です。':
    ['cancelled','postponed'].includes(event.status)?(event.status==='cancelled'?'開催中止':'開催延期')+'のため、販売を停止しています。':
    data.emergencyStop?'緊急のため販売を停止しています。':rows.length&&paused?'販売を一時停止しています。':
    panel?'販売状況の確認にはJavaScriptが必要です。':'チケット情報は発表前です。'
  const banner=alerts.length?'<aside class="festival-alerts" aria-label="開催に関する重要告知" aria-live="polite" data-alerts="'+digest+'" data-revision="'+revision+'">'+alertMarkup(alerts,now)+'</aside>':''
  return {...(banner?{banner}:{}),json:file||panel?json:null,slot:message?
    '<div class="sales-panel" role="status" aria-live="polite" aria-atomic="true"'+
    (panel?' data-sales="'+digest+'" data-revision="'+revision+'"':'')+'>'+message+'</div>':''}
}
