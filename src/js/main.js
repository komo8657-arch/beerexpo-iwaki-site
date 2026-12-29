import { initImageViewer } from './image-viewer.js'
import { initSales } from './sales-ui.js'
/**
 * ビア博いわき 公式サイト - メインJavaScript v2.1
 * Vite対応 + 二層ナビ + 新着ニュース + ロゴ動的変更 + SNSリンク
 */

document.addEventListener('DOMContentLoaded', () => {
    initSales();
    initNav();   // ナビゲーションを動的生成（全ページ共通）
    initAccordion();
    initImageViewer();
    initModal();
    initLogo(); // ロゴの動的切り替え
    initSNS();  // SNSリンク

    // ページ固有の処理
    initNavigationControls();
    initNews();

    // タイムテーブル画像のクリック拡大（トップページ用）
    const timetableContainer = document.querySelector('.timetable-img-container');
    if (timetableContainer) {
        timetableContainer.addEventListener('click', () => {
            const img = timetableContainer.querySelector('img');
            if (img && window.initModal) {
                const modal = document.querySelector('.modal');
                const modalImg = modal?.querySelector('img');
                if (modal && modalImg) {
                    modalImg.src = img.src;
                    modal.classList.add('active');
                    document.body.style.overflow = 'hidden';
                }
            }
        });
    }
});


/**
 * ナビゲーションを全ページ共通で動的生成

 * ここを変更するだけで全ページのナビが更新される
 */
function initNav() {
    const navList = document.querySelector('.nav-list');
    if (!navList) return;

    navList.innerHTML = `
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
                <li><a href="/contact/" data-contact class="dropdown-link">お問い合わせ</a></li>
                <li><a href="/guide/faq" class="dropdown-link">よくある質問</a></li>
            </ul>
        </li>

    `;
    const contact = document.querySelector("meta[name=event-contact]");
    if (contact) navList.querySelectorAll("[data-contact]").forEach(a => a.href = contact.content);
}


/**
 * ロゴ画像の初期化・切り替え
 */
function initLogo() {
    const isTop = window.location.pathname === '/' ||
        window.location.pathname.endsWith('/index.html') ||
        window.location.pathname.endsWith('/');

    const logoSrc = isTop ? '/assets/img/logo1.png' : '/assets/img/logo2.png';

    // ヘッダーロゴは常にlogo3（左上のロゴ）
    document.querySelectorAll('.logo').forEach(el => {
        el.innerHTML = `<img src="/assets/img/logo3.png" alt="ビア博いわき" class="logo-img">`;
    });
}

/**
 * SNSリンクの追加・更新
 */
function initSNS() {
    const FACEBOOK_URL = 'https://www.facebook.com/share/1Dox9zMMon/';
    const INSTAGRAM_URL = 'https://www.instagram.com/beer_expo_iwaki?igsh=a3d5M3U2endramh2';

    // 1. ヘッダーナビゲーションへの追加
    const navList = document.querySelector('.nav-list');
    if (navList && !navList.querySelector('.nav-sns')) {
        const li = document.createElement('li');
        li.className = 'nav-item nav-sns';
        li.innerHTML = `
            <a href="${FACEBOOK_URL}" target="_blank" rel="noopener" class="nav-sns-link" aria-label="Facebook">
                <span style="font-family: sans-serif; font-weight: bold;">f</span>
            </a>
            <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener" class="nav-sns-link" aria-label="Instagram">
                <span>📷</span>
            </a>
        `;

        navList.append(li);
    }

    // 2. フッターSNSリンクの更新
    const footerSocial = document.querySelector('.footer-social');
    if (footerSocial) {
        footerSocial.innerHTML = `
            <a href="${FACEBOOK_URL}" target="_blank" rel="noopener" class="footer-social-link" aria-label="Facebook">f</a>
            <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener" class="footer-social-link" aria-label="Instagram">📷</a>
        `;
    }
}

