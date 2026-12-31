import {siteShell} from './site-shell.mjs'
import {renderTimetable} from './timetable.mjs'
import {checkPaths,checkOutput} from './public-paths.mjs'
import fs from 'node:fs'
import { resolve, relative, sep } from 'node:path'
import {salesBuild} from './sales-build.mjs'

const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[c])).replaceAll('%','&#37;')
const clock = value => value.slice(11,16)

function schedule(event) {
  const days = [...event.days].sort((a,b) => a.date.localeCompare(b.date)).map(d => {
    const [,month,day] = d.date.split('-').map(Number)
    const week = '日月火水木金土'[new Date(d.date).getUTCDay()]
    return {...d, month, day, week, md:month+'/'+day}
  })
  if (!days.length) return {dates:'日程未発表',shortDates:'日程未発表',range:'日程未発表',heroDates:'日程未発表',hours:'時間未発表',accessHours:'時間未発表',duration:''}
  const first=days[0], last=days.at(-1)
  const contiguous=days.length>1 && Date.parse(last.date)-Date.parse(first.date)===(days.length-1)*86400000
  const datePart=(d,i)=> (days[i-1]?.month===d.month?'':d.month+'月')+d.day+'日'
  const full=(d,i)=>datePart(d,i)+'（'+d.week+'）'
  const end=(last.month===first.month?'':last.month+'月')+last.day+'日'
  const range=contiguous?datePart(first,0)+'〜'+end:days.map(datePart).join('・')
  const heroDates=event.year+'年'+(contiguous?full(first,0)+'〜'+end+'（'+last.week+'）':days.map(full).join('・'))
  const dates=event.year+'年'+days.map((d,i)=>datePart(d,i)+'('+d.week+')').join('・')
  const shortDates=days.map((d,i)=>(days[i-1]?.month===d.month?d.day:d.md)+'('+d.week+')').join('・')
  const rows=days.map(d=>d.md+' '+(d.open?'open '+clock(d.open)+' - close '+clock(d.close):'時間未発表'))
  const serving=days.filter(d=>d.alcoholEnd)
  const exceptions=serving.filter(d=>clock(d.alcoholEnd)!==clock(first.alcoholEnd??''))
  let note=''
  if(serving.length===days.length && exceptions.length<=1 && days.length-exceptions.length>exceptions.length) {
    note='※酒類の提供は'+clock(first.alcoholEnd)+'まで'
    if(exceptions.length){
      const d=exceptions[0]
      const label=first.month===last.month?d.day+'日':d.md
      note+='<wbr><span class="serving-note">（'+label+'は'+clock(d.alcoholEnd)+'まで）</span>'
    }
  } else if(serving.length) {
    note=serving.map(d=>'※'+d.md+' 酒類の提供は'+clock(d.alcoholEnd)+'まで').join('<br>')
  }
  const hours=[...rows,note].filter(Boolean).join('<br>')
  return {dates,shortDates,range,heroDates,hours,accessHours:hours.replace('<wbr>','<br>'),duration:days.length+'日間で'}
}

function fields(e,interrupted){
  const s=schedule(e), ended=e.status==='ended'
  const status={ended:'終了いたしました',cancelled:'中止となりました',postponed:'延期となりました',
    live:interrupted?'開催状況の確認が必要です':'開催中です',upcoming:'開催予定です',announced:'開催が決定しました',preparing:'準備中です'}[e.status]
  const name=escape(e.name), compact=escape(e.name.replace(/ (?=\d{4}$)/,''))
  const venue=escape(e.venue?.name??'会場未発表')
  const price=e.admission.kind==='free'?'入場無料':e.admission.kind==='paid'?'入場料 '+e.admission.yen.toLocaleString('ja-JP')+'円':'料金未発表'
  const fee=ended?e.year+'年分は販売終了':['cancelled','postponed'].includes(e.status)?'販売停止中':price
  const conditions=[e.participation,e.agePolicy,e.admission.note].filter(Boolean).map(escape).join('<br>')
  const notice=interrupted?compact+'の最新の開催状況をご確認ください。':compact+'は'+status+'。'
  const summary=ended?compact+'は、'+s.range+'に'+venue+'で開催し、全日程を終了いたしました。':notice+'日程：'+s.range+'。会場：'+venue+'。'
  const ticketText=ended?e.year+'年開催分のチケット販売はすべて終了しております。':fee
  return {...s,ogImage:e.ogImage?'https://beerexpo-iwaki.jp'+escape(e.ogImage):'',count:e.days.length?e.days.length+"日間":"開催日",guideConditions:[e.participation,e.agePolicy,e.admission.note].filter(Boolean)
      .map(value=>'<span style="display:block">'+escape(value)+'</span>').join(''),name,compact,year:e.year,venue,address:escape(e.venue?.address??'住所未発表'),
    organizer:escape(e.organizer),contact:escape(e.contact),status,notice,summary,fee,conditions,ticketText,
    heading:ended?'ご来場ありがとうございました':notice,
    ticketNote:ended?'ご来場いただき、誠にありがとうございました。':conditions,
    button:ended?'チケット販売終了のお知らせ':'チケットのご案内',
    headline:ended?compact+'は<br>無事終了いたしました':notice,
    intro:ended?compact+'は、全日程を無事終了いたしました。':summary,
    description:name+'は、全国のブルワリーから取り寄せたクラフトビールをタイムテーブル形式で提供するビアフェスです。'+summary}
}

