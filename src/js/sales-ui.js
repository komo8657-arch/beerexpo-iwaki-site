import {alertMarkup} from './alerts.js'
const failure='販売情報を確認できません。ページを再読み込みしてください。'
const format=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
function status(t,now){
  if(t.state==='planned') return now>=t.end?'販売終了':now<t.start?'販売予定　'+format.format(t.start)+'（日本時間）から':'販売状況を確認中です'
  if(t.state!=='window') return {paused:'販売停止',soldOut:'完売',closed:'販売終了',unknown:'詳細発表前'}[t.state]
  if(now>=t.end) return '販売終了'
  if(now<t.start) return '販売開始前　'+format.format(t.start)+'（日本時間）から'
  return '販売中'
}

async function read(panel,signal){
  const r=await fetch('/data/info.json',{signal,cache:'no-store',redirect:'error',credentials:'omit'})
  if(!r.ok) throw Error()
  const raw=await r.arrayBuffer()
  const hash=await crypto.subtle.digest('SHA-256',raw)
  if(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')!==(panel.dataset.sales??panel.dataset.alerts)) throw Error()
  const d=JSON.parse(new TextDecoder().decode(raw))
  if(d.schemaVersion!==3||String(d.revision)!==panel.dataset.revision) throw Error()
  return d
}

function add(root,tag,text,cls=''){
  const el=document.createElement(tag)
  el.textContent=text
  el.className=cls
  root.append(el)
  return el
}

export function initSales(){
  const panel=document.querySelector('[data-sales]')
  const banner=document.querySelector('[data-alerts]')
  if(!panel&&!banner) return
  const unavailable=()=>{
    if(panel) panel.textContent=failure
    if(banner){
      const warning=document.createElement('p')
      warning.className='alert-unverified'
      warning.textContent='最新の告知を確認できません。ページを再読み込みしてください。'
      banner.replaceChildren(warning)
    }
  }
  const detail=document.body.classList.contains('page-ticket')
  let pending,timer,expiry
  // Expire already displayed notices even while revalidation is pending.
  function prune(){
    clearTimeout(expiry)
    if(!banner) return
    const now=Date.now()
    let next=Infinity
    for(const node of banner.querySelectorAll('[data-until]')){
      const end=Number(node.dataset.until)
      if(!(end>now)) node.closest('article').remove()
      else next=Math.min(next,end)
    }
    if(Number.isFinite(next)) expiry=setTimeout(prune,Math.min(2147483647,next-now))
  }
  function clear(){
    clearTimeout(timer)
    pending?.abort()
    if(panel) panel.textContent='販売状況を確認しています。'
  }
  async function refresh(index){
    clear()
    const op=pending=new AbortController()
    prune()
    const watchdog=setTimeout(()=>{
      if(op===pending&&!op.signal.aborted){op.abort();unavailable()}
    },8000)
    try{
      if(panel&&banner&&(panel.dataset.sales!==banner.dataset.alerts||panel.dataset.revision!==banner.dataset.revision)) throw Error()
      const d=await read(panel??banner,op.signal)
      if(op!==pending||op.signal.aborted||document.hidden) return
      const now=Date.now(),until=d.validUntil===null?Infinity:Date.parse(d.validUntil)
      if(!Number.isFinite(now)||now<Date.parse(d.updatedAt)) throw Error()
      const changes=[]
      if(banner){
        const markup=alertMarkup(d.alerts,now)
        if(banner.innerHTML!==markup) banner.innerHTML=markup
        prune()
        for(const a of d.alerts) changes.push(Date.parse(a.start),Date.parse(a.end))
      }
      if(panel) changes.push(d.close,until,...d.rows.flatMap(t=>[t.start,t.end]))
      const next=Math.min(...changes.filter(n=>n>now))
      if(Number.isFinite(next)) timer=setTimeout(()=>refresh(),Math.min(2147483647,Math.max(1,next-Date.now())))
      if(!panel) return
      if(now>=until){panel.textContent=failure;return}
      if(now>=d.close){panel.textContent='開催・販売は終了しました。';return}
      panel.replaceChildren()
      if(d.paused) add(panel,'strong','現在、チケット販売を停止しています。')
      d.rows.forEach((t,i)=>{
        const card=add(panel,'div','',detail?'step-card':'sales-summary')
        const title=(t.kind==='advance'?'前売券':'当日券')+'　'+(t.day?t.day.slice(5).replace('-','/'):'全日')+'　'+t.label
        const state=status(t,now)
        add(card,'strong',title+'　'+state)
        if(!detail||state!=='販売中'||d.paused) return
        add(card,'p',t.yen.toLocaleString('ja-JP')+'円（'+t.units+'枚）　'+(t.place?'販売場所：'+t.place:'オンライン販売'))
        add(card,'p','決済：'+t.payments.join('・')+'　引換：'+t.exchange+'　'+t.terms)
        add(card,'p','キャンセル：'+t.cancel+'　返金：'+t.refund)
        if(!t.url) return
        const b=add(card,'button','購入先へ進む','btn btn-secondary')
        b.type='button'
        b.setAttribute('aria-label',title+'の購入先へ進む')
        b.onclick=()=>{if(panel.contains(b)) refresh(i)}
        if(i===index){
          b.focus({preventScroll:true})
          const at=Date.now()
          if(at>=Date.parse(d.updatedAt)&&at<until&&at<d.close&&status(t,at)==='販売中'&&!document.hidden)
          {
            const link=document.createElement('a')
            link.href=t.url
            link.target='_self'
            link.rel='noopener noreferrer'
            link.click()
          }
        }
      })
      if(!detail){
        const link=add(panel,'a','チケットの詳細を確認')
        link.href='/ticket/'
      }
    }catch{if(op===pending)unavailable()}
    finally{clearTimeout(watchdog)}
  }
  const suspend=()=>{clearTimeout(expiry);clear();banner?.replaceChildren()}
  window.addEventListener('pagehide',suspend)
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():refresh())
  refresh()
}
