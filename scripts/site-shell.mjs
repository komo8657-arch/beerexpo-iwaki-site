const FACEBOOK_URL = 'https://www.facebook.com/share/1Dox9zMMon/';
const INSTAGRAM_URL = 'https://www.instagram.com/beer_expo_iwaki?igsh=a3d5M3U2endramh2';

// HTMLの生成時に共通のリンクを確定。モバイルの操作はmain.jsで初期化する。
const navigation = `
        <!-- ================= PC用メニュー ================= -->
        <li class="nav-item has-dropdown only-pc">
            <a href="/about/" class="nav-link">ビア博とは</a>
            <ul class="dropdown">
                <li><a href="/about/" class="dropdown-link">ビア博いわきとは</a></li>
                <li><a href="/guide/" class="dropdown-link">初めての方へ</a></li>
                <li><a href="/about/outline" class="dropdown-link">開催概要</a></li>
            </ul>
        </li>
        <li class="nav-item only-pc">
            <a href="/ticket/" class="nav-link">チケットについて</a>
        </li>
        <li class="nav-item only-pc">
            <a href="/timetable/" class="nav-link">タイムテーブル</a>
        </li>
        <li class="nav-item has-dropdown only-pc">
            <a href="/exhibitors.html" class="nav-link">出店情報</a>
            <ul class="dropdown">
                <li><a href="/exhibitors/breweries" class="dropdown-link">ブルワリー</a></li>
                <li><a href="/exhibitors/foods" class="dropdown-link">フード</a></li>
                <li><a href="/exhibitors/drinks" class="dropdown-link">ドリンク</a></li>
            </ul>
        </li>
        <li class="nav-item has-dropdown only-pc">
            <a href="/access/" class="nav-link">アクセス</a>
            <ul class="dropdown">
                <li><a href="/access/" class="dropdown-link">地図・アクセス方法</a></li>
                <li><a href="/access/parking" class="dropdown-link">近隣の駐車場</a></li>
            </ul>
        </li>
        <li class="nav-item only-pc">
            <a href="/news/" class="nav-link">ニュース</a>
        </li>
        <li class="nav-item has-dropdown only-pc">
            <a href="/guide/" class="nav-link">ご利用ガイド</a>
            <ul class="dropdown">
                <li><a href="@@event.contact@@" data-contact class="dropdown-link">お問い合わせ</a></li>
                <li><a href="/guide/faq" class="dropdown-link">よくある質問</a></li>
            </ul>
        </li>
        <li class="nav-item nav-sns">
            <a href="${FACEBOOK_URL}" target="_blank" rel="noopener" class="nav-sns-link" aria-label="Facebook">
                <span style="font-family: sans-serif; font-weight: bold;">f</span>
            </a>
            <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener" class="nav-sns-link" aria-label="Instagram">
                <span>📷</span>
            </a>
        </li>
    `
const social = `
            <a href="${FACEBOOK_URL}" target="_blank" rel="noopener" class="footer-social-link" aria-label="Facebook">f</a>
            <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener" class="footer-social-link" aria-label="Instagram">📷</a>
        `

export function siteShell(html, file) {
  const route = file.split('/').map(encodeURIComponent).join('/').replace(/index\.html$/, '').replace(/^exhibitors\/beers\.html$/, 'exhibitors/breweries')
    .replace(/^(about\/outline|guide\/faq|access\/parking|exhibitors\/(?:foods|drinks|breweries))\.html$/, '$1')
  // 記事ごとのURLは有効なslugを検証した後に設定する。
  const canonical = file === 'news/detail.html' ? '' :
    `<link rel="canonical" href="https://beerexpo-iwaki.jp/${route}">`
  return html.replace(/<body\b[^>]*>/, '$&\n    <a class="skip-main" href="#main-content">本文へ移動</a>')
    .replace('<main class="main">', '<main class="main" id="main-content" tabindex="-1">')
    .replace('<!--site-nav-->', () => navigation)
    .replace('<!--site-social-->', () => social)
    .replace('</head>', `    <link rel="icon" href="/assets/img/favicon.png" type="image/png">
    ${canonical}
</head>`)
}
