import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {resolve, relative, dirname, join, sep, isAbsolute} from 'node:path'

function inside(parent,child){
  const rel=relative(parent,child)
  return !isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep)
}
const same=(a,b)=>relative(a,b)===''
function ordinary(file){
  const s=fs.lstatSync(file)
  if(s.isSymbolicLink()||(!s.isDirectory()&&(!s.isFile()||s.nlink!==1)))
    throw Error('リンク・特殊ファイルは公開不可: '+file)
  return s
}
// Walk one component at a time. Do not follow a junction to enumerate its children.
function walk(dir,visit){
  if(!ordinary(dir).isDirectory()) throw Error('通常ディレクトリが必要')
  for(const name of fs.readdirSync(dir)){
    const f=join(dir,name),s=ordinary(f)
    if(!same(fs.realpathSync.native(f),f)) throw Error('実体パス不一致: '+f)
    if(s.isDirectory()) walk(f,visit)
    else visit(f)
  }
}
function outputPath(dir){
  const parent=dirname(dir)
  if(parent===dir) return fs.realpathSync.native(dir)
  const expected=resolve(outputPath(parent),relative(parent,dir))
  const stat=fs.lstatSync(dir,{throwIfNoEntry:false})
  if(!stat) return expected
  if(!ordinary(dir).isDirectory()||!same(expected,fs.realpathSync.native(dir)))
    throw Error('出力先の実体を確認できません')
  return fs.realpathSync.native(dir)
}
const confidential=/approvedSnapshot|identityReviews|relatedResumes|sourceRevision|stopRevision|"(?:permit|history|evidence|previous|orders)"\s*:/
function scan(f){
  if(confidential.test(fs.readFileSync(f,'utf8'))) throw Error('非公開情報を検出: '+f)
}

export function checkPaths(config){
  const root=fs.realpathSync.native(config.root)
  const pub=join(root,'public')
  if(!config.publicDir||!same(resolve(config.publicDir),resolve(config.root,'public'))||
    !ordinary(pub).isDirectory()||!same(pub,fs.realpathSync.native(pub)))
    throw Error('public 自体が通常の実ディレクトリではありません')
  const out=outputPath(resolve(config.root,config.build.outDir))
  if(inside(out,root)||inside(pub,out)||inside(out,pub))
    throw Error('公開出力先と入力領域の重複')
  const outputs=config.build.rolldownOptions?.output
  for(const item of [].concat(outputs||[])){
    if(item.file||item.dir&&!same(outputPath(resolve(config.root,item.dir)),out))
      throw Error('出力先の指定が一致しません')
  }
  const {EVENT_RELEASE_FILE:record,EVENT_CANDIDATE_FILE:draft}=process.env
  if(record||draft){
    if(config.command!=='build'||!record||!draft)
      throw Error('販売版は独立した候補・確認資料によるビルド限定')
    const external=file=>{
      const real=fs.realpathSync.native(file)
      if(!ordinary(file).isFile()||inside(root,real)||inside(pub,real)||inside(out,real))
        throw Error('候補・確認資料は出力先外かつ制作ツリー外の別ファイルを指定')
      return real
    }
    if(same(external(draft),external(record))) throw Error('制作ツリー外の別ファイルを指定')
  }
  const assets=new Set()
  walk(pub,f=>{
    const key=relative(pub,f).split(sep).join('/')
    assets.add(key)
    if(!['data/news.json','data/info.json'].includes(key)&&!/\.(?:png|webp|jpg|svg)$/.test(key))
      throw Error('未確認の公開対象: '+key)
    scan(f)
  })
  // Vite clears the output directory. Only reuse this project's known output locations.
  const reusable=['dist','alt'].some(name=>same(out,join(root,name)))
  if(inside(root,out)&&!reusable&&relative(root,out).includes(sep))
    throw Error('入力ディレクトリ配下への出力不可')
  if(fs.lstatSync(out,{throwIfNoEntry:false})&&fs.readdirSync(out).length){
    if(!reusable) throw Error('別出力先は未使用の専用ディレクトリを指定')
    const inputs=config.build.rolldownOptions?.input??config.build.rollupOptions?.input
    const pages=new Set(Object.values(inputs??{}).map(f=>relative(root,f).split(sep).join('/')))
    pages.add('drinks.html')
    if(!fs.existsSync(join(out,'index.html'))) throw Error('既存出力の識別不可')
    walk(out,f=>{
      const key=relative(out,f).split(sep).join('/')
      // Only the tracked legacy chunk from the 2026 checkout (LF or CRLF).
      const legacy=same(out,join(root,'dist'))&&key==='assets/exhibitors/drinks-Cf7YEvx4.js'&&
        ['a954105e0e3cc26422b88a7553f6c4495b4613de59c4763ca0ebb14cd6098020',
         '6e705e282e348e27fca96baa52d059f2f4668a1a7813cd934ec7105a8dfc7e29'
        ].includes(createHash('sha256').update(fs.readFileSync(f)).digest('hex'))
      const frontCss=key==='assets/main-Brue7P2p.css'&&
        createHash('sha256').update(fs.readFileSync(f)).digest('hex')==='0336b2a94276491e4b3643e0a9a3e725908dc10847d512668dcbe391d9c90f2f'
      if(!legacy&&!frontCss&&!pages.has(key)&&!assets.has(key)&&!/^assets\/style-[\w-]+\.(js|css)$/.test(key))
        throw Error('出力先に管理外のファイル: '+key)
      scan(f)
    })
  }
  return out
}

export function checkOutput(out,expected){
  walk(out,scan)
  if(fs.readFileSync(join(out,'data/info.json'),'utf8')!==expected)
    throw Error('配信JSONが検証版と不一致')
}