function initNavigationControls() {
    const bar = document.querySelector('.header-inner');
    const toggle = bar?.querySelector('.hamburger');
    const list = bar?.querySelector('.nav-list');
    if (!toggle || !list) return;
    const logo = bar.querySelector('.logo');
    const menu = document.createElement('dialog');
    menu.id = 'visitor-menu';
    menu.setAttribute('aria-label', 'サイトメニュー');
    menu.innerHTML = `<div class="visitor-bar"><strong>メニュー</strong>
        <button type="button" autofocus>閉じる ×</button></div><nav aria-label="ページ一覧"></nav>`;
    const sections = [
        ['参加する', ['ビア博いわきとは','/about/'], ['開催概要','/about/outline'], ['初めての方へ','/guide/'], ['チケット','/ticket/']],
        ['会場で楽しむ', ['タイムテーブル','/timetable/'], ['出店情報','/exhibitors.html'], ['提供ブルワリー','/exhibitors/breweries'], ['フード','/exhibitors/foods'], ['その他のドリンク','/exhibitors/drinks']],
        ['アクセス・ご案内', ['アクセス','/access/'], ['駐車場','/access/parking'], ['ニュース','/news/'], ['よくある質問','/guide/faq'], ['お問い合わせ', list.querySelector('[data-contact]').getAttribute('href')]]
    ];
    const nav = menu.querySelector('nav');
    for (const [title, ...links] of sections) {
        const heading = document.createElement('h2');
        heading.textContent = title;
        nav.append(heading);
        for (const [label, href] of links) {
            const a = document.createElement('a');
            a.href = href;
            a.textContent = label;
            nav.append(a);
        }
    }
    const social = list.querySelector('.nav-sns').cloneNode(true);
    const socials = document.createElement('div');
    socials.className = 'nav-sns';
    socials.append(...social.children);
    nav.append(socials);
    document.body.append(menu);
    toggle.setAttribute('aria-controls', menu.id);
    toggle.setAttribute('aria-haspopup', 'dialog');
    toggle.setAttribute('aria-expanded', 'false');
    function closeMenu() {
        if (!menu.open) return;
        menu.close();
        document.documentElement.classList.remove('visitor-open');
        toggle.setAttribute('aria-expanded', 'false');
        fit();
        (toggle.offsetWidth ? toggle : logo).focus({preventScroll:true});
    }
    toggle.addEventListener('click', () => {
        if (document.querySelector('.modal.active, .image-viewer[open]') || document.getElementById('imageModal')?.style.display === 'flex') return;
        document.documentElement.classList.add('visitor-open');
        toggle.setAttribute('aria-expanded', 'true');
        menu.showModal();
        nav.scrollTop = 0;
    });
    menu.addEventListener('click', e => {
        if (e.target.closest('a,button')) closeMenu();
    });
    menu.addEventListener('cancel', e => { e.preventDefault(); closeMenu(); });
    menu.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            closeMenu();
        } else if (e.key === 'Tab') {
            const first = menu.querySelector('button');
            const last = nav.querySelector('a:last-of-type.nav-sns-link');
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });

    const groups = [...list.querySelectorAll('.has-dropdown')];
    function expand(current) {
        for (const item of groups) {
            item.querySelector('button').setAttribute('aria-expanded', String(item === current));
            item.classList.toggle('expanded', item === current);
        }
    }
    groups.forEach((item, i) => {
        const link = item.querySelector('a');
        const panel = item.querySelector('.dropdown');
        panel.id = 'visitor-sub-' + i;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'sub-toggle';
        button.setAttribute('aria-controls', panel.id);
        button.setAttribute('aria-label', link.textContent + 'のサブメニュー');
        button.setAttribute('aria-expanded','false');
        button.textContent = '▾';
        link.after(button);
        button.addEventListener('click', () => expand(item.classList.contains('expanded') ? null : item));
        item.addEventListener('pointerenter', e => {
            if (e.pointerType === 'mouse' && !list.querySelector('.dropdown:focus-within')) expand(item);
        });
        item.addEventListener('pointerleave', () => {
            if (!item.matches(':focus-within') && item.classList.contains('expanded')) expand(null);
        });
        item.addEventListener('focusout', e => {
            if (!item.contains(e.relatedTarget) && item.classList.contains('expanded')) expand(null);
        });
    });
    document.addEventListener('click', e => {
        if (!e.target.closest('.has-dropdown')) expand(null);
    });
    list.addEventListener('keydown', e => {
        const group = e.target.closest('.expanded');
        if (e.key === 'Escape' && group) {
            e.stopPropagation();
            expand(null);
            group.querySelector('button').focus();
        }
    });

    // Measure the intrinsic desktop row even when the compact menu is selected.
    function fit() {
        // Opening the dialog hides the scrollbar, temporarily widening the header.
        if (menu.open) return;
        const padding = parseFloat(getComputedStyle(bar).paddingLeft);
        const compact = innerWidth <= 768 ||
            logo.offsetWidth + list.scrollWidth + 2 * padding + 24 > bar.clientWidth;
        if (compact === bar.classList.contains('compact')) return;
        const move = list.contains(document.activeElement) || toggle === document.activeElement;
        bar.classList.toggle('compact', compact);
        closeMenu();
        expand(null);
        if (move) (compact ? toggle : logo).focus();
    }
    let width = innerWidth;
    window.addEventListener('resize', () => {
        if (width !== innerWidth) {
            width = innerWidth;
            closeMenu();
            if (list.querySelector('.dropdown:focus-within')) list.querySelector('.expanded button')?.focus();
            expand(null);
        }
        fit();
    });
    const observer = new ResizeObserver(fit);
    [bar, logo, list].forEach(el => observer.observe(el));
    window.addEventListener('pagehide', closeMenu);
    fit();
}

