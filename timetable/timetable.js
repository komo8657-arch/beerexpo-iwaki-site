import {createStars} from './stars.js'
import {load, showPicture} from './loader.js'
import {timeline,observe} from './schedule.js'
const archived=document.querySelector('#taps').dataset.archive==='true'
load().then(start).catch(()=>{if(archived){document.querySelector('#taps').hidden=true;document.querySelector('#archive-images').hidden=false;return}document.querySelector('#taps').textContent='予定を確認できません。再読み込みして、会場の案内をご確認ください。'})
import {updates} from './updates.js'
function start(doc){
let {days,slots,lanes,beers,year}=doc
const el=document.getElementById('taps'),arch=document.getElementById('old-table'),pop=document.getElementById('beer-info')
const stars=createStars(year,refreshFav),saved=stars.saved
let schedule=timeline(days,slots),bands=schedule.bands,period=schedule.period
let state=schedule.at(archived?Date.parse(days.at(-1).date+'T'+days.at(-1).close+'+09:00'):Date.now()),follow=true
const suggested=()=>archived?bands[0]:state.currentBand||state.upcoming||bands.at(-1)
const first=d=>archived?bands.find(b=>b.d===d):bands.find(b=>b.d===d&&b.end>state.ms)||bands.filter(b=>b.d===d).at(-1)
let chosen=suggested(),lane=days[chosen.d].lanes[0].id,mode='time',search='',current,anchor,sy
const filters={date:'',laneNo:'',style:'',origin:''}
let notes=slots.some(s=>s.beer.note)
const icons={
time:'M12 7v5l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
lane:'M3 4h4v16H3z M10 4h4v16h-4z M17 4h4v16h-4z',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
fav:'M12 2l3 6.5 7 .8-5.2 5 1.4 7-6.2-3.5-6.2 3.5 1.4-7-5.2-5 7-.8Z',
image:'M2 4h20v16H2z M3 18l6-7 5 5 3-3 5 5 M17 8h.1',
right:'M9 5l7 7-7 7'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'
const btn=(id,label,on=false,attr='')=>'<button type="button" data-do="'+id+'" aria-pressed="'+on+'" '+attr+'>'+label+'</button>'
const time=ms=>new Date(ms+32400000).toISOString().slice(11,16)
const date=d=>days[d].label
const range=b=>time(b.start)+' – '+time(b.end)
const stopped=s=>state.status(s)==='stopped'
const noticeFor=s=>s.soldAt?(stopped(s)?(s.temporary?'臨時提供 ・ ':'')+s.soldAt+' 売り切れ'+(state.ms<period(s).end?' ・ 休止':''):s.temporary?'臨時提供':''):s.state
const label=s=>stopped(s)?noticeFor(s):[noticeFor(s),({past:'予定終了',now:'今の予定',future:state.next(s)?'次の予定':'提供予定'})[state.status(s)]].filter(Boolean).join(' ・ ')
const status=b=>b.rows.every(stopped)?'売り切れ・中止':b===state.active?'現在の予定':b.end<=state.ms?'予定終了':b===state.upcoming&&state.today===b.d?'次の予定':'提供予定'
function headline(){
 const upcoming=state.upcoming
 const next=upcoming?' ・ '+date(upcoming.d)+' '+time(upcoming.start)+(upcoming.rows.every(stopped)?' 売り切れ・中止':'から予定'):''
 const final=!upcoming&&!state.active
 switch(state.phase){
 case 'before':return '開催前'+next
 case 'preopen':return '開場前'+next
 case 'active':return date(state.today)+'　'+range(state.active)+' の提供予定'
 case 'waiting':return '提供開始前'+next
 case 'unavailable':return 'この時間帯は売り切れ・提供中止'
 case 'gap':return '提供予定の空き時間'+next
 default:return final?'全日程の提供は終了しました':'本日の提供は終了しました'+next
 }
}
function tone(l){
 if(!/^#[0-9a-f]{6}$/i.test(l.color||''))return ''
 const [r,g,b]=l.color.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
 return ' style="--paint:'+l.color+';--letter:'+(.2126*r+.7152*g+.0722*b>.179?'#000':'#fff')+'"'
}
const starLabel=b=>b.name+'（'+b.brew+'）をお気に入り'+(saved.has(b.id)?'から解除':'に追加')
const fav=b=>btn('fav'+b.id,icon('fav'),saved.has(b.id),'class="heart" aria-label="'+starLabel(b)+'"')
const lines=ss=>!ss.length&&mode==='lane'?'<p>提供予定なし</p>':ss.length?ss.map(s=>{
 const b=s.beer,l=s.lane,t=mode==='time',selected=mode==='lane'&&chosen.rows.includes(s)
 const badge=t?btn('jump'+l.id,'<small>レーン ›</small>'+String(l.id).padStart(2,'0'),false,'class="badge" aria-label="レーン'+l.id+' '+l.name+'の一日を見る"'+tone(l)):''
 const context=t?l.name:mode==='lane'?l.id+' '+l.name:date(s.d)+' ・ '+l.id+' '+l.name
 return '<article class="'+(selected?'selected ':'')+(stopped(s)?'stopped ':'')+(state.status(s)==='now'?'live':'')+'">'+badge+'<button class="beer" data-do="detail'+s.id+'">'+(t?'':'<span class="stamp">'+(mode==='fav'?time(period(s).start)+'<small>〜'+time(period(s).end)+'</small>':time(period(s).start))+'</span>')+'<span class="entry"><span class="context">'+context+'</span>'+(t&&!noticeFor(s)?'':'<em class="'+(s.state?'notice':'')+'">'+(t?noticeFor(s):label(s))+'</em>')+'<strong>'+b.name+'</strong><span>'+b.brew+'</span><span class="spec">'+b.style+'　'+(b.abv?b.abv+'%':'')+'</span></span>'+icon('right')+'</button>'+fav(b)+'</article>'
}).join(''):'<p class="zero">'+(mode==='fav'?'時間・レーン・検索から☆を押すと、その銘柄の全予定をここで確認できます。':'該当する銘柄がありません。検索条件を変えてください。')+'</p>'
const norm=s=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ').replace(/[ァ-ヶ]/g,x=>String.fromCharCode(x.charCodeAt(0)-96))
const field=(s,k)=>String(({date:s.d,laneNo:s.lane.id})[k]??s.beer[k])
const rank=s=>state.before?0:({now:0,future:1,past:2,stopped:3})[state.status(s)]
function results(){
 const words=norm(search).split(' ')
 const hit=slots.filter(s=>{
 const b=s.beer, hay=norm([b.brew,b.name,b.style,b.origin,b.note,...(b.aliases||[])].join(' '))
 return words.every(w=>hay.includes(w))&&Object.entries(filters).every(([k,x])=>!x||field(s,k)===x)
 }).sort((a,b)=>rank(a)-rank(b))
 return '<p role="status">'+hit.length+'枠 ・ '+new Set(hit.map(s=>s.beer.id)).size+'銘柄</p>'+lines(hit)
}
const options=(k,label)=>'<select aria-label="'+label+'" id="'+k+'"><option value="">全'+label+'</option>'+[...new Set(slots.map(s=>field(s,k)))].map(i=>'<option value="'+i+'" '+(filters[k]===i?'selected':'')+'>'+(k==='date'?date(+i):k==='laneNo'?i+' '+lanes.find(l=>l.id===+i).name:i)+'</option>').join('')+'</select>'
function panel(){
 const day=chosen.d,hours=bands.filter(b=>b.d===day)

 if(mode==='search')return '<h2>全日程から検索</h2><div class="query"><input type="search" aria-label="銘柄検索" placeholder="銘柄・醸造所'+(archived?'':'・産地')+(notes?'・特徴':'')+'">'+btn('clear','クリア')+'</div><details><summary>絞り込み ・ 日付、レーン、スタイル'+(archived?'':'、産地')+'</summary><div class="filters">'+options('date','日程')+options('laneNo','レーン')+options('style','スタイル')+(archived?'':options('origin','産地'))+'</div></details><div id="matches">'+results()+'</div>'
 if(mode==='fav')return favoritePanel()
 const list=slots.filter(s=>s.d===day)
 const dates='<div class="dates">'+days.map((x,i)=>btn('day'+i,'<small>DAY '+(i+1)+'</small>'+x.label,i===day)).join('')+'</div>'
 if(mode==='image')return dates
 const at=bands.indexOf(chosen),prev=bands[at-1],nextBand=bands[at+1]
 const jump='<div class="jumps">'+hours.map(n=>btn('hour'+bands.indexOf(n),time(n.start)+'<small>'+(n===state.active||n===state.upcoming?status(n):'')+'</small>',chosen===n)).join('')+'</div>'
 const shown=(!follow&&chosen!==state.active?'選択中・':'')+status(chosen)
 const ribbon='<h2 class="band">'+range(chosen)+'<span>'+shown+'</span></h2>'
 const step=(key,name,x)=>btn(key,(x&&x.d!==day?(key==='next'?date(x.d)+' ›':'‹ '+date(x.d)):name)+(x?'<small>'+time(x.start)+'</small>':''),false,x?'':'disabled')
 const dial='<div class="dial">'+step('prev','‹ 前',prev)+'<div><select id="chooseTime" aria-label="表示時間帯">'+hours.map(n=>'<option value="'+bands.indexOf(n)+'" '+(n===chosen?'selected':'')+'>'+range(n)+'</option>').join('')+'</select><b>'+shown+'</b></div>'+step('next','次 ›',nextBand)+'</div>'
 if(mode==='time')return dates+dial+jump+ribbon+days[day].lanes.map(l=>{
 const row=chosen.rows.find(x=>x.lane.id===l.id)
 return row?lines([row]):'<article>'+btn('jump'+l.id,String(l.id).padStart(2,'0'),false,'class="badge"'+tone(l))+'<p>'+l.name+'　提供予定なし</p></article>'
 }).join('')+(nextBand?btn('forward',(nextBand.d!==day?'翌開催日 '+date(nextBand.d):'次の時間帯')+' '+time(nextBand.start)+'へ '+icon('right')):'')
 const pick=days[day].lanes.find(x=>x.id===lane)
 const items=list.filter(s=>s.lane.id===pick.id),past=items.filter(s=>period(s).end<=state.ms)
 const now=items.find(s=>period(s).start<=state.ms&&period(s).end>state.ms)
 const next=items.find(s=>period(s).start>state.ms)
 const preview=(title,s)=>s?'<p class="peek">'+title+' '+time(period(s).start)+'　'+(noticeFor(s)?noticeFor(s)+' ・ ':'')+s.beer.name+'</p>':''
 const peek=preview(now&&stopped(now)?'対象枠':'今の枠',now)+preview(next&&stopped(next)?'対象枠':'次の枠',next)
 const collapse=past.length&&past.length<items.length&&chosen.end>state.ms
 return dates+'<div class="lanes">'+days[day].lanes.map(l=>btn('pick'+l.id,l.id,l===pick,'aria-label="レーン'+l.id+' '+l.name+'"'+tone(l))).join('')+'</div><h2 class="band"'+tone(pick)+'>'+pick.id+'　'+pick.name+'</h2><p>'+pick.desc+'</p>'+peek+
 (collapse?'<details><summary>終了した時間帯を見る（'+past.length+'枠）</summary>'+lines(past)+'</details>'+lines(items.slice(past.length)):lines(items))
}
function syncView(){
 const auto=follow&&mode==='time', live=state.phase==='active'
 const bar=el.querySelector('.anchorbar')
 const paused=live&&mode==='time'&&!auto&&chosen===state.active
 bar.hidden=archived||live&&auto
 bar.querySelector('span').textContent=paused?'この時間帯で固定中':live?'現在の予定　'+date(state.today)+' '+range(state.active):headline()
 bar.querySelector('button').hidden=auto
 bar.querySelector('button').textContent=paused?'自動切替に戻す':live?'今の予定に戻る':state.upcoming?'次の予定へ':'最終枠へ'
}
function draw(){
 el.className='timetable'
 const order=['time','lane','search','fav']
 const names={time:'時間',lane:'レーン',search:'検索',fav:'お気に入り'}
 el.innerHTML='<div class="mast"><div><div class="sign">'+year+(archived?'年 開催終了':'年 提供予定')+'</div><h1>タイムテーブル</h1><p class="caution">'+(archived?'当時の提供予定です':'原則毎時入れ替え・売り切れ次第終了')+'</p></div>'+btn('image',icon('image')+'画像版',mode==='image')+'</div><div class="tools">'+order.map(k=>btn(k,icon(k)+names[k]+(k==='fav'?' ('+saved.size+')':''),mode===k)).join('')+'</div><div class="anchorbar"><span></span>'+btn('return','今の予定に戻る')+'</div><div class="body">'+panel()+'</div>'
 el.querySelector('.tools').after(service)
 syncView()
 feedback()
 arch.hidden=mode!=='image'
 if(!arch.hidden)showPicture(days[chosen.d])
 if(mode==='search')el.querySelector('input').value=search
}
function detail(s){
 const b=s.beer
 pop.innerHTML='<div class="topbar"><strong>銘柄詳細</strong>'+btn('close','閉じる ×')+'</div><div class="inset"><span>'+(b.origin?b.origin+'　／　':'')+b.brew+'</span><h2 id="beerTitle">'+b.name+'</h2><strong>'+b.style+'　'+(b.abv?b.abv+'%':'')+'</strong>'+fav(b)+(b.note&&notes?'<p class="note">'+b.note+'</p>':'')+'<h3>この銘柄の提供予定</h3>'+slots.filter(x=>x.beer===b).map(x=>'<p class="other '+(x===s?'chosen ':'')+(stopped(x)?'stopped':'')+'"><b>'+(x===s?'選択枠 ・ ':'')+date(x.d)+'　'+range(period(x))+'</b><br>'+x.lane.id+'　'+x.lane.name+'　'+'<span class="detail-state">'+label(x)+'</span></p>').join('')+'<p>'+(archived?'2026年の開催は終了しました。':'売り切れ次第終了 ・ 在庫は会場でご確認ください。')+'</p></div><div class="detail-actions"><button type="button" data-do="closeBottom">一覧に戻る</button></div>'
 pop.showModal();pop.scrollTop=0;feedback();document.documentElement.classList.add('beer-reading')
}
const confirmAll=document.createElement('dialog')
confirmAll.id='erase-stars'
confirmAll.setAttribute('aria-labelledby','erase-title')
document.body.append(confirmAll)
let undo=null,clearIds=[],dirty=false
const warn='この画面だけの一時保存です。変更は再読み込みで失われます。'
const notice=()=>(stars.warning?'<p role="alert">'+stars.warning+'</p>':'')+'<p class="storage">'+(stars.temporary?warn:'この端末のブラウザに保存します。端末やブラウザの変更、閲覧データの削除などで消える場合があります。')+'</p>'
function calendarDay(d){
 const [month,day]=date(d).split('/').map(Number)
 return new Date(Date.UTC(year,month-1,day))
}
const weekday=new Intl.DateTimeFormat('ja-JP',{weekday:'short',timeZone:'UTC'})
function datedLines(items){
 return days.map((_,d)=>{
  const list=items.filter(s=>s.d===d)
  if(!list.length)return ''
  const when=calendarDay(d)
  const delta=(when.getTime()-Math.floor((state.ms+32400000)/86400000)*86400000)/86400000
  const tag=archived?'':delta===0?'今日':delta===1?'明日':''
  const level=state.before?'h3':'h4'
  return '<'+level+' class="day-mark"><time datetime="'+when.toISOString().slice(0,10)+'">'+date(d)+'（'+weekday.format(when)+'）</time>'+(tag?'<span>'+tag+'</span>':'')+'</'+level+'>'+lines(list)
 }).join('')
}
function favoritePanel(){
 const matches=slots.filter(s=>saved.has(s.beer.id))
 const missing=[...saved].filter(id=>!matches.some(s=>s.beer.id===id))
 const orphan=missing.map((id,i)=>{
  const beer=beers.find(b=>b.id===id)
  return '<article class="lost"><div><strong>'+(beer?beer.name+' ・ '+beer.brew:'登録銘柄 '+(i+1))+'</strong><p>予定変更などにより提供枠を確認できません。</p></div>'+btn('drop'+id,'解除',false,'aria-label="登録銘柄'+(i+1)+'を解除"')+'</article>'
 }).join('')
 const title='<div class="favtitle"><h2>'+year+'年度 ・ '+saved.size+'銘柄 / '+matches.length+'枠</h2>'+(saved.size?btn('erase','全件解除'):'')+'</div>'+notice()
 if(!saved.size)return title+lines([])
 if(state.before)return title+datedLines(matches)+orphan
 return title+['今の予定','これからの予定','終了した予定','売り切れ・提供中止'].map((name,i)=>{
  const list=matches.filter(s=>rank(s)===i)
  if(!list.length)return ''
  const heading=name+'（'+list.length+'枠）'
  return i===2?'<details class="finished"'+(archived?' open':'')+'><summary>'+heading+'</summary>'+datedLines(list)+'</details>':'<h3 class="star-band">'+heading+'</h3>'+datedLines(list)
 }).join('')+orphan
}
function feedback(){
 const host=pop.open?pop:el
 for(const root of [el,pop])root.querySelector('.feedback')?.remove()
 if(!undo&&(!stars.temporary||mode==='fav'&&!pop.open))return
 const bar=document.createElement('div')
 bar.className='feedback'
 const beer=beers.find(b=>b.id===undo)
 const count=slots.filter(s=>s.beer.id===undo).length
 bar.innerHTML='<span role="status">'+(undo?'<b class="removed-name"></b>'+(count>1?'（'+count+'枠）':'')+'を解除しました。':'')+(stars.temporary?'この画面だけで有効です。':'')+'</span>'+(undo?btn('undo','取り消す'):'')+btn('dismiss','×',false,'aria-label="通知を閉じる"')
 if(undo)bar.querySelector('.removed-name').textContent=beer?'「'+beer.name+'」':'登録銘柄'
 if(host===pop)pop.querySelector('.detail-actions').prepend(bar)
 else host.append(bar)
}
function updateList(){
 const body=el.querySelector('.body')
 const expanded=body.querySelector('.finished')?.open
 const active=document.activeElement
 const rows=[...body.querySelectorAll('article')].filter(x=>x.offsetHeight)
 const here=rows.indexOf(active?.closest('article'))
 const ref=rows.slice(Math.max(0,here)).concat(rows.slice(0,Math.max(0,here)).reverse()).find(x=>{
  const star=x.querySelector('.heart')
  return star&&saved.has(star.dataset.do.slice(3))
 })
 const top=here>=0?rows[here].getBoundingClientRect().top:0
 const id=ref?.querySelector('.beer').dataset.do
 const currentKey=active?.dataset.do
 const wasInside=body.contains(active)
 const oldY=scrollY
 body.innerHTML=favoritePanel()
 if(expanded&&body.querySelector('.finished'))body.querySelector('.finished').open=true
 const replacement=id&&body.querySelector('[data-do="'+id+'"]')
 if(here>=0&&replacement)scrollBy({top:replacement.closest('article').getBoundingClientRect().top-top,behavior:'instant'})
 else window.scrollTo({top:oldY,behavior:'instant'})
 if(wasInside){
  const next=(here>=0?replacement:currentKey&&body.querySelector('[data-do="'+currentKey+'"]'))||body.querySelector('summary')||el.querySelector('[data-do="fav"]')
  next.focus({preventScroll:true})
 }
}
function refreshFav(){
 const undoFocused=document.activeElement?.dataset.do==='undo'
 if(undo&&!stars.canUndo(undo))undo=null
 document.querySelectorAll('#taps .heart,#beer-info .heart').forEach(button=>{
 const b=beers.find(x=>x.id===button.dataset.do.slice(3))
 button.setAttribute('aria-pressed',saved.has(b.id))
 button.setAttribute('aria-label',starLabel(b))
 })
 el.querySelector('[data-do="fav"]').innerHTML=icon('fav')+'お気に入り ('+saved.size+')'
 if(mode==='fav'){
  if(pop.open)dirty=true
  else updateList()
 }
 feedback()
 if(undoFocused)document.querySelector('[data-do=undo]')?.focus({preventScroll:true})
}
confirmAll.addEventListener('click',e=>{
 const k=e.target.closest('button')?.dataset.do
 if(k==='cancel')confirmAll.close()
 if(k==='approve'){
  const snapshot=clearIds
  confirmAll.close()
  undo=null
  el.querySelector('[data-do="fav"]').focus({preventScroll:true})
  stars.erase(snapshot)
 }
})
const orderJump=k=>['time','lane','search','fav','return'].includes(k)
function act(e){
 const node=e.target.closest('[data-do]');if(!node)return
 const k=node.dataset.do
 if(k==='close'||k==='closeBottom')return pop.close()
 if(k.startsWith('detail')){follow=false;syncView();sy=scrollY;anchor=node;current=slots.find(x=>x.id===k.slice(6));return detail(current)}
 if(k==='dismiss'){
 undo=null
 node.closest('.feedback').remove()
 ;(pop.open?pop.querySelector('.heart'):el.querySelector('.tools [aria-pressed=true]'))?.focus({preventScroll:true})
 return
 }
 if(k==='erase'){
 node.focus({preventScroll:true})
 clearIds=stars.snapshot()
 confirmAll.innerHTML='<h2 id="erase-title">'+year+'年度の登録を全件解除しますか？</h2><p>'+saved.size+'銘柄を解除します。この操作は取り消せません。</p><div>'+btn('cancel','キャンセル',false,'autofocus')+btn('approve','全件解除')+'</div>'
 confirmAll.showModal()
 return
 }
 if(k==='undo'&&undo){
 const id=undo;undo=null
 const target=(pop.open?pop:el).querySelector('[data-do="fav'+id+'"]')||(pop.open?pop.querySelector('.heart'):el.querySelector('.tools [aria-pressed=true]'))
 target.focus({preventScroll:true})
 stars.restore(id);return
 }
 if(k.startsWith('drop')||k.startsWith('fav')&&k!=='fav'){
 const id=k.slice(k.startsWith('drop')?4:3)
 const remove=saved.has(id)
 undo=remove?id:null
 stars.set(id,!remove)
 return
 }
 follow=k==='return'
 if(follow){mode='time';chosen=suggested()}
 else if(k==='clear'){search='';for(const key in filters)filters[key]=''}
 else if(k.startsWith('day')){if(chosen.d!==+k.slice(3))chosen=first(+k.slice(3))}
 else if(['prev','next','forward'].includes(k))chosen=bands[bands.indexOf(chosen)+(k==='prev'?-1:1)]||chosen
 else if(k.startsWith('hour'))chosen=bands[+k.slice(4)]
 else if(/^(jump|pick)/.test(k)){lane=+k.slice(4);mode='lane'}
 else mode=k
 const previousLane=lane
 normalizeLane()
 draw()
 if(previousLane!==lane&&mode==='lane'){
  const note=document.createElement('p')
  note.role='status'
  note.textContent='この日はレーン'+previousLane+'がないため、レーン'+lane+'を表示しています。'
  el.querySelector('.lanes').before(note)
 }
 let focus=el.querySelector('[data-do="'+k.replace('jump','pick')+'"]')
 if(k==='return')focus=el.querySelector('[data-do="time"]')
 if(!focus?.offsetWidth||focus.disabled)focus=el.querySelector('#chooseTime')||el.querySelector('[data-do="'+mode+'"]')
 if(scrollY>el.offsetTop+25||orderJump(k))el.scrollIntoView({behavior:'instant'})
 focus?.focus({preventScroll:true})
 if(k.startsWith('jump')){
 const row=el.querySelector('.selected')
 if(row&&row.getBoundingClientRect().top>innerHeight-90&&innerHeight<640){
 row.querySelector('.beer').focus({preventScroll:true})
 row.scrollIntoView({behavior:'instant',block:'center'})
 }
 }
}
pop.addEventListener('close',()=>{
 document.documentElement.classList.remove('beer-reading')
 anchor.focus({preventScroll:true});window.scrollTo({top:sy,behavior:'instant'})
 if(dirty)redrawBody()
 dirty=false;feedback()
})
for(const p of [el,pop])p.addEventListener('click',act)
el.addEventListener('change',e=>{
 if(mode==='search'&&Object.hasOwn(filters,e.target.id)&&filters[e.target.id]!==e.target.value)el.oninput(e)
})
el.oninput=e=>{
 if(e.target.id==='chooseTime'){follow=false;chosen=bands[+e.target.value];draw();el.querySelector('#chooseTime').focus({preventScroll:true});return}
 if(mode==='search'){
 if(Object.hasOwn(filters,e.target.id))filters[e.target.id]=e.target.value
 else search=e.target.value
 el.querySelector('#matches').innerHTML=results()
 }
}

function normalizeLane(){
 const day=days[chosen.d]
 if(!day.lanes.some(l=>l.id===lane))lane=day.lanes[0].id
}
function redrawBody(){
 const root=el.querySelector('.body'),active=document.activeElement
 const y=scrollY
 const old=active.closest('article')
 const action=active.dataset.do
 const slot=old?.querySelector('.beer')?.dataset.do
 const opened=root.querySelector('details')?.open
 if(mode==='search')el.querySelector('#matches').innerHTML=results()
 else root.innerHTML=panel()
 const fold=root.querySelector('details')
 if(fold&&opened)fold.open=true
 if(!active.isConnected||active===root){
  const row=slot&&root.querySelector('[data-do="'+slot+'"]')?.closest('article')
  const replacement=row?.querySelector('[data-do="'+action+'"]')||
   (action&&root.querySelector('[data-do="'+action+'"]'))||
   (active.matches('summary')&&root.querySelector('summary'))||
   (active.id&&document.getElementById(active.id))||el.querySelector('[data-do="'+mode+'"]')
  if(replacement.closest('details'))replacement.closest('details').open=true
  replacement.focus({preventScroll:true})
 }
 window.scrollTo({top:y,behavior:'instant'})
}
function refreshTime(next){
 state=next
 if(!el.querySelector('.mast')){draw();return}
 const y=scrollY
 syncView()
 if(mode==='image')return
 if(pop.open){
  const list=slots.filter(x=>x.beer===current.beer)
  pop.querySelectorAll('.detail-state').forEach((node,i)=>node.textContent=label(list[i]))
  dirty=true
  return
 }
 if(confirmAll.open){dirty=true;return}
 if(follow&&mode==='time'){
  if(el.querySelector('.body').contains(document.activeElement)){follow=false;syncView()}
  else {chosen=suggested();normalizeLane()}
 }
 redrawBody()
 window.scrollTo({top:y,behavior:'instant'})
}
confirmAll.addEventListener('close',()=>{if(dirty){dirty=false;redrawBody()}})
const service=archived?document.createDocumentFragment():updates(el,doc,next=>{
 const plan=timeline(next.days,next.slots)
 const now=plan.at(Date.now())
 const day=days[chosen.d].date
 const selected=plan.bands.find(b=>next.days[b.d].date===day&&b.start<=chosen.start&&chosen.start<b.end)
 if(!selected||!next.days[selected.d].lanes.some(l=>l.id===lane))throw Error('選択条件が変わりました')
 const y=scrollY,opened=el.querySelector('.body details')?.open
 const focus=document.activeElement
 const query=el.querySelector('input[type=search]')
 const selection=query?[query.selectionStart,query.selectionEnd]:null
 const savedState={days,slots,lanes,beers,notes,schedule,bands,period,state,chosen}
 const assign=d=>{({days,slots,lanes,beers,notes,schedule,bands,period,state,chosen}=d)}
 const repaint=()=>{
  draw()
  if(opened&&el.querySelector('.body details'))el.querySelector('.body details').open=true
  const input=el.querySelector('input[type=search]')
  if(input&&selection)input.setSelectionRange(...selection)
  const target=focus.isConnected?focus:focus===query?input:focus.id?document.getElementById(focus.id):
   [...el.querySelectorAll('[data-do]')].find(n=>n.dataset.do===focus.dataset.do)
  target?.focus({preventScroll:true})
  window.scrollTo({top:y,behavior:'instant'})
 }
 try{
  assign({...next,notes:next.slots.some(s=>s.beer.note),schedule:plan,bands:plan.bands,period:plan.period,state:now,chosen:selected})
  if(follow&&mode==='time')chosen=suggested()
  repaint()
 }catch(e){assign(savedState);repaint();throw e}
 cancel()
 cancel=observe(schedule,refreshTime)
})
let cancel=archived?null:observe(schedule,refreshTime)
if(archived)draw()

}
