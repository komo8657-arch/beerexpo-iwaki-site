// An approved build may inject an immutable release descriptor. No timetable is published by default.
export function renderTimetable(html,event,board){
  if(!html.includes('<!--timetable-start-->'))return html
  const {status,year,days}=event
  const archive=year===2026&&status==='ended'
  const block=/<!--timetable-start-->([\s\S]*?)<!--timetable-end-->/
  if(!block.test(html))throw Error('タイムテーブル位置不明')
  if(archive&&!board)return html.replace(block,'$1')
  const notice={ended:'開催は終了しました。',postponed:'開催は延期となりました。',cancelled:'開催は中止となりました。'}[status]
  if(!archive&&(notice||!board||!['live','upcoming'].includes(status))){
    const text=notice||'タイムテーブルは未発表です。発表までお待ちください。'
    return html.replace(block,()=>'<section class="section container"><h1>タイムテーブル</h1><p>'+text+'</p></section>')
  }
  const calendar=days.map(d=>[d.date,...[d.open,d.alcoholEnd,d.close].map(v=>v.slice(11,16))])
  if(!days.length||!Number.isInteger(year)||board.year!==year||!Number.isSafeInteger(board.sequence)||board.sequence<1||
     !/^[a-f0-9]{64}$/.test(board.hash)||board.images.length!==days.length)throw Error('予定版の照合失敗')
  const fallback=days.map(({date},i)=>{
    const hash=board.images[i]
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^[a-f0-9]{64}$/.test(hash))throw Error('日別画像不正')
    const url='/boards/'+date+'-'+hash.slice(0,20)+'.webp'
    return '<h2>'+date+'</h2><a href="'+url+'"><img style="width:100%" src="'+url+'" alt="'+date+'の提供予定"></a>'
  }).join('')
  return html.replace('</head>','<link rel="stylesheet" href="./timetable.css"><script type="module" src="./timetable.js"></script></head>')
    .replace(block,()=>`
      <div id="taps" data-archive="${archive}" data-year="${year}" data-sequence="${board.sequence}" data-calendar='${JSON.stringify(calendar)}' data-digest="${board.hash}"><p role="status">${archive?"2026年の開催は終了しました。過去の提供予定を読み込んでいます。":"最新の提供状況は会場でご確認ください。"}</p></div>
      <dialog id="beer-info" aria-labelledby="beerTitle"></dialog>
      <div id="old-table" hidden style="max-width:1000px;margin:auto;padding:12px 12px 110px">
        <p id="picture-status" aria-live="polite"></p><img hidden style="width:100%;cursor:zoom-in" alt="タイムテーブル" data-modal-src="">
      </div>
      ${archive?'<section id="archive-images" hidden>2026年の開催は終了しました。画像版で当時の予定をご確認ください。'+fallback+'</section>':''}<noscript><section class="container"><h1>タイムテーブル</h1>${archive?"2026年の開催は終了しました。以下は当時の提供予定です。":"画像は作成時の予定です。最新の状況は会場でご確認ください。"}${fallback}</section></noscript>`)
}
