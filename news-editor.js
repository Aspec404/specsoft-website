/* SPECSOFT(R) News editor (news-editor.js)
   Admin-only helper: wraps a <textarea> with a formatting toolbar and a live preview.
   Loads news-md.js and news.css by itself. Nothing here is a security measure: the public pages
   re-render the text safely, and the database re-checks every save. */
(function () {
    'use strict';
    if (window.SpecNewsEditor) return;

    var MAX = 4000;
    var SWATCHES = ['#ff5c5c', '#ff9f43', '#feca57', '#1dd1a1', '#48dbfb', '#54a0ff', '#a29bfe', '#ff6bd6', '#ffffff', '#9aa0a6'];

    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined) n.textContent = text;
        return n;
    }
    function loadScript(src) {
        return new Promise(function (ok) {
            var s = document.createElement('script');
            s.src = src; s.onload = ok; s.onerror = ok;           // a miss just means no preview
            document.head.appendChild(s);
        });
    }
    function loadCss(href) {
        return new Promise(function (ok) {
            var l = document.createElement('link');
            l.rel = 'stylesheet'; l.href = href; l.onload = ok; l.onerror = ok;
            document.head.appendChild(l);
        });
    }

    var ready = Promise.all([
        window.SpecNewsMd ? null : loadScript('news-md.js?v=2'),
        document.querySelector('link[href^="news.css"]') ? null : loadCss('news.css?v=2')
    ]);

    function mount(ta) {
        var wrap = el('div', 'ne');
        var bar = el('div', 'ne-bar');
        var colorRow = el('div', 'ne-colors');
        colorRow.hidden = true;
        var preview = el('div', 'nw-body ne-prev');
        var count = el('span', 'ne-count');
        var timer = null;

        function fire() { ta.dispatchEvent(new Event('input', { bubbles: true })); }
        function edit(start, end, replacement, selStart, selEnd) {
            var v = ta.value;
            ta.value = v.slice(0, start) + replacement + v.slice(end);
            ta.focus();
            ta.setSelectionRange(selStart, selEnd);
            fire();
        }
        function surround(before, after, placeholder) {
            var s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || placeholder;
            edit(s, e, before + sel + after, s + before.length, s + before.length + sel.length);
        }
        function prefixLines(prefixer) {
            var v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
            var from = v.lastIndexOf('\n', s - 1) + 1;
            var toIdx = v.indexOf('\n', e); var to = toIdx < 0 ? v.length : toIdx;
            var out = v.slice(from, to).split('\n').map(function (l, i) { return prefixer(l, i); }).join('\n');
            edit(from, to, out, from, from + out.length);
        }
        function link() {
            var s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || 'link text';
            var text = '[' + sel + '](https://)';
            var urlStart = s + sel.length + 3;
            edit(s, e, text, urlStart, urlStart + 8);
        }
        function dropdown() {
            var s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || 'Hidden text goes here.';
            var head = (s > 0 && ta.value.charAt(s - 1) !== '\n' ? '\n' : '') + ':::dropdown ';
            var title = 'Click to open';
            var text = head + title + '\n' + sel + '\n:::\n';
            edit(s, e, text, s + head.length, s + head.length + title.length);
        }
        function color(hex) { surround('[c=' + hex + ']', '[/c]', 'colored text'); }

        var BTNS = [
            ['B', 'Bold (Ctrl+B)', 'ne-b', function () { surround('**', '**', 'bold text'); }],
            ['I', 'Italic (Ctrl+I)', 'ne-i', function () { surround('*', '*', 'italic text'); }],
            ['BI', 'Bold + italic', 'ne-bi', function () { surround('***', '***', 'bold italic'); }],
            ['U', 'Underline (Ctrl+U)', 'ne-u', function () { surround('__', '__', 'underlined'); }],
            ['S', 'Strikethrough', 'ne-s', function () { surround('~~', '~~', 'struck out'); }],
            null,
            ['A', 'Text color', 'ne-a', function () { colorRow.hidden = !colorRow.hidden; }],
            ['Dropdown', 'Collapsible dropdown box', '', dropdown],
            null,
            ['H', 'Heading', '', function () { prefixLines(function (l) { return /^#{1,3}\s/.test(l) ? l.replace(/^#{1,3}\s/, '') : '## ' + l; }); }],
            ['\u2022', 'Bullet list', '', function () { prefixLines(function (l) { return /^-\s/.test(l) ? l.slice(2) : '- ' + l; }); }],
            ['1.', 'Numbered list', '', function () { prefixLines(function (l, i) { return /^\d+\.\s/.test(l) ? l.replace(/^\d+\.\s/, '') : (i + 1) + '. ' + l; }); }],
            ['\u201C', 'Quote', '', function () { prefixLines(function (l) { return /^>\s/.test(l) ? l.slice(2) : '> ' + l; }); }],
            ['Link', 'Link', '', link],
            ['</>', 'Code', '', function () { surround('`', '`', 'code'); }]
        ];
        BTNS.forEach(function (b) {
            if (!b) { bar.appendChild(el('span', 'ne-sep')); return; }
            var btn = el('button', 'ne-btn ' + b[2], b[0]);
            btn.type = 'button'; btn.title = b[1]; btn.setAttribute('aria-label', b[1]);
            btn.addEventListener('mousedown', function (e) { e.preventDefault(); });   // keep the text selection
            btn.addEventListener('click', b[3]);
            bar.appendChild(btn);
        });

        SWATCHES.forEach(function (hex) {
            var sw = el('button', 'ne-sw'); sw.type = 'button'; sw.style.background = hex; sw.title = hex; sw.setAttribute('aria-label', 'Color ' + hex);
            sw.addEventListener('mousedown', function (e) { e.preventDefault(); });
            sw.addEventListener('click', function () { color(hex); });
            colorRow.appendChild(sw);
        });
        var custom = el('input', 'ne-pick'); custom.type = 'color'; custom.value = '#ff5c5c'; custom.title = 'Pick any color';
        var apply = el('button', 'ne-btn', 'Use'); apply.type = 'button';
        apply.addEventListener('mousedown', function (e) { e.preventDefault(); });
        apply.addEventListener('click', function () { color(custom.value); });
        colorRow.appendChild(custom); colorRow.appendChild(apply);

        function paint() {
            while (preview.firstChild) preview.removeChild(preview.firstChild);
            var v = ta.value;
            if (!v.trim()) { preview.appendChild(el('p', 'ne-prev-empty', 'Nothing to preview yet.')); }
            else if (window.SpecNewsMd) preview.appendChild(window.SpecNewsMd.render(v));
            else preview.appendChild(el('p', '', v));
            count.textContent = v.length + ' / ' + MAX;
            count.classList.toggle('is-over', v.length > MAX);
        }
        ta.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(paint, 90); });
        ta.addEventListener('keydown', function (e) {
            if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
            var k = e.key.toLowerCase();
            if (k === 'b') { e.preventDefault(); surround('**', '**', 'bold text'); }
            else if (k === 'i') { e.preventDefault(); surround('*', '*', 'italic text'); }
            else if (k === 'u') { e.preventDefault(); surround('__', '__', 'underlined'); }
        });

        var help = el('details', 'ne-help');
        help.appendChild(el('summary', '', 'Formatting guide'));
        help.appendChild(el('pre', '', [
            '**bold**   *italic*   ***bold italic***   __underline__   ~~strike~~',
            '[c=#ff5c5c]colored text[/c]      [link text](https://example.com)',
            '## Heading      > quote      - bullet      1. numbered      ---',
            ':::dropdown Title',
            'Hidden text, any formatting works in here.',
            ':::',
            '`code`      \\* shows a plain star'
        ].join('\n')));

        ta.classList.add('ne-ta');
        wrap.appendChild(bar);
        wrap.appendChild(colorRow);
        wrap.appendChild(ta);
        var meta = el('div', 'ne-meta'); meta.appendChild(el('span', 'ne-label', 'LIVE PREVIEW')); meta.appendChild(count);
        wrap.appendChild(meta);
        wrap.appendChild(preview);
        wrap.appendChild(help);
        paint();
        return wrap;
    }


    /* ---------- thumbnail + banner picker ---------- */
    var PICK_TYPES = /^image\/(png|jpeg|webp|gif)$/;
    var LIMIT_BYTES = 5 * 1024 * 1024;

    function decode(file) {
        if (window.createImageBitmap) return createImageBitmap(file);
        return new Promise(function (ok, bad) {
            var url = URL.createObjectURL(file), im = new Image();
            im.onload = function () { URL.revokeObjectURL(url); ok(im); };
            im.onerror = function () { URL.revokeObjectURL(url); bad(new Error('decode')); };
            im.src = url;
        });
    }
    function toBlob(canvas, type, q) {
        return new Promise(function (ok) { canvas.toBlob(ok, type, q); });
    }
    // shrink before upload: thumbnails become a centered 512 square, banners are capped at 1600 wide
    async function prepare(file, kind) {
        if (!PICK_TYPES.test(file.type)) throw new Error('Use a PNG, JPG, WebP or GIF image.');
        if (file.type === 'image/gif') {
            if (file.size > LIMIT_BYTES) throw new Error('GIFs can be 5 MB at most.');
            return { blob: file, ext: 'gif' };                       // keep animations untouched
        }
        if (file.size > 25 * 1024 * 1024) throw new Error('That image is huge. Pick one under 25 MB.');
        var img;
        try { img = await decode(file); } catch (e) { throw new Error('That image could not be read.'); }
        var w = img.width, h = img.height, sx = 0, sy = 0, sw = w, sh = h, ow, oh;
        if (kind === 'thumb') {
            var side = Math.min(w, h);
            sx = Math.floor((w - side) / 2); sy = Math.floor((h - side) / 2); sw = sh = side;
            ow = oh = Math.min(512, side);
        } else {
            var scale = Math.min(1, 1600 / w);
            ow = Math.max(1, Math.round(w * scale)); oh = Math.max(1, Math.round(h * scale));
        }
        var cv = document.createElement('canvas'); cv.width = ow; cv.height = oh;
        cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, ow, oh);
        if (img.close) img.close();
        var blob = await toBlob(cv, 'image/webp', 0.86);
        if (!blob) throw new Error('That image could not be converted.');
        if (blob.size > LIMIT_BYTES) throw new Error('Still over 5 MB after shrinking. Try a smaller image.');
        var ext = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }[blob.type] || 'webp';
        return { blob: blob, ext: ext };
    }

    // opts: { thumb, banner (current urls), upload(blob, ext) -> url or null, toast(msg, bad) }
    function media(opts) {
        var vals = { thumb: opts.thumb || null, banner: opts.banner || null };
        var busyCount = 0;
        var root = el('div', 'ne-media');

        function slot(kind, label, hint) {
            var wrapEl = el('div', 'ne-slot ne-slot--' + kind);
            wrapEl.appendChild(el('span', 'ne-slot-label', label));
            var row = el('div', 'ne-slot-wrap');
            var box = el('div', 'ne-slot-box');
            var side = el('div', 'ne-slot-side');
            var btns = el('div', 'ne-slot-btns');
            var pick = el('button', 'ne-btn', 'Choose image'); pick.type = 'button';
            var rm = el('button', 'ne-btn', 'Remove'); rm.type = 'button';
            var file = el('input'); file.type = 'file'; file.accept = 'image/png,image/jpeg,image/webp,image/gif'; file.hidden = true;
            btns.appendChild(pick); btns.appendChild(rm);
            side.appendChild(btns); side.appendChild(el('span', 'ne-slot-hint', hint));
            row.appendChild(box); row.appendChild(side);
            wrapEl.appendChild(row); wrapEl.appendChild(file);

            function paintSlot() {
                while (box.firstChild) box.removeChild(box.firstChild);
                var url = vals[kind];
                if (url) {
                    var im = document.createElement('img'); im.alt = ''; im.src = url;
                    im.addEventListener('error', function () { im.remove(); box.appendChild(document.createTextNode('Preview could not load. Is the news-media bucket public?')); });
                    box.appendChild(im);
                } else box.appendChild(document.createTextNode('No image'));
                pick.textContent = url ? 'Replace' : 'Choose image';
                rm.hidden = !url;
            }
            pick.addEventListener('click', function () { file.click(); });
            rm.addEventListener('click', function () { vals[kind] = null; paintSlot(); });
            file.addEventListener('change', async function () {
                var f = file.files && file.files[0];
                file.value = '';
                if (!f) return;
                busyCount++; box.classList.add('is-busy'); pick.disabled = rm.disabled = true;
                try {
                    var prepped = await prepare(f, kind);
                    var url = await opts.upload(prepped.blob, prepped.ext);
                    if (url) vals[kind] = url;
                } catch (err) {
                    if (opts.toast) opts.toast(err && err.message ? err.message : 'Upload failed.', true);
                } finally {
                    busyCount--; box.classList.remove('is-busy'); pick.disabled = rm.disabled = false; paintSlot();
                }
            });
            paintSlot();
            return wrapEl;
        }

        root.appendChild(slot('thumb', 'THUMBNAIL', 'Small square next to the text. Cropped to the middle square and shrunk to 512 px.'));
        root.appendChild(slot('banner', 'BANNER', 'Wide strip across the top of the post. Shown at 8:3, so keep the important part in the middle.'));
        return {
            node: root,
            get: function () { return { thumb: vals.thumb, banner: vals.banner }; },
            busy: function () { return busyCount > 0; }
        };
    }

    window.SpecNewsEditor = { ready: ready, mount: mount, media: media, max: MAX };
})();
