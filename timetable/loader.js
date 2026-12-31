const expected=document.querySelector('#taps').dataset.digest
async function verified(path,hash){
 const r=await fetch(path,{cache:'no-store',mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(10000)})
 if(!r.ok)throw Error('読込失敗')
 const buffer=await r.arrayBuffer()
 const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('')
 if(hash!==sum)throw Error('版不一致')
 return buffer
}
export const load=()=>readVersion('/boards/'+expected+'.json',expected)
export async function readVersion(path,digest){
 const raw=await verified(path,digest)
 const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))
 if(!Number.isSafeInteger(doc.sequence)||!Number.isFinite(Date.parse(doc.updatedAt))||!doc.slots.length||!doc.days.length)throw Error()
 const root=document.querySelector('#taps')
 if(String(doc.year)!==root.dataset.year||doc.sequence<Number(root.dataset.sequence)||
    JSON.stringify(doc.days.map(d=>[d.date,d.open,d.cutoff,d.close]))!==root.dataset.calendar)throw Error('開催情報不一致')
 const safe=obj=>{
  if(typeof obj==='string'&&/[<>"\u0000-\u001f]|&(?:#|[a-zA-Z0-9]+;)/.test(obj))throw Error('形式不正')
  if(obj&&typeof obj==='object')Object.values(obj).forEach(safe)
 }
 safe(doc)
 for(const d of doc.days){
  if(!/^[a-f0-9]{64}$/.test(d.image.hash)||d.image.url!=='/boards/'+d.date+'-'+d.image.hash.slice(0,20)+'.webp'||!d.lanes.length)throw Error()
 }
 const lookup=new Map(doc.beers.map(b=>[b.id,b]))
 for(const s of doc.slots){
  s.beer=lookup.get(s.beer)
  s.lane=doc.days[s.d].lanes.find(l=>l.id===s.lane)
  if(!s.beer||!s.lane)throw Error('参照不正')
 }
 return doc
}
let current=0,link
export async function showPicture(day){
 const token=++current
 const img=document.querySelector('#old-table img'),message=document.querySelector('#picture-status')
 img.hidden=true
 img.removeAttribute('src')
 img.dataset.modalSrc=''
 if(link)URL.revokeObjectURL(link)
 message.textContent=day.label+' の画像を確認中…'
 try{
  const b=await verified(day.image.url,day.image.hash)
  if(token!==current)return
  link=URL.createObjectURL(new Blob([b],{type:'image/webp'}))
  img.alt=day.label+' タイムテーブル'
  img.setAttribute('aria-label',img.alt+'を拡大')
  img.src=link
  await img.decode()
  if(token!==current)return
  img.dataset.modalSrc=link
  img.hidden=false
  message.textContent=day.label+' の予定　画像を押すと拡大できます。'
 }catch{
  if(token===current)message.textContent='この日の画像を確認できません。時間タブをご利用ください。'
 }
}