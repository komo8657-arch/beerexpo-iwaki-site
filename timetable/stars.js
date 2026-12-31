// Per-beer state. Each explicit action creates a fresh generation.
// Conditional actions address only that generation, never a shared index.
export function createStars(year,changed){
 const lock='beerexpo:stars:v2:'+year,prefix=lock+':'
 const valid=/^[A-Za-z0-9_-]{1,64}$/
 const format=/^[01]:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
 const saved=new Set()
 let records=new Map(),temporary=false,partial=false,invalid=false
 const aux=(id,value)=>prefix+id+':'+value.slice(2)
 function read(id){
  const value=localStorage.getItem(prefix+id)
  if(value===null)return null
  if(!format.test(value))return false
  const mark=localStorage.getItem(aux(id,value))
  if(mark!==null&&mark!=='clear'&&!(mark==='undo'&&value[0]==='0'))return false
  return {value,mark,on:mark===null?value[0]==='1':mark==='undo'}
 }
 function show(){
  saved.clear()
  for(const [id,r] of records)if(r.on)saved.add(id)
 }
 function reload(){
  if(temporary)return
  const next=new Map()
  let bad=false
  try{
   for(const key of Object.keys(localStorage)){
    if(!key.startsWith(prefix))continue
    const id=key.slice(prefix.length)
    if(!valid.test(id))continue
    const r=read(id)
    if(r===false)bad=true
    if(r)next.set(id,r)
   }
   records=next;invalid=bad;show()
  }catch{temporary=true}
 }
 function sync(){if(temporary)show();else reload();changed()}
 function run(action){
  const apply=()=>{partial=false;action();sync()}
  if(!temporary&&navigator.locks?.request){
   let started=false
   return navigator.locks.request(lock,()=>{started=true;apply()}).catch(e=>{
    if(started)throw e
    apply()
   })
  }
  apply()
 }
 let lastRemoval=null
 function generation(){
  if(crypto.randomUUID)return crypto.randomUUID()
  const hex=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
  return hex.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/,'$1-$2-$3-$4-$5')
 }
 function set(id,on){
  if(!valid.test(id))return
  return run(()=>{
   const value=(on?'1:':'0:')+generation()
   lastRemoval=on?null:{id,value}
   if(!temporary){
    try{
     const previous=read(id)
     if(previous===false)throw Error('format')
     localStorage.setItem(prefix+id,value)
     if(localStorage.getItem(prefix+id)===(previous?.value??null))throw Error('storage')
     // Retire the superseded generation's conditional marker only.
     if(previous?.mark)try{localStorage.removeItem(aux(id,previous.value))}catch{}
    }catch{temporary=true}
   }
   if(temporary)records.set(id,{value,mark:null,on})
  })
 }
 function canUndo(id){
  const r=records.get(id)
  return lastRemoval?.id===id&&r?.value===lastRemoval.value&&r.mark===null
 }
 function restore(id){
  if(!canUndo(id))return
  const target=lastRemoval.value
  lastRemoval=null
  return run(()=>{
   const r=records.get(id)
   if(!temporary){
    try{
     const live=read(id)
     if(!live||live.value!==target||live.mark!==null)return
     localStorage.setItem(aux(id,target),'undo')
     if(localStorage.getItem(aux(id,target))===null)throw Error('storage')
    }catch{temporary=true}
   }
   if(temporary&&r?.value===target&&!r.mark)records.set(id,{value:target,mark:'undo',on:true})
  })
 }
 function snapshot(){
  return [...saved].map(id=>[id,records.get(id).value])
 }
 function erase(items){
  lastRemoval=null
  return run(()=>{
   for(const [id,value] of items){
    try{
     const r=temporary?records.get(id):read(id)
     if(!r?.on||r.value!==value)continue
     if(temporary)records.set(id,{value,mark:'clear',on:false})
     else{
      const key=aux(id,value)
      localStorage.setItem(key,'clear')
      if(localStorage.getItem(key)!=='clear')throw Error('storage')
     }
    }catch{partial=true;break}
   }
  })
 }
 reload()
 window.addEventListener('storage',e=>{if(e.key===null||e.key.startsWith(prefix))sync()})
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
 return {saved,set,canUndo,restore,snapshot,erase,get temporary(){return temporary},
  get warning(){return partial?'全件解除を完了できませんでした。残りの登録をご確認ください。':invalid?'一部の保存データを読み取れませんでした。':''}}
}