export function eventHtml(board){
  let root, snapshot, sales, source, config, out
  return {
    name:'static-event',
    configResolved(resolved){
      config=resolved
      root=config.root
      out=checkPaths(config)
    },
    renderStart:{order:'pre',handler(){
      if(checkPaths(config)!==out) throw Error('出力先が変更されました')
    }},
    buildStart(){
      // Never stage ticket drafts in public/. Only the private release build reads them.
      source=resolve(root,'public/data/info.json')
      const base=JSON.parse(fs.readFileSync(source,'utf8'))
      if(base.tickets?.length||base.alerts?.length) throw Error('券・告知の候補原稿は公開領域外に配置')
      if(process.env.EVENT_CANDIDATE_FILE) source=fs.realpathSync.native(process.env.EVENT_CANDIDATE_FILE)
      snapshot=fs.readFileSync(source,'utf8')
      const data=JSON.parse(snapshot)
      sales=salesBuild(data,root)
      if(data.alerts.length){
        const input=config.build.rolldownOptions?.input??config.build.rollupOptions?.input
        const pages=new Set(Object.values(input).map(f=>'/'+relative(root,f).split(sep).join('/')))
        pages.add('/drinks.html')
        for(const {link} of data.alerts){
          if(link&&![link,link+'.html',link.replace(/\/?$/,'/index.html')].some(path=>pages.has(path)))
            throw Error('告知リンクの配信先が見つかりません')
        }
      }
    },
    writeBundle:{order:'post',sequential:true,handler({dir}){
      if(fs.realpathSync.native(dir)!==out) throw Error('出力先の実体が異なります')
      if(sales.json) fs.writeFileSync(resolve(dir,'data/info.json'),sales.json)
      checkOutput(out,sales.json??snapshot)
    }},
    generateBundle(){
      if(fs.readFileSync(source,'utf8')!==snapshot)
        this.error('ビルド中に開催情報が変更されました')
    },
    transformIndexHtml:{order:'pre',handler(html,ctx){
      const data=JSON.parse(ctx.server?fs.readFileSync(resolve(root,'public/data/info.json'),'utf8'):snapshot)
      const current=ctx.server?salesBuild(data,root):sales
      const e=data.event
      if(e.status==='ended'&&(!e.days.length||!e.venue||e.days.some(d=>!d.close))) throw Error('終了版の会場・時刻不足')
      if(!fs.existsSync(resolve(root,'.'+e.contact))) throw Error('問い合わせ先が存在しません')
      if(e.ogImage){
        let dir=resolve(root,'public')
        for(const part of e.ogImage.slice(1).split('/')){
          if(!fs.readdirSync(dir).includes(part)) throw Error('event.ogImage 画像不在または大小文字違い')
          dir=resolve(dir,part)
          if(fs.lstatSync(dir).isSymbolicLink()) throw Error('画像リンク不可')
        }
        if(!fs.statSync(dir).isFile()) throw Error('画像ではありません')
      }
      html=siteShell(html,relative(root,ctx.filename).split(sep).join('/'))
      html=renderTimetable(html,e,board)
      const interrupted=e.status==='live'&&(data.emergencyStop||data.alerts.some(a=>a.action==='weather'))
      const values={...fields(e,interrupted),sales:current.slot}
      // The 2026 map, directions and artwork are not templates for another event.
      const original=Object.hasOwn(data,'event_name')
      if(!e.ogImage||(!original&&e.ogImage==='/assets/img/ogp.jpg')) html=html.replace(/<meta property="og:image"[^>]*>/,'')
      const output=html.replace(/<!--edition-only-->([\s\S]*?)<!--end-edition-->/g,(_,part)=>original?part:'').replace(/<!--ended-only-->([\s\S]*?)<!--end-only-->/g,(_,part)=>e.status==='ended'?part:'')
        .replace(/<!--venue-2026-->([\s\S]*?)<!--end-venue-->/g,(_,part)=>original?part:'')
        .replace(/<!--alternate-parking-->/g,()=>original?'':'<p>会場：'+values.venue+'<br>'+values.address+'</p>')
        .replace(/<!--archive-label-->/g,()=>original?'':'<p>以下は2026年開催時の資料です。</p>')
        .replace(/@@event\.([A-Za-z]+)@@/g,(_,key)=>{
          if(!Object.hasOwn(values,key)) throw Error('未定義の開催項目 '+key)
          return values[key]
        })
      if(/@@event|%[A-Z_][A-Z0-9_]*%|<!--end(ed)?-only-->|\b(undefined|null)\b/.test(output.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')))
        throw Error(ctx.path+' 未展開の開催情報')
      if(!current.banner) return output
      const main='<main class="main" id="main-content" tabindex="-1">'
      if(output.split(main).length!==2) throw Error(ctx.path+' 告知位置を特定できません')
      return output.replace(main,()=>main+current.banner)
    }}
  }
}