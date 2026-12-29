// Static and live markup share one renderer. Fields are plain text.
const labels={emergency:'緊急',important:'重要',notice:'お知らせ'}
const escape=s=>String(s).replace(/[&<>"'%]/g,c=>'&#'+c.charCodeAt(0)+';')
const time=s=>s.slice(0,10).replaceAll('-','/')+' '+s.slice(11,16)
export function publicAlerts(data){
  const levels=Object.keys(labels)
  return data.alerts.map(({level,title,message,start,end,updatedAt,link,day})=>({
    level,title:title??labels[level],message,start,end,updatedAt:updatedAt??data.updatedAt,link,day:day??null
  })).sort((a,b)=>levels.indexOf(a.level)-levels.indexOf(b.level)||Date.parse(b.updatedAt)-Date.parse(a.updatedAt))
}
export function alertMarkup(alerts,now){
  return alerts.filter(a=>Date.parse(a.start)<=now&&now<Date.parse(a.end)).map(a=>{
    const day=a.day?time(a.day).trim()+'対象　':''
    const more=a.link?'<a href="'+escape(a.link)+'">詳しく見る<span class="alert-context">（'+escape(a.title)+'）</span></a>':''
    return '<article class="festival-alert level-'+escape(a.level)+'"><div class="alert-inner" data-until="'+Date.parse(a.end)+'">'+
      '<div class="alert-head"><span>'+labels[a.level]+'</span><h2>'+escape(a.title)+'</h2></div>'+
      '<p>'+escape(a.message)+'</p><div class="alert-meta"><small>'+escape(day+time(a.updatedAt))+' 更新（日本時間）</small>'+more+'</div>'+
      '<noscript>掲載期限 '+escape(time(a.end))+'（日本時間）まで。最新情報は再読み込みしてご確認ください。</noscript>'+
      '</div></article>'
  }).join('')
}