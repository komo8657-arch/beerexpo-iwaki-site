import {readVersion} from './loader.js'
export function updates(root,doc,apply){
 const bar=document.createElement('div')
 bar.id='service-bar'
 bar.innerHTML='<div class="ops-line"><time></time><details id="service-guide"><summary>提供案内</summary><p>掲載内容は提供予定です。売り切れや当日の状況により、提供銘柄が変更となる場合があります。最新の提供状況は会場にてご確認ください。</p></details><button id="check-now" type="button">更新確認</button></div><p id="update-note" role="status"></p>'
 const when=bar.querySelector('time'),note=bar.querySelector('#update-note'),btn=bar.querySelector('button')
 let last=doc.sequence,hash=root.dataset.digest,seen=last,pending=false,busy=false,seenHash=hash
 function stamp(d){
  when.dateTime=d.updatedAt
  when.textContent='更新 '+new Intl.DateTimeFormat('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Tokyo'}).format(new Date(d.updatedAt))
 }
 stamp(doc)
 const alert='情報が古い可能性があります。最新の状況は会場でご確認ください。'
 async function check(manual){
  if(busy){pending=pending||manual;return}
  if(!manual&&document.hidden)return
  busy=true;btn.setAttribute('aria-busy','true')
  try{
   const r=await fetch('/boards/latest.json',{cache:'no-store',mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(6000)})
   if(!r.ok)throw Error()
   const info=await r.json()
   if(info.year!==doc.year||!Number.isSafeInteger(info.sequence)||info.sequence<seen||info.sequence===seen&&info.hash!==seenHash||!/^[a-f0-9]{64}$/.test(info.hash)||info.url!=='/boards/'+info.hash+'.json')throw Error()
   seen=info.sequence;seenHash=info.hash
   if(info.sequence===last){
    note.textContent=manual?'掲載版に変更はありません。現場の案内もご確認ください。':''
    return
   }
   if(!manual){note.textContent='新しい予定があります。「更新する」で反映できます。';btn.textContent='更新する';return}
   const next=await readVersion(info.url,info.hash)
   if(next.year!==doc.year||next.sequence!==info.sequence||next.updatedAt!==info.updatedAt||document.querySelector('dialog[open]'))throw Error()
   apply(next)
   last=next.sequence;hash=info.hash;root.dataset.digest=hash;stamp(next)
   note.textContent='予定を更新しました。';btn.textContent='更新確認'
  }catch{note.textContent='更新を確認できません。'+alert}
  finally{
   busy=false;btn.removeAttribute('aria-busy')
   if(pending){pending=false;check(true)}
  }
 }
 btn.onclick=()=>check(true)
 {
  const resume=()=>check(false)
  document.addEventListener('visibilitychange',resume)
  document.addEventListener('resume',resume)
  window.addEventListener('pageshow',e=>{if(e.persisted)resume()})
  window.addEventListener('focus',resume)
 }
 return bar
}