function initAccordion() {
    const accordionHeaders = document.querySelectorAll('.accordion-header');

    accordionHeaders.forEach(header => {
        header.addEventListener('click', () => {
            const item = header.parentElement;
            const isActive = item.classList.contains('active');
            item.classList.toggle('active', !isActive);
        });
    });
}

/**
 * モーダル（画像拡大）
 */
function initModal() {
    const modal = document.querySelector('.modal');
    const modalImg = modal?.querySelector('img');
    const modalClose = modal?.querySelector('.modal-close');

    if (!modal) return;

    // ギャラリーアイテムやマップ画像のクリック
    document.querySelectorAll('.gallery-item img, .map-image').forEach(el => {
        el.addEventListener('click', () => {
            const src = el.dataset.modalSrc || el.src;
            if (modalImg) modalImg.src = src;
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        });
    });

    // モーダルを閉じる
    modalClose?.addEventListener('click', () => closeModal());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });

    function closeModal() {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }
}

/**
 * ギャラリータブ
 */
function initGalleryTabs() {
    const tabs = document.querySelectorAll('.gallery-tab');
    const contents = document.querySelectorAll('.gallery-content');

    if (tabs.length === 0) return;

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.tab;
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            contents.forEach(content => {
                content.style.display = content.dataset.year === target ? 'grid' : 'none';
            });
        });
    });
}

// ニュースの旧形式は date のみ。新規登録は publishedAt (+09:00) を使用。
const newsSlug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const newsUrl = slug => '/news/detail.html?' + new URLSearchParams({ slug });
const japanDay = ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);

function newsTime(value) {
    if (typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?\+09:00$/.test(value)) return NaN;
    const ms = Date.parse(value);
    return Number.isFinite(ms) && japanDay(ms) === value.slice(0, 10) ? ms : NaN;
}

function prepareNews(rows) {
    if (!Array.isArray(rows)) throw new TypeError('Invalid news data');
    const counts = new Map();
    for (const row of rows) counts.set(row?.slug, (counts.get(row?.slug) || 0) + 1);
    const articles = [];
    rows.forEach((row, index) => {
        const reject = reason => console.warn('ニュース入力エラー', index + 1, reason);
        if (!newsSlug(row?.slug) || counts.get(row.slug) !== 1) return reject('slug不正・重複');
        if (typeof row.title !== 'string' || !row.title.trim()) return reject('タイトル未設定');
        const legacy = !Object.hasOwn(row, 'publishedAt');
        const published = newsTime(legacy && typeof row.date === 'string'
            ? row.date + 'T00:00:00+09:00' : row.publishedAt);
        if (!Number.isFinite(published) || (row.date !== undefined && row.date !== japanDay(published))) {
            return reject('公開日不正');
        }
        const start = row.pinStartAt === undefined ? published : newsTime(row.pinStartAt);
        const end = legacy && row.pinEndAt === undefined ? Infinity : newsTime(row.pinEndAt);
        let eligible = row.pinned === true;
        if (eligible && !(start < end && published < end)) {
            reject('固定期間不正・終了未設定');
            eligible = false;
        }
        articles.push({ ...row, published, start, end, eligible });
    });
    return articles.sort((a, b) => b.published - a.published);
}

function selectNews(articles, now) {
    const all = articles.filter(item => item.published <= now);
    const pins = all.filter(item => item.eligible && item.start <= now && now < item.end).slice(0, 2);
    const top = [...pins, ...all.filter(item => !pins.includes(item))].slice(0, 5);
    return { all, pins, top };
}

