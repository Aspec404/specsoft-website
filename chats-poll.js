/* ==========================================================================
   SPECSOFT® chats-poll.js  (chat POLLS)
   Load AFTER chats.js and chats-app.js:  <script src="chats-poll.js?v=1"></script>
   Needs supabase-chat-polls.sql to be run once.

   A poll is a normal message with the body   [[poll:{"q":"...","o":["A","B"],"m":0,"a":0,"e":"ISO time"}]]
   chats.js turns that body into a card by calling window.chPoll.card(message). This file:
     1. builds the card (live bars, your vote, voters, closing time),
     2. fetches the numbers (one batched call for every poll on screen),
     3. keeps them live (a broadcast ping on every vote + a slow refresh as a safety net),
     4. adds the "Create poll" sheet, opened from the "+" menu (phones/app) or the </> menu (PC).
   ========================================================================== */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };
    var MAX_Q = 120, MAX_OPT = 60, MIN_OPTS = 2, MAX_OPTS = 10, MAX_BODY = 1800;
    var REFRESH_MS = 20000;

    var sbCache = null;
    function sb() {
        if (sbCache) return sbCache;
        try { sbCache = window.getSupabaseClient ? window.getSupabaseClient() : null; } catch (e) { sbCache = null; }
        return sbCache;
    }

    /* ---------- tiny helpers ---------- */
    function h(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }
    function svg(inner, cls) {
        var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('viewBox', '0 0 24 24');
        s.setAttribute('fill', 'none');
        s.setAttribute('stroke', 'currentColor');
        s.setAttribute('stroke-width', '2');
        s.setAttribute('stroke-linecap', 'round');
        s.setAttribute('stroke-linejoin', 'round');
        s.setAttribute('aria-hidden', 'true');
        if (cls) s.setAttribute('class', cls);
        s.innerHTML = inner;
        return s;
    }
    var ICO_POLL = '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>';
    var ICO_CHECK = '<path d="m5 12 5 5L20 7"/>';
    var ICO_X = '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>';
    var ICO_PLUS = '<path d="M12 5v14"/><path d="M5 12h14"/>';

    function toast(msg) {
        var t = $('chToast');
        if (!t) return;
        var host = document.querySelector('dialog[open]') || document.body;
        if (t.parentNode !== host) host.appendChild(t);
        t.textContent = msg;
        void t.offsetWidth;
        t.classList.add('show');
        window.clearTimeout(toast.t);
        toast.t = window.setTimeout(function () { t.classList.remove('show'); }, 2600);
    }
    function reduceMotion() {
        var r = document.documentElement.classList;
        return r.contains('ss-urm') || r.contains('ss-reduce-motion');
    }
    function tick() { if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) { /* ignore */ } } }

    var ERR = {
        poll_closed: 'This poll is closed.',
        poll_not_found: 'That poll is not available any more.',
        not_a_member: 'Join this chat to vote.',
        bad_option: 'That option does not exist.',
        not_signed_in: 'Sign in to vote.'
    };
    function friendly(err) {
        var m = String((err && (err.message || err.details)) || err || '');
        var k = Object.keys(ERR).filter(function (key) { return m.indexOf(key) >= 0; })[0];
        return k ? ERR[k] : 'Could not save your vote. Try again.';
    }

    /* ---------- parse (same rules as parsePoll in chats.js and the SQL) ---------- */
    function parse(body) {
        if (typeof body !== 'string' || body.slice(0, 7) !== '[[poll:' || body.slice(-2) !== ']]') return null;
        try {
            var o = JSON.parse(body.slice(7, -2));
            if (!o || typeof o.q !== 'string' || !o.q.trim() || !Array.isArray(o.o)) return null;
            if (o.o.length < MIN_OPTS || o.o.length > MAX_OPTS) return null;
            return {
                q: o.q.slice(0, MAX_Q),
                o: o.o.map(function (s) { return String(s).slice(0, MAX_OPT); }),
                m: o.m ? 1 : 0,
                a: o.a ? 1 : 0,
                e: typeof o.e === 'string' && !isNaN(Date.parse(o.e)) ? o.e : null
            };
        } catch (e) { return null; }
    }
    function build(p) {
        var o = { q: p.q, o: p.o };
        if (p.m) o.m = 1;
        if (p.a) o.a = 1;
        if (p.e) o.e = p.e;
        return '[[poll:' + JSON.stringify(o) + ']]';
    }

    /* ---------- live numbers ---------- */
    var data = new Map();           // message id -> { c:[counts], t:total voters, m:[my options], v:{idx:[voters]}, x:closed }
    var cards = new Map();          // message id -> Set of card objects showing it
    var queue = new Set();
    var queueTimer = 0;
    var rooms = new Map();          // room id -> realtime channel (broadcast "ping" when somebody votes)

    function isReal(id) { return id && String(id).slice(0, 4) !== 'tmp-'; }

    function want(id) {
        if (!isReal(id)) return;
        queue.add(id);
        if (queueTimer) return;
        queueTimer = window.setTimeout(flush, 60);
    }
    function flush() {
        queueTimer = 0;
        var ids = Array.from(queue).slice(0, 60);
        ids.forEach(function (id) { queue.delete(id); });
        if (queue.size) queueTimer = window.setTimeout(flush, 60);
        var c = sb();
        if (!c || !ids.length) return;
        c.rpc('chat_poll_results', { p_msgs: ids }).then(function (res) {
            if (res.error || !res.data) return;
            Object.keys(res.data).forEach(function (id) { data.set(id, res.data[id]); paintAll(id); });
        });
    }
    function paintAll(id) {
        var set = cards.get(id);
        if (!set) return;
        set.forEach(function (card) {
            if (!card.root.isConnected) { set.delete(card); return; }
            card.paint();
        });
    }

    function roomChannel(roomId) {
        var c = sb();
        if (!c || !roomId) return null;
        if (rooms.has(roomId)) return rooms.get(roomId);
        var ch = c.channel('specsoft-poll-' + roomId, { config: { broadcast: { self: false } } });
        ch.on('broadcast', { event: 'vote' }, function (msg) {
            var id = msg && msg.payload && msg.payload.m;
            if (id && cards.has(id)) want(id);
        });
        ch.subscribe();
        rooms.set(roomId, ch);
        return ch;
    }
    function ping(roomId, msgId) {
        var ch = roomChannel(roomId);
        if (ch) { try { ch.send({ type: 'broadcast', event: 'vote', payload: { m: msgId } }); } catch (e) { /* ignore */ } }
    }

    // safety net: refresh what is on screen every 20 s, tidy cards that left the page, refresh the "closes in" text
    window.setInterval(function () {
        var live = [], usedRooms = new Set();
        cards.forEach(function (set, id) {
            set.forEach(function (card) {
                if (!card.root.isConnected) { set.delete(card); return; }
                usedRooms.add(card.room);
                card.paintMeta();
            });
            if (!set.size) cards.delete(id); else live.push(id);
        });
        if (document.visibilityState !== 'hidden') live.forEach(want);
        rooms.forEach(function (ch, rid) {
            if (usedRooms.has(rid)) return;
            try { sb().removeChannel(ch); } catch (e) { /* ignore */ }
            rooms.delete(rid);
        });
    }, REFRESH_MS);
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') cards.forEach(function (set, id) { want(id); });
    });

    /* ---------- time text ---------- */
    function leftText(iso) {
        var ms = Date.parse(iso) - Date.now();
        if (ms <= 0) return null;
        var m = Math.ceil(ms / 60000);
        if (m < 2) return 'less than a minute left';
        if (m < 60) return m + ' min left';
        var hr = Math.round(m / 60);
        if (hr < 48) return hr + (hr === 1 ? ' hour left' : ' hours left');
        return Math.round(hr / 24) + ' days left';
    }

    /* ---------- the card ---------- */
    function card(m) {
        var p = parse(m.body);
        var root = h('div', 'chp');
        if (!p) { root.appendChild(h('p', 'chp-q', 'Poll')); return root; }
        var pending = !isReal(m.id);
        if (pending) root.classList.add('is-pending');

        var head = h('div', 'chp-head');
        var tag = h('span', 'chp-tag');
        tag.appendChild(svg(ICO_POLL));
        tag.appendChild(document.createTextNode('POLL'));
        var meta = h('span', 'chp-meta');
        head.appendChild(tag); head.appendChild(meta);

        var q = h('h4', 'chp-q', p.q);
        var list = h('div', 'chp-opts');
        list.setAttribute('role', p.m ? 'group' : 'radiogroup');
        list.setAttribute('aria-label', p.q);
        var foot = h('div', 'chp-foot');
        var total = h('span', 'chp-total');
        var left = h('span', 'chp-left');
        foot.appendChild(total); foot.appendChild(left);

        var rows = p.o.map(function (label, i) {
            var b = h('button', 'chp-opt' + (p.m ? ' is-multi' : ''));
            b.type = 'button';
            b.setAttribute('role', p.m ? 'checkbox' : 'radio');
            b.setAttribute('aria-checked', 'false');
            var bar = h('span', 'chp-bar');
            var mark = h('span', 'chp-mark'); mark.appendChild(svg(ICO_CHECK));
            var txt = h('span', 'chp-txt', label);
            var who = h('span', 'chp-who');
            var pct = h('span', 'chp-pct', '0%');
            b.appendChild(bar); b.appendChild(mark); b.appendChild(txt); b.appendChild(who); b.appendChild(pct);
            b.addEventListener('click', function (ev) { ev.stopPropagation(); vote(i); });
            list.appendChild(b);
            return { b: b, bar: bar, who: who, pct: pct };
        });

        root.appendChild(head); root.appendChild(q); root.appendChild(list); root.appendChild(foot);

        var self = { root: root, room: m.room_id, id: m.id };

        function state() { return data.get(m.id) || { c: p.o.map(function () { return 0; }), t: 0, m: [], v: {}, x: false }; }
        function closedNow() { var s = state(); return !!s.x || (p.e && Date.parse(p.e) <= Date.now()); }

        self.paintMeta = function () {
            var bits = [p.m ? 'Multiple answers' : 'One answer'];
            if (p.a) bits.push('Anonymous');
            meta.textContent = bits.join(' \u00B7 ');
            var closed = closedNow();
            var lt = p.e ? leftText(p.e) : null;
            left.textContent = closed ? 'Poll closed' : (lt || '');
            root.classList.toggle('is-closed', !!closed);
        };

        self.paint = function () {
            var s = state();
            var sum = s.c.reduce(function (a, b) { return a + b; }, 0);
            var top = Math.max.apply(null, s.c.concat([0]));
            var closed = closedNow();
            rows.forEach(function (r, i) {
                var n = s.c[i] || 0;
                var share = sum ? n / sum : 0;
                var mine = s.m.indexOf(i) >= 0;
                r.bar.style.setProperty('--p', String(share));
                r.pct.textContent = Math.round(share * 100) + '%';
                r.b.classList.toggle('is-mine', mine);
                r.b.classList.toggle('is-lead', n > 0 && n === top && (closed || sum > 0));
                r.b.setAttribute('aria-checked', String(mine));
                r.b.setAttribute('aria-label', p.o[i] + ', ' + n + (n === 1 ? ' vote' : ' votes'));
                r.b.disabled = pending || closed;
                // up to 3 little faces (never for anonymous polls: the server sends none)
                r.who.textContent = '';
                var vs = (s.v && s.v[String(i)]) || [];
                vs.slice(0, 3).forEach(function (v) {
                    var f = h('span', 'chp-face');
                    var nm = v.n || v.u || '?';
                    if (v.a) {
                        var img = document.createElement('img');
                        img.src = v.a; img.alt = ''; img.loading = 'lazy'; img.draggable = false;
                        img.addEventListener('error', function () { img.remove(); f.textContent = String(nm).charAt(0).toUpperCase(); });
                        f.appendChild(img);
                    } else f.textContent = String(nm).charAt(0).toUpperCase();
                    f.title = nm;
                    r.who.appendChild(f);
                });
                if (n > 3 && vs.length) r.who.appendChild(h('span', 'chp-more', '+' + (n - 3)));
            });
            total.textContent = s.t === 1 ? '1 vote' : s.t + ' votes';
            self.paintMeta();
        };

        var busy = false;
        function vote(i) {
            if (busy || pending) return;
            var c = sb();
            if (!c) { toast('Voting is not available right now.'); return; }
            var s = state();
            // instant feedback first (the server answer replaces it a moment later)
            var before = JSON.parse(JSON.stringify(s));
            var next = JSON.parse(JSON.stringify(s));
            var had = next.m.indexOf(i) >= 0;
            if (had) { next.m = next.m.filter(function (x) { return x !== i; }); next.c[i] = Math.max(0, (next.c[i] || 0) - 1); }
            else {
                if (!p.m) next.m.forEach(function (x) { next.c[x] = Math.max(0, (next.c[x] || 0) - 1); });
                next.m = p.m ? next.m.concat([i]) : [i];
                next.c[i] = (next.c[i] || 0) + 1;
            }
            if (!s.m.length && next.m.length) next.t += 1;                       // first vote from me
            else if (s.m.length && !next.m.length) next.t = Math.max(0, next.t - 1);   // took my only vote back
            data.set(m.id, next);
            tick();
            paintAll(m.id);
            busy = true;
            c.rpc('chat_poll_vote', { p_msg: m.id, p_option: i }).then(function (res) {
                busy = false;
                if (res.error) { data.set(m.id, before); paintAll(m.id); toast(friendly(res.error)); want(m.id); return; }
                data.set(m.id, res.data);
                paintAll(m.id);
                ping(m.room_id, m.id);
            });
        }

        if (!cards.has(m.id)) cards.set(m.id, new Set());
        cards.get(m.id).add(self);
        self.paint();
        if (!pending) { want(m.id); roomChannel(m.room_id); }
        return root;
    }

    /* ---------- the "Create poll" sheet ---------- */
    var dlg = null, qIn, optBox, addBtn, multiIn, anonIn, timeSel, goBtn, countEl, msgEl;

    function optRows() { return Array.prototype.slice.call(optBox.querySelectorAll('.chp-optrow')); }

    function readForm() {
        var seen = {};
        var opts = [];
        optRows().forEach(function (r) {
            var v = r.querySelector('input').value.trim().slice(0, MAX_OPT);
            if (!v || seen[v.toLowerCase()]) return;
            seen[v.toLowerCase()] = 1;
            opts.push(v);
        });
        var secs = parseInt(timeSel.value, 10) || 0;
        return {
            q: qIn.value.trim().slice(0, MAX_Q),
            o: opts,
            m: multiIn.checked ? 1 : 0,
            a: anonIn.checked ? 1 : 0,
            e: secs ? new Date(Date.now() + secs * 1000).toISOString() : null
        };
    }
    function validate() {
        var f = readForm();
        var ok = f.q.length >= 2 && f.o.length >= MIN_OPTS;
        goBtn.disabled = !ok;
        var rowsN = optRows().length;
        addBtn.hidden = rowsN >= MAX_OPTS;
        countEl.textContent = rowsN + ' / ' + MAX_OPTS + ' options';
        optRows().forEach(function (r) { r.classList.toggle('can-remove', rowsN > MIN_OPTS); });
        return f;
    }
    function addOption(value, focus) {
        if (optRows().length >= MAX_OPTS) return;
        var row = h('div', 'chp-optrow');
        var inp = document.createElement('input');
        inp.type = 'text'; inp.className = 'ch-field'; inp.maxLength = MAX_OPT; inp.autocomplete = 'off';
        inp.placeholder = 'Option ' + (optRows().length + 1);
        inp.value = value || '';
        var rm = h('button', 'chp-rm'); rm.type = 'button'; rm.setAttribute('aria-label', 'Remove option');
        rm.appendChild(svg(ICO_X));
        inp.addEventListener('input', validate);
        inp.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                var rs = optRows(), i = rs.indexOf(row);
                if (i === rs.length - 1) { addOption('', true); } else rs[i + 1].querySelector('input').focus();
            }
        });
        rm.addEventListener('click', function () {
            if (optRows().length <= MIN_OPTS) return;
            row.classList.add('is-leaving');
            window.setTimeout(function () { row.remove(); renumber(); validate(); }, reduceMotion() ? 0 : 180);
        });
        row.appendChild(inp); row.appendChild(rm);
        optBox.appendChild(row);
        renumber();
        validate();
        if (focus) window.setTimeout(function () { inp.focus(); }, 30);
    }
    function renumber() { optRows().forEach(function (r, i) { r.querySelector('input').placeholder = 'Option ' + (i + 1); }); }

    function toggleRow(id, label, help) {
        var lab = h('label', 'ch-check');
        var inp = document.createElement('input'); inp.type = 'checkbox'; inp.id = id;
        var box = h('span', 'ch-box'); box.setAttribute('aria-hidden', 'true');
        var txt = h('span', 'chp-chk-txt');
        txt.appendChild(h('span', '', label));
        txt.appendChild(h('small', '', help));
        lab.appendChild(inp); lab.appendChild(box); lab.appendChild(txt);
        return { lab: lab, inp: inp };
    }

    function buildDialog() {
        dlg = document.createElement('dialog');
        dlg.className = 'ch-dlg chp-dlg';
        dlg.setAttribute('aria-labelledby', 'chpHeading');

        var form = document.createElement('form'); form.noValidate = true;
        var head = h('header', 'ch-dlg-head');
        var title = h('h2', '', 'Create poll'); title.id = 'chpHeading';
        var close = h('button', 'ch-iconbtn'); close.type = 'button'; close.setAttribute('aria-label', 'Close');
        close.appendChild(svg(ICO_X));
        close.addEventListener('click', function () { dlg.close(); });
        head.appendChild(title); head.appendChild(close);

        var body = h('div', 'ch-dlg-body');
        msgEl = h('div', 'chp-msg'); msgEl.setAttribute('role', 'alert'); msgEl.hidden = true;

        var qLab = h('label', 'ch-label', 'QUESTION'); qLab.htmlFor = 'chpQ';
        qIn = document.createElement('input');
        qIn.type = 'text'; qIn.id = 'chpQ'; qIn.className = 'ch-field'; qIn.maxLength = MAX_Q; qIn.autocomplete = 'off';
        qIn.placeholder = 'What should we do tonight?';
        qIn.addEventListener('input', validate);

        var oLab = h('span', 'ch-label', 'OPTIONS');
        optBox = h('div', 'chp-optlist');
        addBtn = h('button', 'chp-add'); addBtn.type = 'button';
        addBtn.appendChild(svg(ICO_PLUS)); addBtn.appendChild(document.createTextNode('Add option'));
        addBtn.addEventListener('click', function () { addOption('', true); });
        countEl = h('small', 'chp-count');
        var addRow = h('div', 'chp-addrow'); addRow.appendChild(addBtn); addRow.appendChild(countEl);

        var multi = toggleRow('chpMulti', 'Allow multiple answers', 'People can pick more than one option');
        var anon = toggleRow('chpAnon', 'Anonymous votes', 'Nobody can see who voted for what');
        multiIn = multi.inp; anonIn = anon.inp;
        multiIn.addEventListener('change', validate); anonIn.addEventListener('change', validate);

        var tLab = h('label', 'ch-label', 'CLOSES'); tLab.htmlFor = 'chpTime';
        timeSel = document.createElement('select'); timeSel.id = 'chpTime'; timeSel.className = 'ch-field';
        [['0', 'Never'], ['3600', 'In 1 hour'], ['86400', 'In 1 day'], ['259200', 'In 3 days'], ['604800', 'In 1 week']].forEach(function (o) {
            var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; timeSel.appendChild(op);
        });

        [msgEl, qLab, qIn, oLab, optBox, addRow, multi.lab, anon.lab, tLab, timeSel].forEach(function (n) { body.appendChild(n); });

        var foot = h('footer', 'ch-dlg-foot');
        var cancel = h('button', 'ch-btn ch-btn--ghost', 'Cancel'); cancel.type = 'button';
        cancel.addEventListener('click', function () { dlg.close(); });
        goBtn = h('button', 'ch-btn', 'Send poll'); goBtn.type = 'submit'; goBtn.disabled = true;
        foot.appendChild(cancel); foot.appendChild(goBtn);

        form.appendChild(head); form.appendChild(body); form.appendChild(foot);
        dlg.appendChild(form);
        form.addEventListener('submit', function (e) { e.preventDefault(); send(); });
        dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });     // tap on the dark area closes it
        document.body.appendChild(dlg);
    }

    function showMsg(t) { msgEl.textContent = t; msgEl.hidden = !t; }

    function openCreate() {
        var box = $('chInput');
        if (!box || box.getAttribute('contenteditable') === 'false') return;
        var convo = $('chConvo');
        if (convo && convo.hidden) { toast('Open a chat first.'); return; }
        if (!dlg) buildDialog();
        qIn.value = ''; optBox.textContent = ''; multiIn.checked = false; anonIn.checked = false; timeSel.value = '0';
        showMsg('');
        addOption('', false); addOption('', false);
        validate();
        dlg.showModal();
        window.setTimeout(function () { qIn.focus(); }, 60);
    }

    // reuses the normal send pipeline (reply, unread counts, realtime all work), same trick as the thumbs-up button
    function send() {
        var f = readForm();
        if (f.q.length < 2 || f.o.length < MIN_OPTS) { showMsg('Add a question and at least 2 different options.'); return; }
        var body = build(f);
        if (body.length > MAX_BODY) { showMsg('Too long by ' + (body.length - MAX_BODY) + ' characters. Shorten the question or options.'); return; }

        var input = $('chInput'), btn = $('chSend');
        var file = $('chFilePreview');
        if (file && !file.hidden) { showMsg('Send or remove the attachment first, then make the poll.'); return; }
        var bar = $('chReplyBar'), barTitle = $('chReplyTitle');
        if (bar && !bar.hidden && barTitle && /editing/i.test(barTitle.textContent)) { showMsg('Finish editing your message first.'); return; }
        if (!input || !btn) { showMsg('Chat is not ready yet.'); return; }

        var prev = input.value;
        input.value = body;
        btn.disabled = false;
        btn.click();
        if (input.value === body) {                 // not cleared = the last message is still sending, nothing was sent
            input.value = prev;
            showMsg('Still sending your last message. Try again in a second.');
            return;
        }
        input.value = prev;                         // the draft you were typing comes back
        try { input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { /* ignore */ }
        dlg.close();
    }

    /* ---------- entry points ---------- */
    // "+" menu (phones / app): chats-app.js shows "coming soon", this runs first and opens the real sheet
    document.addEventListener('click', function (e) {
        var t = e.target;
        var item = t && t.closest ? t.closest('#chPlusMenu [data-act="poll"]') : null;
        if (!item) return;
        e.stopPropagation();
        e.preventDefault();
        var menu = $('chPlusMenu'), pb = $('chPlusBtn');
        if (menu) menu.hidden = true;
        if (pb) pb.setAttribute('aria-expanded', 'false');
        window.setTimeout(openCreate, 0);
    }, true);

    function init() {
        // the "soon" badge goes away
        var item = document.querySelector('#chPlusMenu [data-act="poll"]');
        if (item) {
            item.classList.remove('is-soon');
            var soon = item.querySelector('.cha-soon'); if (soon) soon.remove();
            var sm = item.querySelector('small'); if (sm) sm.textContent = 'Let everyone vote';
        }
        // PC: a "Poll" row in the </> menu
        var dev = $('chDevMenu');
        if (dev && !$('chDevPoll')) {
            var b = document.createElement('button');
            b.type = 'button'; b.className = 'ch-devitem'; b.id = 'chDevPoll'; b.setAttribute('role', 'menuitem');
            var ico = document.createElement('span'); ico.setAttribute('aria-hidden', 'true'); ico.appendChild(svg(ICO_POLL));
            var tx = document.createElement('span'); tx.appendChild(document.createTextNode('Poll'));
            tx.appendChild(h('small', '', 'Let everyone vote'));
            b.appendChild(ico); b.appendChild(tx);
            b.addEventListener('click', function () {
                dev.hidden = true;
                var db = $('chDevBtn'); if (db) db.setAttribute('aria-expanded', 'false');
                openCreate();
            });
            dev.appendChild(b);
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

    window.chPoll = { parse: parse, build: build, card: card, open: openCreate };
})();
