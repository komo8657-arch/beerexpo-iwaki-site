export function initImageViewer() {
    const images = document.querySelectorAll('img[data-modal-src]');
    if (!images.length) return;

    const dialog = document.createElement('dialog');
    dialog.className = 'image-viewer';
    dialog.setAttribute('aria-labelledby', 'picture-title');
    dialog.setAttribute('aria-describedby', 'picture-help');
    dialog.innerHTML = `
        <div class="picture-bar">
            <strong id="picture-title"></strong>
            <div class="picture-controls">
                <button type="button" data-action="out" aria-label="縮小">−</button>
                <output aria-label="初期表示に対する倍率"></output>
                <button type="button" data-action="in" aria-label="拡大">＋</button>
                <button type="button" data-action="fit" aria-label="画像全体を表示">全体</button>
                <button type="button" data-action="reset" aria-label="倍率と位置をリセット">初期</button>
            </div>
            <button type="button" data-action="close" autofocus aria-label="画像を閉じる">閉じる ×</button>
        </div>
        <div class="picture-stage"><img draggable="false" alt=""></div>
        <div id="picture-help">ピンチ・ホイールで拡大縮小　ドラッグ・矢印キーで移動</div>`;
    document.body.append(dialog);
    const stage = dialog.querySelector('.picture-stage');
    const photo = stage.querySelector('img');
    const pointers = new Map();
    let source, width, fit, start, limit, x, y, background, dismissOnClick;
    let previousWidth, previousHeight;
    const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
    const ratio = () => source.naturalHeight / source.naturalWidth;
    const bound = (value, space, size) => size <= space ? (space - size) / 2 : clamp(value, space - size, 0);

    function paint() {
        x = bound(x, stage.clientWidth, width);
        y = bound(y, stage.clientHeight, width * ratio());
        photo.style.width = width + 'px';
        photo.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        const output = dialog.querySelector('output');
        const value = Math.round(100 * width / start) + '%';
        if (output.value !== value) output.value = value;
        dialog.querySelector('[data-action="out"]').setAttribute('aria-disabled', width <= fit);
        dialog.querySelector('[data-action="in"]').setAttribute('aria-disabled', width >= limit);
    }

    function reset(size) {
        width = size;
        x = (stage.clientWidth - width) / 2;
        y = 0;
        paint();
    }

    // Keep the same point of the original under the pointer or pinch midpoint.
    function zoom(size, anchor, to = anchor) {
        const next = clamp(size, fit, limit);
        x = to.x - (anchor.x - x) * next / width;
        y = to.y - (anchor.y - y) * next / width;
        width = next;
        paint();
    }

    function layout(first = false) {
        if (!dialog.open) return;
        const w = stage.clientWidth, h = stage.clientHeight;
        if (!first && previousWidth === w && previousHeight === h) return;
        pointers.clear();
        background = null;
        const atStart = first || (width === start && y >= 0);
        const wasFit = width === fit && width !== start;
        const oldStart = start;
        fit = Math.max(1, Math.min(w - 16, (h - 16) / ratio(), source.naturalWidth));
        start = Math.max(fit, source.getBoundingClientRect().width);
        limit = start < source.naturalWidth ? source.naturalWidth : start * 1.5;
        if (atStart || wasFit) reset(wasFit ? fit : start);
        else zoom(start * width / oldStart, {x:previousWidth/2, y:previousHeight/2}, {x:w/2, y:h/2});
        previousWidth = w;
        previousHeight = h;
    }
    new ResizeObserver(() => layout()).observe(stage);

    function close() {
        if (!dialog.open) return;
        pointers.clear();
        background = null;
        document.documentElement.classList.remove('picture-open');
        dialog.close();
        source.focus({preventScroll:true});
    }
    dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
    window.addEventListener('pagehide', close);
    for (const image of images) {
        image.tabIndex = 0;
        image.setAttribute('role', 'button');
        image.setAttribute('aria-haspopup', 'dialog');
        image.setAttribute('aria-label', image.alt + 'を拡大');
        image.addEventListener('keydown', e => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            if (!e.repeat) image.click();
        });
        image.addEventListener('click', () => {
            if (!image.naturalWidth || document.querySelector('dialog[open]')) return;
            dismissOnClick = false;
            source = image;
            photo.alt = image.alt;
            photo.src = image.dataset.modalSrc;
            dialog.querySelector('strong').textContent = image.alt;
            document.documentElement.classList.add('picture-open');
            dialog.showModal();
            layout(true);
        });
    }

    const center = () => ({x:stage.clientWidth/2, y:stage.clientHeight/2});
    dialog.addEventListener('click', e => {
        switch (e.target.dataset.action) {
            case 'close': close(); break;
            case 'in': zoom(width * 1.5, center()); break;
            case 'out': zoom(width / 1.5, center()); break;
            case 'fit': reset(fit); break;
            case 'reset': reset(start); break;
        }
    });
    dialog.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Tab') {
            const buttons = [...dialog.querySelectorAll('button')];
            const at = Math.max(0, buttons.indexOf(document.activeElement));
            e.preventDefault();
            buttons[(at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
        }
        const move = {ArrowLeft:[72,0], ArrowRight:[-72,0], ArrowDown:[0,-72], ArrowUp:[0,72]}[e.key];
        if (move) {
            e.preventDefault();
            x += move[0];
            y += move[1];
            paint();
        }
    });

    function local(e) {
        const r = stage.getBoundingClientRect();
        return {x:e.clientX - r.left, y:e.clientY - r.top};
    }
    stage.addEventListener('wheel', e => {
        if (e.ctrlKey || e.metaKey || !e.deltaY) return;
        e.preventDefault();
        const delta = e.deltaY * (e.deltaMode ? 16 : 1);
        zoom(width * Math.exp(clamp(-delta / 420, -.45, .45)), local(e));
    }, {passive:false});

    function gesture() {
        const [a,b] = pointers.values();
        if (!b) return {...a, distance:1};
        return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, distance:Math.max(1, Math.hypot(a.x-b.x, a.y-b.y))};
    }
    stage.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        dismissOnClick = false;
        e.preventDefault();
        background = !pointers.size && e.target === stage ? local(e) : null;
        pointers.set(e.pointerId, local(e));
        stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
        if (!pointers.has(e.pointerId)) return;
        const before = gesture(), point = local(e);
        if (background && Math.hypot(point.x-background.x, point.y-background.y) > 5) background = null;
        pointers.set(e.pointerId, point);
        const after = gesture();
        if (!background) zoom(width * after.distance / before.distance, before, after);
    });
    function release(e) {
        if (!pointers.delete(e.pointerId)) return;
        const point = local(e);
        dismissOnClick = background && e.type === 'pointerup' &&
            Math.hypot(point.x-background.x, point.y-background.y) <= 5;
        background = null;
    }
    // Dismiss only after the pointer's compatibility click, so it cannot blur the trigger.
    stage.addEventListener('click', () => {
        if (dismissOnClick) close();
        dismissOnClick = false;
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(name, release);
}