function newsElement(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
}

function newsMeta(item) {
    const category = ['event', 'ticket', 'shop', 'info'].includes(item.category) ? item.category : 'info';
    const date = japanDay(item.published);
    const time = newsElement('time', 'news-date', date.replaceAll('-', '.'));
    time.dateTime = date;
    return [time, newsElement('span', 'news-category cat-' + category, getCategoryLabel(category))];
}

function newsLink(item, fixed) {
    const link = newsElement('a', fixed ? 'news-item pinned' : 'news-item');
    link.href = newsUrl(item.slug);
    link.append(...newsMeta(item), newsElement('span', 'news-item-title', item.title));
    return link;
}

// 元のノードや属性を移植せず、記事に必要な要素だけを作り直す。
function newsBody(content) {
    const body = newsElement('div', 'news-detail-body');
    const template = document.createElement('template');
    template.innerHTML = typeof content === 'string' ? content : '';
    function copy(parent, target, depth) {
        if (depth > 32) return;
        for (const node of parent.childNodes) {
            if (node.nodeType === Node.TEXT_NODE) {
                target.append(node.data);
                continue;
            }
            const tag = node.localName;
            if (!['p', 'br', 'a', 'img', 'strong', 'em'].includes(tag)) continue;
            const el = document.createElement(tag);
            if (tag === 'a' || tag === 'img') {
                const raw = node.getAttribute(tag === 'a' ? 'href' : 'src') || '';
                let url;
                try {
                    if (/^(?:\/(?!\/)|https:\/\/)/i.test(raw) && !/[\\\s\u0000-\u001f]/.test(raw)) {
                        url = new URL(raw, location.origin);
                    }
                } catch { /* 無効な参照は採用しない */ }
                const local = url?.origin === location.origin;
                if (tag === 'img') {
                    if (!local || !/^\/(?:assets\/img|image)\/[\w./-]+\.(?:webp|png|jpe?g|gif)$/i.test(url.pathname)) continue;
                    el.alt = node.getAttribute('alt') || '';
                    el.src = url.href;
                } else {
                    if (!url || url.username || url.password || (!local && url.protocol !== 'https:')) {
                        target.append(node.textContent);
                        continue;
                    }
                    el.href = raw;
                    if (node.getAttribute('target') === '_blank') {
                        el.target = '_blank';
                        el.rel = 'noopener noreferrer';
                    }
                }
            }
            copy(node, el, depth + 1);
            target.append(el);
        }
    }
    copy(template.content, body, 0);
    if (!body.hasChildNodes()) body.textContent = '詳細情報は準備中です。';
    return body;
}

function renderNewsDetail(container, item) {
    if (!item) {
        container.textContent = 'ニュースが見つかりません。';
        return;
    }
    document.title = item.title + ' | ビア博いわき';
    const crumb = document.getElementById('breadcrumb-title');
    if (crumb) crumb.textContent = item.title;
    const header = newsElement('header', 'news-detail-header');
    const meta = newsElement('div', 'news-detail-meta');
    meta.append(...newsMeta(item));
    header.append(meta, newsElement('h1', 'news-detail-title', item.title));
    container.replaceChildren(header, newsBody(item.content));
}

async function initNews() {
    const container = document.querySelector('#news-list, #news-all-list, #news-detail');
    if (!container) return;
    const params = new URLSearchParams(location.search).getAll('slug');
    const slug = params.length === 1 && newsSlug(params[0]) ? params[0] : '';
    if (container.id === 'news-all-list' && params.length) {
        location.replace(newsUrl(slug));
        return;
    }
    const detail = container.id === 'news-detail';
    if (detail && !slug) return renderNewsDetail(container, null);

    let articles;
    try {
        const response = await fetch('/data/news.json');
        if (!response.ok) throw new Error('News HTTP ' + response.status);
        articles = prepareNews(await response.json());
    } catch {
        container.textContent = 'ニュースを読み込めませんでした。時間をおいて再度お試しください。';
        return;
    }

    let timer;
    function refresh() {
        clearTimeout(timer);
        const now = Date.now();
        const { all, pins, top } = selectNews(articles, now);
        if (detail) {
            renderNewsDetail(container, all.find(item => item.slug === slug));
        } else {
            const rows = container.id === 'news-list' ? top : all;
            container.replaceChildren(...rows.map(item => newsLink(item, pins.includes(item))));
            if (!rows.length) container.textContent = '現在、掲載中のニュースはありません。';
        }
        let next = Infinity;
        for (const item of articles) {
            for (const time of [item.published, item.start, item.end]) {
                if (time > now && time < next) next = time;
            }
        }
        if (Number.isFinite(next)) timer = setTimeout(refresh, Math.min(next - now, 2147483647));
    }
    refresh();
    window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}


