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
        window.SpecNewsIcons ? null : loadScript('news-icons.js?v=3'),
        window.SpecNewsEmoji ? null : loadScript('news-emoji.js?v=4'),
        document.querySelector('link[href^="news.css"]') ? null : loadCss('news.css?v=2')
    ]);

    function mount(ta) {
        var wrap = el('div', 'ne');
        var bar = el('div', 'ne-bar');
        var colorRow = el('div', 'ne-colors');
        colorRow.hidden = true;
        var emojiRow = el('div', 'ne-emoji');
        emojiRow.hidden = true;
        var emojiBuilt = false;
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
            ['A', 'Text color', 'ne-a', function () { emojiRow.hidden = true; colorRow.hidden = !colorRow.hidden; }],
            ['Emoji', 'Fluent emoji', 'ne-emo', function () { colorRow.hidden = true; emojiRow.hidden = !emojiRow.hidden; if (!emojiRow.hidden) buildEmoji(); }],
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

        // Fluent emoji picker. It inserts the normal emoji character; the site draws it as a Fluent image.
        function buildEmoji() {
            if (emojiBuilt) return;
            emojiBuilt = true;
            var Emo = window.SpecNewsEmoji;
            if (!Emo) { emojiRow.appendChild(el('span', 'ne-emoji-note', 'The emoji set could not load. Check that news-emoji.js is uploaded.')); return; }
            var search = el('input', 'ne-emoji-search'); search.type = 'search'; search.placeholder = 'Search emoji (fire, heart, party...)';
            search.setAttribute('aria-label', 'Search emoji');
            var tabs = el('div', 'ne-emoji-tabs');
            var grid = el('div', 'ne-emoji-grid');
            var group = 'All';

            function filter() {
                var q = search.value.trim().toLowerCase();
                grid.querySelectorAll('.ne-emoji-cell').forEach(function (c) {
                    c.hidden = (group !== 'All' && c.dataset.g !== group) || (q && c.dataset.find.indexOf(q) < 0);
                });
            }
            ['All'].concat(Emo.groups).forEach(function (g) {
                var b = el('button', 'ne-btn' + (g === 'All' ? ' is-on' : ''), g); b.type = 'button';
                b.addEventListener('click', function () {
                    group = g;
                    tabs.querySelectorAll('.ne-btn').forEach(function (x) { x.classList.toggle('is-on', x === b); });
                    filter();
                });
                tabs.appendChild(b);
            });
            Emo.list.forEach(function (e) {
                var cell = el('button', 'ne-emoji-cell'); cell.type = 'button';
                cell.dataset.g = e.g; cell.dataset.find = (e.n + ' ' + e.k).toLowerCase();
                cell.title = e.n; cell.setAttribute('aria-label', e.n);
                cell.appendChild(Emo.img(e));
                cell.addEventListener('mousedown', function (ev) { ev.preventDefault(); });   // keep the cursor spot
                cell.addEventListener('click', function () {
                    var txt = Emo.insertText(e), s = ta.selectionStart, en = ta.selectionEnd;
                    edit(s, en, txt, s + txt.length, s + txt.length);
                });
                grid.appendChild(cell);
            });
            search.addEventListener('input', filter);
            emojiRow.appendChild(search); emojiRow.appendChild(tabs); emojiRow.appendChild(grid);
            emojiRow.appendChild(el('span', 'ne-emoji-note', 'Microsoft Fluent Emoji (MIT license). Visitors see them as Fluent images; if one cannot load, their own emoji shows instead.'));
        }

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
        wrap.appendChild(emojiRow);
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
    var ATT_LIMIT = 25 * 1024 * 1024;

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
        var limit = kind === 'attach' ? ATT_LIMIT : LIMIT_BYTES, limitText = kind === 'attach' ? '25 MB' : '5 MB';
        if (!PICK_TYPES.test(file.type)) throw new Error('Use a PNG, JPG, WebP or GIF image.');
        if (file.type === 'image/gif') {
            if (file.size > limit) throw new Error('GIFs can be ' + limitText + ' at most.');
            return { blob: file, ext: 'gif' };                       // keep animations untouched
        }
        if (file.size > 25 * 1024 * 1024) throw new Error('That image is huge. Pick one under 25 MB.');
        var img;
        try { img = await decode(file); } catch (e) { throw new Error('That image could not be read.'); }
        var w = img.width, h = img.height, sx = 0, sy = 0, sw = w, sh = h, ow, oh;
        if (kind === 'thumb' || kind === 'icon') {
            var side = Math.min(w, h);
            sx = Math.floor((w - side) / 2); sy = Math.floor((h - side) / 2); sw = sh = side;
            ow = oh = Math.min(kind === 'icon' ? 256 : 512, side);
        } else {
            var scale = Math.min(1, (kind === 'attach' ? 2000 : 1600) / w);
            ow = Math.max(1, Math.round(w * scale)); oh = Math.max(1, Math.round(h * scale));
        }
        var cv = document.createElement('canvas'); cv.width = ow; cv.height = oh;
        cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, ow, oh);
        if (img.close) img.close();
        var blob = await toBlob(cv, 'image/webp', kind === 'attach' ? 0.9 : 0.86);
        if (!blob) throw new Error('That image could not be converted.');
        if (blob.size > limit) throw new Error('Still over ' + limitText + ' after shrinking. Try a smaller image.');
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

    /* ---------- attachments: images, GIFs, videos, files ---------- */
    var FILE_TYPES = {
        pdf: 'application/pdf', zip: 'application/zip', txt: 'text/plain', csv: 'text/csv',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    };
    var MAX_ATT = 8;

    function sizeText(b) {
        if (b < 1024) return b + ' B';
        if (b < 1048576) return Math.round(b / 1024) + ' KB';
        return (b / 1048576).toFixed(1) + ' MB';
    }
    function extOf(name) { var m = /\.([A-Za-z0-9]{1,5})$/.exec(name || ''); return m ? m[1].toLowerCase() : ''; }

    // decides what a picked file is, or throws a friendly error
    function classify(f) {
        var ext = extOf(f.name);
        if (PICK_TYPES.test(f.type)) return { kind: 'image' };
        if (f.type === 'video/mp4' || f.type === 'video/webm' || ext === 'mp4' || ext === 'webm') {
            var vm = (ext === 'webm' || f.type === 'video/webm') ? 'video/webm' : 'video/mp4';
            return { kind: 'video', mime: vm, ext: vm === 'video/webm' ? 'webm' : 'mp4' };
        }
        if (FILE_TYPES[ext]) return { kind: 'file', mime: FILE_TYPES[ext], ext: ext };
        throw new Error('"' + f.name + '" is not an allowed type. Use images, GIF, mp4/webm video, pdf, zip, txt, csv, docx, xlsx or pptx.');
    }

    // opts: { items (saved attachments), upload(blob, ext, contentType) -> url or null, toast(msg, bad) }
    function attachments(opts) {
        var list = Array.isArray(opts.items) ? opts.items.slice(0, MAX_ATT) : [];
        var busyCount = 0;
        var root = el('div', 'ne-att');
        var zone = el('div', 'ne-att-zone');
        var rows = el('div', 'ne-att-list');
        var add = el('button', 'ne-btn', 'Add files'); add.type = 'button';
        var input = el('input'); input.type = 'file'; input.multiple = true; input.hidden = true;
        input.accept = 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,.mp4,.webm,.pdf,.zip,.txt,.csv,.docx,.xlsx,.pptx';
        zone.appendChild(add);
        zone.appendChild(el('span', 'ne-slot-hint', 'or drop files here. Up to 8 files, 25 MB each. Images, GIFs, mp4/webm video, pdf, zip, txt, csv, docx, xlsx, pptx.'));
        root.appendChild(zone); root.appendChild(rows); root.appendChild(input);

        function badge(a) {
            var box = el('div', 'ne-att-prev');
            if (a.kind === 'image') {
                var im = document.createElement('img'); im.alt = ''; im.src = a.url; box.appendChild(im);
            } else box.textContent = a.kind === 'video' ? 'VIDEO' : (extOf(a.name) || 'FILE').toUpperCase();
            return box;
        }
        function paintList() {
            while (rows.firstChild) rows.removeChild(rows.firstChild);
            list.forEach(function (a, i) {
                var row = el('div', 'ne-att-row');
                row.appendChild(badge(a));
                var info = el('div', 'ne-att-info');
                info.appendChild(el('div', 'ne-att-name', a.name));
                info.appendChild(el('div', 'ne-slot-hint', a.kind + ' \u00B7 ' + sizeText(a.size)));
                row.appendChild(info);
                var btns = el('div', 'ne-slot-btns');
                [['\u2191', 'Move up', function () { if (i > 0) { list.splice(i - 1, 0, list.splice(i, 1)[0]); paintList(); } }],
                 ['\u2193', 'Move down', function () { if (i < list.length - 1) { list.splice(i + 1, 0, list.splice(i, 1)[0]); paintList(); } }],
                 ['Remove', 'Remove from this post', function () { list.splice(i, 1); paintList(); }]].forEach(function (b) {
                    var btn = el('button', 'ne-btn', b[0]); btn.type = 'button'; btn.title = b[1]; btn.setAttribute('aria-label', b[1]);
                    btn.addEventListener('click', b[2]); btns.appendChild(btn);
                });
                row.appendChild(btns);
                rows.appendChild(row);
            });
            add.disabled = list.length >= MAX_ATT;
        }

        async function handle(files) {
            files = Array.prototype.slice.call(files || []);
            for (var k = 0; k < files.length; k++) {
                var f = files[k];
                if (list.length >= MAX_ATT) { if (opts.toast) opts.toast('That is the limit: 8 attachments per post.', true); break; }
                var placeholder = el('div', 'ne-att-row is-busy');
                placeholder.appendChild(el('div', 'ne-att-name', 'Uploading ' + f.name + '...'));
                rows.appendChild(placeholder);
                busyCount++; add.disabled = true;
                try {
                    var c = classify(f), blob = f, ext = c.ext, mime = c.mime;
                    if (c.kind === 'image') {
                        var prepped = await prepare(f, 'attach');
                        blob = prepped.blob; ext = prepped.ext; mime = blob.type || (ext === 'gif' ? 'image/gif' : 'image/webp');
                        if (ext === 'jpg') mime = 'image/jpeg';
                    } else if (f.size > ATT_LIMIT) throw new Error('"' + f.name + '" is over 25 MB.');
                    var url = await opts.upload(blob, ext, mime);
                    if (url) list.push({ url: url, name: f.name.slice(0, 120), kind: c.kind, mime: mime, size: blob.size });
                } catch (err) {
                    if (opts.toast) opts.toast(err && err.message ? err.message : 'Upload failed.', true);
                } finally {
                    busyCount--; placeholder.remove(); paintList();
                }
            }
        }

        add.addEventListener('click', function () { input.click(); });
        input.addEventListener('change', function () { var fs = input.files; handle(fs); input.value = ''; });
        ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('is-drop'); }); });
        ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('is-drop'); }); });
        zone.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) handle(e.dataTransfer.files); });

        paintList();
        return {
            node: root,
            get: function () { return list.map(function (a) { return { url: a.url, name: a.name, kind: a.kind, mime: a.mime, size: a.size }; }); },
            busy: function () { return busyCount > 0; }
        };
    }

    /* ---------- icon picker: built-in library, pasted URL, or upload ---------- */
    var URL_OK = /^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[^\s"'<>\\]*)?$/;

    // opts: { value ("i:name" or https url or null), upload(blob, ext) -> url or null, toast(msg, bad) }
    function iconPicker(opts) {
        var value = opts.value || null;
        var busyCount = 0;
        var lib = window.SpecNewsIcons;
        var root = el('div', 'ne-ico');

        // current selection
        var head = el('div', 'ne-ico-head');
        var prev = el('div', 'ne-ico-prev');
        var label = el('span', 'ne-ico-label');
        var clear = el('button', 'ne-btn', 'Remove'); clear.type = 'button';
        head.appendChild(prev); head.appendChild(label); head.appendChild(clear);
        root.appendChild(head);

        function show(node, into) { while (into.firstChild) into.removeChild(into.firstChild); if (node) into.appendChild(node); }
        function paintPrev() {
            var node = null, text = 'No icon';
            if (value && value.indexOf('i:') === 0 && lib && lib.has(value.slice(2))) { node = lib.svg(value.slice(2)); text = 'Built-in: ' + value.slice(2); }
            else if (value && URL_OK.test(value)) {
                node = document.createElement('img'); node.alt = ''; node.src = value; node.referrerPolicy = 'no-referrer';
                node.addEventListener('error', function () { show(null, prev); label.textContent = 'That image could not load. Check the link.'; });
                text = 'Custom image';
            }
            show(node, prev); label.textContent = text; clear.hidden = !value;
            grid.querySelectorAll('.ne-ico-cell').forEach(function (c) { c.classList.toggle('is-on', value === 'i:' + c.dataset.name); });
        }
        clear.addEventListener('click', function () { value = null; paintPrev(); });

        // tabs
        var tabs = el('div', 'ne-ico-tabs');
        var panels = {};
        [['lib', 'Library'], ['url', 'From URL'], ['up', 'Upload']].forEach(function (d) {
            var b = el('button', 'ne-btn', d[1]); b.type = 'button'; b.dataset.tab = d[0];
            b.addEventListener('click', function () { openTab(d[0]); });
            tabs.appendChild(b);
        });
        root.appendChild(tabs);
        function openTab(id) {
            Object.keys(panels).forEach(function (k) { panels[k].hidden = k !== id; });
            tabs.querySelectorAll('.ne-btn').forEach(function (b) { b.classList.toggle('is-on', b.dataset.tab === id); });
        }

        // library
        var libPanel = el('div', 'ne-ico-panel');
        var search = el('input', 'ne-ico-search'); search.type = 'search'; search.placeholder = 'Search icons (bell, game, fire...)';
        search.setAttribute('aria-label', 'Search icons');
        var grid = el('div', 'ne-ico-grid');
        if (lib) lib.list.forEach(function (ic) {
            var cell = el('button', 'ne-ico-cell'); cell.type = 'button'; cell.dataset.name = ic.name;
            cell.dataset.find = (ic.name + ' ' + ic.label + ' ' + ic.tags).toLowerCase();
            cell.title = ic.label; cell.setAttribute('aria-label', ic.label);
            cell.appendChild(lib.svg(ic.name));
            cell.addEventListener('click', function () { value = 'i:' + ic.name; paintPrev(); });
            grid.appendChild(cell);
        });
        else grid.appendChild(el('p', 'ne-slot-hint', 'The icon library could not load. You can still paste a URL.'));
        search.addEventListener('input', function () {
            var q = search.value.trim().toLowerCase();
            grid.querySelectorAll('.ne-ico-cell').forEach(function (c) { c.hidden = q && c.dataset.find.indexOf(q) < 0; });
        });
        libPanel.appendChild(search); libPanel.appendChild(grid);
        panels.lib = libPanel;

        // url
        var urlPanel = el('div', 'ne-ico-panel');
        var urlIn = el('input', 'ne-ico-url'); urlIn.type = 'url'; urlIn.placeholder = 'https://cdn-icons-png.flaticon.com/512/...png';
        urlIn.setAttribute('aria-label', 'Icon image URL');
        var useBtn = el('button', 'ne-btn', 'Use this link'); useBtn.type = 'button';
        useBtn.addEventListener('click', function () {
            var v = urlIn.value.trim();
            if (!URL_OK.test(v) || v.length > 300) { if (opts.toast) opts.toast('Paste a full link that starts with https://', true); return; }
            value = v; urlIn.value = ''; paintPrev();
        });
        var row = el('div', 'ne-ico-urlrow'); row.appendChild(urlIn); row.appendChild(useBtn);
        urlPanel.appendChild(row);
        urlPanel.appendChild(el('span', 'ne-slot-hint', 'Works with any image link, for example a Flaticon PNG. The image is loaded from that site, so use icons you are allowed to use.'));
        panels.url = urlPanel;

        // upload
        var upPanel = el('div', 'ne-ico-panel');
        var upBtn = el('button', 'ne-btn', 'Choose image'); upBtn.type = 'button';
        var file = el('input'); file.type = 'file'; file.accept = 'image/png,image/jpeg,image/webp,image/gif'; file.hidden = true;
        upBtn.addEventListener('click', function () { file.click(); });
        file.addEventListener('change', async function () {
            var f = file.files && file.files[0]; file.value = '';
            if (!f) return;
            busyCount++; upBtn.disabled = true; upBtn.textContent = 'Uploading...';
            try {
                var p = await prepare(f, 'icon');
                var url = await opts.upload(p.blob, p.ext);
                if (url) { value = url; paintPrev(); }
            } catch (err) { if (opts.toast) opts.toast(err && err.message ? err.message : 'Upload failed.', true); }
            finally { busyCount--; upBtn.disabled = false; upBtn.textContent = 'Choose image'; }
        });
        upPanel.appendChild(upBtn); upPanel.appendChild(file);
        upPanel.appendChild(el('span', 'ne-slot-hint', 'Cropped to a square and shrunk to 256 px.'));
        panels.up = upPanel;

        root.appendChild(libPanel); root.appendChild(urlPanel); root.appendChild(upPanel);
        openTab('lib');
        paintPrev();
        return {
            node: root,
            get: function () { return value; },
            busy: function () { return busyCount > 0; }
        };
    }

    window.SpecNewsEditor = { ready: ready, mount: mount, media: media, attachments: attachments, icon: iconPicker, max: MAX };
})();
