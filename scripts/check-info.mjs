import {readFileSync,readdirSync,lstatSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {inspect,decide} from '../src/js/event-policy.js'

const root=resolve(import.meta.dirname,'../public')
const read=f=>JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/,''))
try {
  const args=process.argv.slice(2).filter(a=>a!=='--release')
  const data=read(args[0]||join(root,'data/info.json'))
  // Optional private confirmation file, never read approvals from public JSON.
  const context={...(args[1]?read(args[1]):{}),now:Date.now(),releaseCheck:process.argv.includes('--release')}
  const result=inspect(data,context)
  if(!result.errors.length && data.event.ogImage!==null){
    let dir=root
    for(const part of data.event.ogImage.slice(1).split('/')){
      const next=join(dir,part)
      if(!readdirSync(dir).includes(part)||lstatSync(next).isSymbolicLink()){
        result.errors.push('event.ogImage：画像なし、大小文字違いまたはリンク')
        break
      }
      dir=next
    }
    if(!result.errors.length&&!lstatSync(dir).isFile()) result.errors.push('event.ogImage：通常ファイル必須')
    if(context.previous?.event?.year!==undefined&&context.previous.event.year!==data.event.year)
      result.review.push('前年度画像と内容・年度を照合。改名だけの流用禁止')
  }
  result.informationValid=!result.errors.length
  result.releaseChecked=context.releaseCheck
  result.publicationBlocked=!result.releaseChecked||!result.informationValid
  const general=result.errors.some(msg=>!result.identityBlocks?.some(b=>b.message===msg))
  result.salesBlocked=general||!data.tickets.some(t=>decide(data,t.id,context).allowed)
  console.log(JSON.stringify(result,null,2))
  if(result.errors.length) process.exitCode=1
} catch {
  console.error('info.json / 確認資料：ファイルの存在、JSON構文、画像パスを確認')
  process.exitCode=2
}
