/* ==========================================================================
   SPECSOFT® chats-images.js
   1. Send up to 12 images at once (the picker, paste and drag-and-drop all work).
   2. Pictures sent together show as ONE collage. 4 tiles are shown, the rest
      become a "+N" on the last tile. Tap a tile to open the viewer.
   3. Tap a picture in the tray before sending to Veil it (Discord-style spoiler:
      blurred until someone taps it). A veiled picture can also be marked as
      "sensitive content".

   No database change: each picture is still its own message + attachment. The
   little tags live at the start of the stored file name and are never shown:
       mg-ab12cd-2-4_    picture 2 of 4 in collage ab12cd
       SPOILER_          veiled
       SENSITIVE_        veiled + marked as sensitive content

   Needs the edits in chats.js (window.SpecChats + window.chImgHook calls).
   Load AFTER chats.js:   <script src="chats-images.js"></script>
   ========================================================================== */
(function () {
    'use strict';

    var MAX_IMAGES = 12;
    var SHOWN_TILES = 4;

    var images = [];                 // the tray: { file, url, veil, sens }
    var busy = false, pass = false;  // sending state (see gate)
    var tray = null, optDlg = null, optIndex = -1;
    var timers = {};

    var I = {
        eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
        eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
        x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
        warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
    };

    function core() { return window.SpecChats; }
    function toast(t) { var c = core(); if (c) c.toast(t); }
    function isImg(f) { var c = core(); return !!c && /^image\//i.test(c.fileMime(f)); }
    function mk(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html) n.innerHTML = html; return n; }

    /* ---------- the tags ---------- */
    var TAG_RE = /^(?:mg-([a-z0-9]{6})-(\d{1,2})-(\d{1,2})_)?(SPOILER_|SENSITIVE_)?/;
    function parse(name) {
        var m = TAG_RE.exec(String(name || ''));
        return { gid: (m && m[1]) || null, idx: Number(m && m[2]) || 0, n: Number(m && m[3]) || 0, veil: !!(m && m[4]), sens: !!(m && m[4] === 'SENSITIVE_') };
    }
    function label(name) { return String(name || '').replace(/^mg-[a-z0-9]{6}-\d{1,2}-\d{1,2}_/, '').replace(/^(?:SPOILER|SENSITIVE)_/, ''); }
    function rid() { var s = ''; while (s.length < 6) s += Math.random().toString(36).slice(2); return s.slice(0, 6); }
    function cleanBase(name) {
        var n = label(name).replace(/[^A-Za-z0-9._-]/g, '_');
        if (n.length > 60) { var dot = n.lastIndexOf('.'); var ext = dot > 0 ? n.slice(dot).slice(0, 8) : ''; n = n.slice(0, 60 - ext.length) + ext; }
        return n || 'image.png';
    }
    function isImgMsg(m) { return !!m && !m.deleted_at && !!m.attachment_path && /^image\//i.test(m.attachment_type || ''); }

    /* ======================================================================
       THE TRAY (pictures waiting to be sent)
       ====================================================================== */
    function ensureTray() {
        if (tray) return tray;
        var host = document.querySelector('.ch-compose-row');             // the tray sits right above the message box
        if (!host || !host.parentNode) host = document.getElementById('chFilePreview');
        if (!host || !host.parentNode) return null;
        tray = mk('div', 'ch-imgtray');
        tray.id = 'chImgTray';
        tray.hidden = true;
        host.parentNode.insertBefore(tray, host);
        return tray;
    }

    function syncPending() {
        var c = core();
        if (!c) return;
        c.S.pendingFile = images.length ? images[0].file : null;     // keeps the send button and the "one thing at a time" checks working
        c.autosize();
    }

    function paintTray() {
        var t = ensureTray();
        if (!t) return false;
        if (images.length && !busy && core() && !core().S.pendingFile) { images.forEach(dropUrl); images = []; }      // the page cleared the attachment (for example you opened another chat)
        if (!images.length) { t.hidden = true; t.textContent = ''; return false; }
        t.hidden = false;
        t.textContent = '';

        var row = mk('div', 'ch-imgtray-row');
        images.forEach(function (it, i) {
            var th = mk('div', 'ch-imgthumb' + (it.veil ? ' is-veiled' : '') + (it.sens ? ' is-sensitive' : ''));
            th.tabIndex = 0;
            th.setAttribute('role', 'button');
            th.setAttribute('aria-label', 'Picture ' + (i + 1) + ' of ' + images.length + '. Tap for options.');
            var img = document.createElement('img');
            img.src = it.url; img.alt = ''; img.draggable = false;
            th.appendChild(img);
            if (it.veil) th.appendChild(mk('span', 'ch-imgthumb-badge', it.sens ? I.warn : I.eyeOff));
            var rm = mk('button', 'ch-imgthumb-x', I.x);
            rm.type = 'button';
            rm.setAttribute('aria-label', 'Remove picture');
            rm.addEventListener('click', function (e) { e.stopPropagation(); removeAt(i); });
            th.appendChild(rm);
            th.addEventListener('click', function () { openOptions(i); });
            th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openOptions(i); } });
            row.appendChild(th);
        });
        if (images.length < MAX_IMAGES && !busy) {
            var add = mk('button', 'ch-imgthumb ch-imgthumb--add', I.plus);
            add.type = 'button';
            add.setAttribute('aria-label', 'Add more pictures');
            add.addEventListener('click', function () { var f = document.getElementById('chFileInput'); if (f) f.click(); });
            row.appendChild(add);
        }
        t.appendChild(row);

        var meta = mk('div', 'ch-imgtray-meta');
        var count = mk('span', 'ch-imgtray-count');
        count.id = 'chImgTrayCount';
        count.textContent = images.length + ' / ' + MAX_IMAGES + ' pictures · tap one to veil it';
        meta.appendChild(count);
        if (!busy) {
            var clr = mk('button', 'ch-imgtray-clear');
            clr.type = 'button';
            clr.textContent = 'Clear all';
            clr.addEventListener('click', clearAll);
            meta.appendChild(clr);
        }
        t.appendChild(meta);
        return true;
    }

    function setBusyLabel(txt) { var c = document.getElementById('chImgTrayCount'); if (c) c.textContent = txt; }

    function add(files) {
        var c = core();
        if (!c || !files || !files.length) return;
        if (c.S.editing) { toast('Finish editing first, then add pictures.'); return; }
        if (busy) { toast('Wait until the pictures finish sending.'); return; }
        if (c.S.pendingFile && !images.length) { toast('Remove the attached file first, then add pictures.'); return; }
        var added = 0, tooBig = 0;
        for (var i = 0; i < files.length; i++) {
            var f = files[i];
            if (!isImg(f)) continue;
            if (images.length >= MAX_IMAGES) { toast('You can send up to ' + MAX_IMAGES + ' pictures at once.'); break; }
            if (f.size > c.maxBytes) { tooBig++; continue; }
            images.push({ file: f, url: URL.createObjectURL(f), veil: false, sens: false });
            added++;
        }
        if (tooBig) toast(tooBig + ' picture' + (tooBig > 1 ? 's were' : ' was') + ' over ' + Math.round(c.maxBytes / 1048576) + ' MB and skipped.');
        syncPending();
        paintTray();
        if (added && !(window.matchMedia && matchMedia('(pointer: coarse)').matches)) { try { document.getElementById('chInput').focus(); } catch (e) { /* ignore */ } }
    }

    function dropUrl(it) { try { URL.revokeObjectURL(it.url); } catch (e) { /* ignore */ } }
    function removeAt(i) {
        if (busy || !images[i]) return;
        dropUrl(images[i]);
        images.splice(i, 1);
        syncPending();
        paintTray();
        if (optDlg && optDlg.open) { if (!images.length) optDlg.close(); else openOptions(Math.min(optIndex, images.length - 1)); }
    }
    function clearAll() {
        if (busy) return;
        images.forEach(dropUrl);
        images = [];
        syncPending();
        paintTray();
    }

    /* ======================================================================
       THE OPTIONS SHEET (tap a picture in the tray): Veil + Mark as sensitive
       ====================================================================== */
    function ensureOptions() {
        if (optDlg) return optDlg;
        var dlg = document.createElement('dialog');
        dlg.className = 'ch-imgopt';
        dlg.setAttribute('aria-label', 'Picture options');
        dlg.innerHTML =
            '<div class="ch-imgopt-stage"><img class="ch-imgopt-img" alt="" draggable="false"><span class="ch-imgopt-veilmark" hidden></span></div>' +
            '<p class="ch-imgopt-name"></p>' +
            '<button type="button" class="ch-imgopt-row" id="chImgVeilBtn" role="switch" aria-checked="false"><span class="ch-imgopt-ico"></span><span class="ch-imgopt-txt"><strong>Veil image</strong><small>Blurred until someone taps it</small></span><i class="ch-switch" aria-hidden="true"></i></button>' +
            '<button type="button" class="ch-imgopt-row" id="chImgSensBtn" role="switch" aria-checked="false" hidden><span class="ch-imgopt-ico">' + I.warn + '</span><span class="ch-imgopt-txt"><strong>Mark as sensitive content</strong><small>People see a sensitive-content warning first</small></span><i class="ch-switch" aria-hidden="true"></i></button>' +
            '<div class="ch-imgopt-foot"><button type="button" class="ch-btn ch-btn--ghost ch-imgopt-remove">Remove</button><button type="button" class="ch-btn ch-imgopt-done">Done</button></div>';
        dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
        dlg.querySelector('.ch-imgopt-done').addEventListener('click', function () { dlg.close(); });
        dlg.querySelector('.ch-imgopt-remove').addEventListener('click', function () { removeAt(optIndex); if (!images.length) dlg.close(); });
        dlg.querySelector('#chImgVeilBtn').addEventListener('click', function () {
            var it = images[optIndex];
            if (!it) return;
            it.veil = !it.veil;
            if (!it.veil) it.sens = false;                       // "sensitive" only exists while it is veiled
            paintOptions(); paintTray();
        });
        dlg.querySelector('#chImgSensBtn').addEventListener('click', function () {
            var it = images[optIndex];
            if (!it || !it.veil) return;
            it.sens = !it.sens;
            paintOptions(); paintTray();
        });
        dlg.addEventListener('close', function () { optIndex = -1; });
        document.body.appendChild(dlg);
        optDlg = dlg;
        return dlg;
    }

    function paintOptions() {
        var it = images[optIndex];
        if (!it || !optDlg) return;
        optDlg.querySelector('.ch-imgopt-img').src = it.url;
        optDlg.querySelector('.ch-imgopt-stage').classList.toggle('is-veiled', it.veil);
        var mark = optDlg.querySelector('.ch-imgopt-veilmark');
        mark.hidden = !it.veil;
        mark.innerHTML = (it.sens ? I.warn : I.eyeOff) + '<span>' + (it.sens ? 'Sensitive' : 'Spoiler') + '</span>';
        optDlg.querySelector('.ch-imgopt-name').textContent = 'Picture ' + (optIndex + 1) + ' of ' + images.length + ' · ' + label(it.file.name);
        var vb = optDlg.querySelector('#chImgVeilBtn');
        vb.setAttribute('aria-checked', String(it.veil));
        vb.classList.toggle('is-on', it.veil);
        vb.querySelector('strong').textContent = it.veil ? 'Unveil image' : 'Veil image';
        vb.querySelector('.ch-imgopt-ico').innerHTML = it.veil ? I.eye : I.eyeOff;
        var sb = optDlg.querySelector('#chImgSensBtn');
        sb.hidden = !it.veil;                                      // only appears once the picture is veiled
        sb.setAttribute('aria-checked', String(it.sens));
        sb.classList.toggle('is-on', it.sens);
    }

    function openOptions(i) {
        if (busy || !images[i]) return;
        optIndex = i;
        var dlg = ensureOptions();
        paintOptions();
        if (!dlg.open) dlg.showModal();
    }

    /* ======================================================================
       SENDING (one message per picture, through the normal sendMessage)
       ====================================================================== */
    // called first thing inside sendMessage(): undefined = carry on as normal
    function gate() {
        if (!images.length) return undefined;
        if (busy) {
            if (pass) { pass = false; return undefined; }          // our own call for one picture
            return false;                                          // someone pressed send again meanwhile
        }
        return sendAll();
    }

    async function sendAll() {
        var c = core();
        if (!c) return false;
        if (c.S.editing) { toast('Finish editing first, then send the pictures.'); return false; }
        if (optDlg && optDlg.open) optDlg.close();

        var list = images.slice();
        var total = list.length;
        var gid = rid();
        var allOk = true;
        busy = true;
        paintTray();

        try {
            for (var i = 0; i < list.length; i++) {
                var it = list[i];
                var tags = (total > 1 ? 'mg-' + gid + '-' + (i + 1) + '-' + total + '_' : '') + (it.sens ? 'SENSITIVE_' : (it.veil ? 'SPOILER_' : ''));
                var tagged;
                try { tagged = new File([it.file], tags + cleanBase(it.file.name), { type: c.fileMime(it.file), lastModified: Date.now() }); }
                catch (e) { tagged = it.file; }
                c.S.pendingFile = tagged;
                setBusyLabel('Sending ' + (i + 1) + ' of ' + total + '…');
                pass = true;
                var ok = await c.sendMessage();
                pass = false;
                if (ok !== true) { allOk = false; break; }
                dropUrl(it);
                images = images.filter(function (x) { return x !== it; });
                paintTray();
                setBusyLabel('Sending ' + Math.min(i + 2, total) + ' of ' + total + '…');
            }
        } finally {
            pass = false;
            busy = false;
            syncPending();
            paintTray();
        }
        if (!allOk && images.length) toast('Some pictures were not sent. They are still in the tray.');
        return allOk;
    }

    /* ======================================================================
       RECEIVING: collage + veil
       ====================================================================== */
    function members(m, gid) {
        var c = core();
        if (!c) return [];
        return c.S.messages.filter(function (x) {
            return x.sender_id === m.sender_id && isImgMsg(x) && parse(x.attachment_name).gid === gid;
        }).sort(function (a, b) { return parse(a.attachment_name).idx - parse(b.attachment_name).idx; });
    }
    function sig(list) { return list.map(function (x) { return x.id + ':' + x.attachment_path; }).join('|'); }

    // makes sure only the first picture of a collage is on screen, and that it shows every picture that has arrived
    function refresh(gid, sender) {
        clearTimeout(timers[gid]);
        timers[gid] = setTimeout(function () {
            var c = core(), feed = document.getElementById('chFeed');
            if (!c || !feed) return;
            var list = c.S.messages.filter(function (x) { return x.sender_id === sender && isImgMsg(x) && parse(x.attachment_name).gid === gid; })
                .sort(function (a, b) { return parse(a.attachment_name).idx - parse(b.attachment_name).idx; });
            list.forEach(function (x, i) {
                var node = feed.querySelector('[data-id="' + x.id + '"]');
                if (!node) return;
                if (i > 0 && !node.classList.contains('ch-msg--merged')) c.rebuildNode(x);
                if (i === 0) {
                    var view = node.querySelector('[data-gsig]');
                    if (!view || view.dataset.gsig !== sig(list)) c.rebuildNode(x);
                }
            });
        }, 40);
    }

    function group(m) {
        if (!isImgMsg(m)) return null;
        var p = parse(m.attachment_name);
        if (!p.gid || p.n < 2) return null;
        var list = members(m, p.gid);
        if (!list.length) return null;
        if (list[0].id !== m.id) { refresh(p.gid, m.sender_id); return { hidden: true }; }
        return { head: true, render: function (view) { renderCollage(view, list); } };
    }

    function reveal(el, key) {
        core().S.revealed.add(key);
        el.classList.remove('is-blurred');
        var v = el.querySelector('.ch-imgveil');
        if (v) v.remove();
        delete el.dataset.sveil;
    }

    function veilEl(p, compact) {
        var v = mk('div', 'ch-imgveil ch-imgveil--sender' + (compact ? ' ch-imgveil--compact' : ''));
        v.setAttribute('role', 'button');
        v.tabIndex = 0;
        v.setAttribute('aria-label', p.sens ? 'Sensitive image hidden. Tap to show.' : 'Spoiler image hidden. Tap to show.');
        v.innerHTML = '<span class="ch-imgveil-pill">' + (p.sens ? I.warn : I.eyeOff) + '<b>' + (p.sens ? 'Sensitive' : 'Spoiler') + '</b></span>' +
            (compact ? '' : '<span class="ch-imgveil-text">' + (p.sens ? 'This image was marked as sensitive content.' : 'Tap to reveal') + '</span>');
        return v;
    }

    // a single picture that its sender veiled. Returns true while it is covered (so the image checker waits)
    function veil(card, m, compact) {
        var p = parse(m.attachment_name);
        if (!p.veil) return false;
        var key = 'img:' + m.attachment_path;
        if (core().S.revealed.has(key)) return false;
        card.classList.add('ch-imgguard', 'is-blurred');
        card.dataset.sveil = '1';
        var v = veilEl(p, compact);
        function go(e) { e.preventDefault(); e.stopPropagation(); reveal(card, key); }
        v.addEventListener('click', go);
        v.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') go(e); });
        card.appendChild(v);
        return true;
    }

    function openGallery(list, start) {
        var c = core();
        Promise.all(list.map(function (m) {
            var key = 'img:' + m.attachment_path;
            var hide = parse(m.attachment_name).veil && !c.S.revealed.has(key);
            return c.signedFileUrl(m.attachment_path).then(function (url) { return { url: url, name: label(m.attachment_name), ok: !hide }; });
        })).then(function (all) {
            var cur = all[start];
            if (!cur || !cur.ok) return;
            c.openImageViewer(cur.url, cur.name, all.filter(function (x) { return x.ok; }));
        }).catch(function () { toast('Could not open that picture.'); });
    }

    function renderCollage(view, list) {
        var c = core();
        view.dataset.gsig = sig(list);
        var shown = list.slice(0, SHOWN_TILES);
        var extra = list.length - SHOWN_TILES;
        var wrap = mk('div', 'ch-collage ch-collage--' + shown.length);
        wrap.setAttribute('role', 'group');
        wrap.setAttribute('aria-label', list.length + ' pictures');

        shown.forEach(function (m, i) {
            var p = parse(m.attachment_name);
            var key = 'img:' + m.attachment_path;
            var mine = !!(c.S.me && m.sender_id === c.S.me.id);
            var tile = mk('div', 'ch-collage-tile ch-imgguard');
            tile.tabIndex = 0;
            tile.setAttribute('role', 'button');
            tile.setAttribute('aria-label', 'Picture ' + (i + 1) + ' of ' + list.length + (extra > 0 && i === SHOWN_TILES - 1 ? ' and ' + extra + ' more' : ''));
            if (extra > 0 && i === SHOWN_TILES - 1) tile.appendChild(mk('span', 'ch-collage-more', '+' + extra));
            wrap.appendChild(tile);

            function open() {
                if (tile.dataset.sveil === '1') { reveal(tile, key); return; }                    // first tap only unblurs
                if (tile.classList.contains('is-blurred') || tile.classList.contains('is-scanning')) return;    // the image checker has its own button
                openGallery(list, i);
            }
            tile.addEventListener('click', open);
            tile.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });

            c.signedFileUrl(m.attachment_path).then(function (url) {
                if (!tile.isConnected && !view.isConnected) return;
                var img = document.createElement('img');
                img.className = 'ch-collage-img';
                img.alt = label(m.attachment_name) || 'Shared image';
                img.loading = 'lazy'; img.draggable = false; img.src = url;
                tile.insertBefore(img, tile.firstChild);
                if (p.veil && !c.S.revealed.has(key)) {
                    tile.classList.add('is-blurred');
                    tile.dataset.sveil = '1';
                    tile.appendChild(veilEl(p, true));
                } else {
                    c.guardImage(tile, m.attachment_path, url, mine, true);                         // the normal image checker still applies
                }
            }).catch(function () { tile.textContent = '?'; });
        });
        view.appendChild(wrap);
    }

    window.chImgHook = {
        add: add,
        gate: gate,
        paint: paintTray,
        group: group,
        veil: veil
    };

    // the tray lives inside the composer, which is built by the page: nothing else to wire
})();