/**
 * カテゴリラベル
 */
function getCategoryLabel(category) {
    const labels = {
        event: 'イベント',
        ticket: 'チケット',
        shop: '出店',
        info: 'お知らせ'
    };
    return labels[category] || 'お知らせ';
}

/**
 * ショップ・ビール・フード一覧読み込み
 */
async function loadShopsData() {
    const container = document.querySelector('#shops-list');
    if (!container) return;
    try {
        const response = await fetch('../data/shops.json');
        if (!response.ok) {
            const fallbackResponse = await fetch('./data/shops.json');
            if (!fallbackResponse.ok) throw new Error('Shops data not found');
            const shops = await fallbackResponse.json();
            return processShops(container, shops);
        }
        const shops = await response.json();
        return processShops(container, shops);

    } catch (error) {
        console.error('ショップ一覧の読み込みに失敗しました:', error);
        container.innerHTML = '<p>準備中</p>';
    }

    function processShops(container, shops) {
        container.innerHTML = shops.map(shop => `
            <div class="shop-card">
                <div class="shop-logo">
                    ${shop.logo ? `<img src="${shop.logo}" alt="${shop.name}">` : `<span style="font-size: 2rem;">🍺</span>`}
                </div>
                <div class="shop-info">
                    <h3 class="shop-name">${shop.name}</h3>
                    <p class="shop-region">${shop.region}</p>
                    <p class="shop-style">${shop.style}</p>
                    ${shop.sns ? `<a href="${shop.sns}" target="_blank" class="shop-sns">SNS</a>` : ''}
                </div>
        `).join('');
    }
}

async function loadBeersData() {
    const container = document.querySelector('#beers-list');
    if (!container) return;
    try {
        const response = await fetch('../data/beers.json');
        if (!response.ok) {
            const fallbackResponse = await fetch('./data/beers.json');
            if (!fallbackResponse.ok) throw new Error('Beers data not found');
            const beers = await fallbackResponse.json();
            return processBeers(container, beers);
        }
        const beers = await response.json();
        return processBeers(container, beers);

    } catch (error) {
        console.error('ビール一覧の読み込みに失敗しました:', error);
        container.innerHTML = '<p>準備中</p>';
    }

    function processBeers(container, beers) {
        container.innerHTML = beers.map(beer => `
            <div class="card">
                <div class="card-body">
                    <span class="tag tag-primary">${beer.shop}</span>
                    <h3 class="card-title" style="margin-top: 0.5rem;">${beer.name}</h3>
                    <p class="card-text">
                        <strong>スタイル:</strong> ${beer.style}<br>
                        <strong>ABV:</strong> ${beer.abv}<br>
                        <strong>価格:</strong> ${beer.price}
                    </p>
                </div>
        `).join('');
    }
}

async function loadFoodsData() {
    const container = document.querySelector('#foods-list');
    if (!container) return;
    try {
        const response = await fetch('../data/foods.json');
        if (!response.ok) {
            const fallbackResponse = await fetch('./data/foods.json');
            if (!fallbackResponse.ok) throw new Error('Foods data not found');
            const foods = await fallbackResponse.json();
            return processFoods(container, foods);
        }
        const foods = await response.json();
        return processFoods(container, foods);

    } catch (error) {
        console.error('フード一覧の読み込みに失敗しました:', error);
        container.innerHTML = '<p>準備中</p>';
    }

    function processFoods(container, foods) {
        container.innerHTML = foods.map(food => `
            <div class="card">
                <div class="card-body">
                    <span class="tag">${food.shop}</span>
                    <h3 class="card-title" style="margin-top: 0.5rem;">${food.name}</h3>
                    <p class="card-text">
                        <strong>価格:</strong> ${food.price}
                        ${food.allergen ? `<br><small>⚠️ ${food.allergen}</small>` : ''}
                    </p>
            </div>
        `).join('');
    }
}

// データ読み込み実行
if (document.querySelector('#shops-list')) loadShopsData();
if (document.querySelector('#beers-list')) loadBeersData();
if (document.querySelector('#foods-list')) loadFoodsData();
