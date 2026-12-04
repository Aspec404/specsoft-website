/* SPECSOFT(R) News (news.js)
   Shows published news on index.html and community.html.
   - Billboard: a section injected under the hero (index) / under the ticker (community).
   - Popout: a dismissible card in the middle of the screen, once per news item.
   Reads only PUBLIC data (published rows). All text goes in with textContent, never innerHTML. */
(function () {
    'use strict';
    if (window.__specNews) return;
    window.__specNews = true;

    var CFG = window.SPECSOFT_CONFIG || {
        SUPABASE_URL: 'https://mcpjjmbvuzclzrniunkq.supabase.co',
        SUPABASE_ANON_KEY: 'sb_publishable_uuybm3j2xZ0wdrbIhxANCQ_QApPdkv7'
    };
    var PAGE = /community/i.test(location.pathname) ? 'community' : 'index';
    var SEEN_KEY = 'specsoft-news-seen';

    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined && text !== null) n.textContent = text;
        return n;
    }

    function seenGet() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch (e) { return []; } }
    function seenAdd(k) {
        try { var s = seenGet(); if (s.indexOf(k) < 0) s.push(k); localStorage.setItem(SEEN_KEY, JSON.stringify(s.slice(-60))); } catch (e) { /* private mode */ }
    }
    function keyOf(n) { return n.id + ':' + (n.published_at || ''); }

    function dateText(iso) {
        try { return new Date(iso).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return ''; }
    }

    function paragraphs(into, text) {
        // formatted (markdown-style) rendering from news-md.js; plain paragraphs if it could not load
        if (window.SpecNewsMd) { into.appendChild(window.SpecNewsMd.render(text)); return; }
        String(text || '').split(/\n{1,}/).forEach(function (line) {
            if (line.trim()) into.appendChild(el('p', '', line.trim()));
        });
    }

    // images must live in our own news-media bucket (the database enforces this too)
    var IMG_RE = /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/news-media\/[A-Za-z0-9._\/-]+$/;
    function pic(url, cls) {
        if (typeof url !== 'string' || !IMG_RE.test(url)) return null;
        var i = document.createElement('img');
        i.className = cls; i.src = url; i.alt = '';
        i.loading = 'lazy'; i.decoding = 'async'; i.referrerPolicy = 'no-referrer';
        i.addEventListener('error', function () { i.remove(); });
        return i;
    }

    // attachments: our own news-attachments bucket only
    var ATT_RE = /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/news-attachments\/[A-Za-z0-9._\/-]+$/;
    function sizeText(b) {
        b = Number(b) || 0;
        if (b < 1024) return b + ' B';
        if (b < 1048576) return Math.round(b / 1024) + ' KB';
        return (b / 1048576).toFixed(1) + ' MB';
    }
    function attachmentsNode(list) {
        if (!Array.isArray(list) || !list.length) return null;
        var good = list.filter(function (a) {
            return a && typeof a.url === 'string' && ATT_RE.test(a.url) && typeof a.name === 'string' && ['image', 'video', 'file'].indexOf(a.kind) >= 0;
        }).slice(0, 8);
        if (!good.length) return null;

        var wrap = el('div', 'nw-att');
        var images = good.filter(function (a) { return a.kind === 'image'; });
        if (images.length) {
            var gal = el('div', 'nw-gallery' + (images.length === 1 ? ' is-single' : ''));
            images.forEach(function (a) {
                var link = el('a', 'nw-shot');
                link.href = a.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
                link.setAttribute('aria-label', 'Open image: ' + a.name);
                var im = document.createElement('img');
                im.src = a.url; im.alt = a.name; im.loading = 'lazy'; im.decoding = 'async'; im.referrerPolicy = 'no-referrer';
                im.addEventListener('error', function () { link.remove(); });
                link.appendChild(im); gal.appendChild(link);
            });
            wrap.appendChild(gal);
        }
        good.forEach(function (a) {
            if (a.kind === 'video') {
                var v = document.createElement('video');
                v.className = 'nw-video'; v.src = a.url; v.controls = true; v.preload = 'metadata'; v.playsInline = true;
                v.setAttribute('aria-label', a.name);
                wrap.appendChild(v);
            }
        });
        good.forEach(function (a) {
            if (a.kind !== 'file') return;
            var f = el('a', 'nw-file');
            f.href = a.url + '?download=' + encodeURIComponent(a.name);
            f.target = '_blank'; f.rel = 'noopener noreferrer';
            var ext = (/\.([A-Za-z0-9]{1,5})$/.exec(a.name) || [])[1];
            f.appendChild(el('span', 'nw-file-ext', (ext || 'file').toUpperCase()));
            var info = el('span', 'nw-file-info');
            info.appendChild(el('span', 'nw-file-name', a.name));
            info.appendChild(el('span', 'nw-file-size', sizeText(a.size)));
            f.appendChild(info);
            wrap.appendChild(f);
        });
        return wrap.firstChild ? wrap : null;
    }

    // headline icon: a built-in name (i:bell) or an https image link
    var ICON_URL = /^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[^\s"'<>\\]*)?$/;
    function iconNode(v) {
        if (typeof v !== 'string' || v.length > 300) return null;
        var w = el('span', 'nw-ico');
        if (v.indexOf('i:') === 0) {
            var s = window.SpecNewsIcons ? window.SpecNewsIcons.svg(v.slice(2)) : null;
            if (!s) return null;
            w.appendChild(s); return w;
        }
        if (!ICON_URL.test(v)) return null;
        var im = document.createElement('img');
        im.src = v; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.referrerPolicy = 'no-referrer';
        im.addEventListener('error', function () { w.remove(); });
        w.classList.add('nw-ico--img'); w.appendChild(im); return w;
    }
    // load the emoji set only when a post actually contains an emoji
    var EMOJI_ANY = /[\u2190-\u2BFF\u{1F000}-\u{1FAFF}]/u;
    function ensureEmoji(rows) {
        var need = rows.some(function (r) { return EMOJI_ANY.test(String(r.title || '') + String(r.message || '')); });
        if (!need || window.SpecNewsEmoji) return Promise.resolve();
        return new Promise(function (ok) {
            var sc = document.createElement('script');
            sc.src = 'news-emoji.js?v=4'; sc.onload = ok; sc.onerror = ok;
            document.head.appendChild(sc);
        });
    }
    function ensureIcons(rows) {
        var need = rows.some(function (r) { return r.extra && typeof r.extra.icon === 'string' && r.extra.icon.indexOf('i:') === 0; });
        if (!need || window.SpecNewsIcons) return Promise.resolve();
        return new Promise(function (ok) {
            var sc = document.createElement('script');
            sc.src = 'news-icons.js?v=3'; sc.onload = ok; sc.onerror = ok;
            document.head.appendChild(sc);
        });
    }

    // banner on top, optional thumbnail beside the text
    function fill(container, n, meta) {
        var ex = n.extra && typeof n.extra === 'object' ? n.extra : {};
        var banner = pic(ex.banner, 'nw-banner'), thumb = pic(ex.thumb, 'nw-thumb');
        if (banner) { container.appendChild(banner); container.classList.add('has-banner'); }
        var row = el('div', 'nw-row');
        if (thumb) row.appendChild(thumb);
        var main = el('div', 'nw-main');
        main.appendChild(meta);
        var head = el('h3', 'nw-title');
        var ic = iconNode(ex.icon);
        if (ic) head.appendChild(ic);
        if (window.SpecNewsEmoji) window.SpecNewsEmoji.append(head, n.title); else head.appendChild(document.createTextNode(n.title));
        main.appendChild(head);
        var body = el('div', 'nw-body');
        paragraphs(body, n.message);
        if (body.firstChild) main.appendChild(body);
        row.appendChild(main);
        container.appendChild(row);
        var at = attachmentsNode(ex.attachments);
        if (at) container.appendChild(at);
    }

    function ensureMd() {
        if (window.SpecNewsMd) return Promise.resolve();
        return new Promise(function (ok) {
            var sc = document.createElement('script');
            sc.src = 'news-md.js?v=2'; sc.onload = ok; sc.onerror = ok;
            document.head.appendChild(sc);
        });
    }

    async function load() {
        // Keep the page filter client-side. PostgREST array-containment filters
        // are easy to break with URL encoding, which made the whole widget vanish
        // on both pages when the request returned a 400.
        var params = new URLSearchParams({
            select: 'id,type,title,message,pages,extra,published_at',
            status: 'eq.published',
            order: 'published_at.desc',
            limit: '30'
        });
        var url = CFG.SUPABASE_URL + '/rest/v1/news?' + params.toString();
        var res = await fetch(url, { headers: { apikey: CFG.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + CFG.SUPABASE_ANON_KEY } });
        if (!res.ok) {
            console.error('[SPECSOFT News] Could not load published news:', res.status, await res.text());
            return [];
        }
        var rows = await res.json();
        return Array.isArray(rows) ? rows.filter(function (n) {
            return Array.isArray(n.pages) && n.pages.indexOf(PAGE) >= 0;
        }) : [];
    }

    /* ---------- billboard ---------- */
    function renderBillboard(items, state) {
        var anchor = document.getElementById(PAGE === 'community' ? 'what-we-do' : 'about');
        if (!anchor || !anchor.parentNode) return;

        var wrap = el('section', 'nw-board');
        wrap.id = 'news';
        wrap.setAttribute('aria-label', 'News');
        var head = el('div', 'nw-head');
        head.appendChild(el('span', 'nw-label', '// NEWS'));
        head.appendChild(el('span', 'nw-rule'));
        wrap.appendChild(head);

        var list = el('div', 'nw-list');
        items.slice(0, 3).forEach(function (n, i) {
            var card = el('article', 'nw-card');
            var meta = el('div', 'nw-meta');
            if (i === 0) meta.appendChild(el('span', 'nw-pill', 'LATEST'));
            meta.appendChild(el('span', 'nw-date', dateText(n.published_at)));
            fill(card, n, meta);
            list.appendChild(card);
        });
        if (!items.length) {
            list.appendChild(el('p', 'nw-empty', state || 'No news posts are published yet.'));
        }
        wrap.appendChild(list);
        anchor.parentNode.insertBefore(wrap, anchor);
    }

    /* ---------- popout ---------- */
    function renderPopout(items) {
        var queue = items.filter(function (n) { return seenGet().indexOf(keyOf(n)) < 0; }).slice(0, 3);
        if (!queue.length) return;

        function showNext() {
            var n = queue.shift();
            if (!n) return;
            var opener = document.activeElement;

            var back = el('div', 'nw-back');
            var box = el('div', 'nw-pop');
            box.setAttribute('role', 'dialog');
            box.setAttribute('aria-modal', 'true');
            box.setAttribute('aria-label', n.title);

            var x = el('button', 'nw-x', '\u00D7');
            x.type = 'button';
            x.setAttribute('aria-label', 'Close news');
            box.appendChild(x);

            var meta = el('div', 'nw-meta');
            meta.appendChild(el('span', 'nw-pill', 'NEWS'));
            meta.appendChild(el('span', 'nw-date', dateText(n.published_at)));
            fill(box, n, meta);

            var ok = el('button', 'nw-ok', queue.length ? 'NEXT' : 'GOT IT');
            ok.type = 'button';
            box.appendChild(ok);
            back.appendChild(box);
            document.body.appendChild(back);

            requestAnimationFrame(function () { back.classList.add('is-in'); });
            ok.focus();

            function close() {
                seenAdd(keyOf(n));
                document.removeEventListener('keydown', onKey, true);
                back.classList.remove('is-in');
                setTimeout(function () {
                    back.remove();
                    if (opener && opener.focus && document.contains(opener)) { try { opener.focus(); } catch (e) { /* gone */ } }
                    showNext();
                }, 220);
            }
            function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
            document.addEventListener('keydown', onKey, true);
            x.addEventListener('click', close);
            ok.addEventListener('click', close);
            back.addEventListener('mousedown', function (e) { if (e.target === back) close(); });
        }
        setTimeout(showNext, 1400);
    }

    async function boot() {
        var rows = [];
        var errorMessage = '';
        try { rows = await load(); } catch (e) {
            console.error('[SPECSOFT News] Request failed:', e);
            errorMessage = 'News is temporarily unavailable.';
        }
        await ensureMd();
        await ensureIcons(rows);
        await ensureEmoji(rows);
        renderBillboard(rows.filter(function (n) { return n.type === 'billboard' || n.type === 'both'; }), errorMessage);
        renderPopout(rows.filter(function (n) { return n.type === 'popout' || n.type === 'both'; }));
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
