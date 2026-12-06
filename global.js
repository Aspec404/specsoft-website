/* ==========================================================================
   SPECSOFT® Global Chat (global.js)
   Its own page. Needs: supabase-config.js and supabase-global-chat.sql (run once).
   It never touches the Chats tables, so it has no unread counts and sends
   no notifications.
   ========================================================================== */
(function () {
    'use strict';

    const CFG = window.SPECSOFT_CONFIG || {};
    const sb = window.getSupabaseClient ? window.getSupabaseClient() : (
        (window.supabase && CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY)
            ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY)
            : null
    );

    const PAGE = 60;                 // messages loaded at first, and per "older" click
    const MAX_LEN = 1000;
    const GROUP_MS = 5 * 60 * 1000;  // same person within 5 minutes = grouped

    const $ = function (id) { return document.getElementById(id); };

    function el(tag, attrs) {
        const n = document.createElement(tag);
        if (attrs) Object.keys(attrs).forEach(function (k) {
            const v = attrs[k];
            if (v === null || v === undefined || v === false) return;
            if (k === 'text') n.textContent = v;
            else if (k === 'class') n.className = v;
            else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
            else n.setAttribute(k, v === true ? '' : v);
        });
        for (let i = 2; i < arguments.length; i++) {
            const c = arguments[i];
            if (c === null || c === undefined || c === false) continue;
            n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
        }
        return n;
    }

    function safeHttps(v) { return typeof v === 'string' && /^https:\/\/[^\s]+$/i.test(v) ? v : null; }
    function nameOf(p) { return (p && (p.display_name || p.username)) || 'Someone'; }

    const ICON = {
        reply: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>',
        trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>'
    };

    const ERR = {
        not_authenticated: 'Please log in again.',
        no_profile: 'Set up your profile first (open your profile page once).',
        empty_message: 'Write something first.',
        too_long: 'That message is too long (1000 characters max).',
        slow_down: 'Slow down a little, one message every second or so.',
        not_allowed: 'You cannot do that.'
    };

    const S = {
        me: null, profile: null, admin: false,
        msgs: [], byId: new Map(), extra: new Map(), profiles: new Map(),
        noMore: false, loadingOlder: false,
        replyTo: null, sending: false,
        atBottom: true, newCount: 0,
        online: new Map(),
        feedCh: null, presCh: null
    };

    /* ------------------------------------------------------------ helpers */
    function isSetupMissing(err) {
        const m = String(err && (err.message || err.details || err.code) || '');
        return /global_messages|global_send|global_delete|global_admins|schema cache|does not exist|42P01|PGRST20/i.test(m);
    }
    function friendly(err) {
        const msg = String(err && err.message || '');
        const keys = Object.keys(ERR);
        for (let i = 0; i < keys.length; i++) if (msg.indexOf(keys[i]) >= 0) return ERR[keys[i]];
        if (isSetupMissing(err)) return 'Global chat is not set up yet. Run supabase-global-chat.sql in your Supabase SQL Editor.';
        if (/failed to fetch|network/i.test(msg)) return 'Cannot reach the server. Check your connection.';
        return 'Something went wrong. Please try again.';
    }

    let toastTimer = null;
    function toast(msg) {
        const t = $('glToast');
        t.textContent = msg;
        void t.offsetWidth;
        t.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3200);
    }

    function gate(kind, text) {
        const card = $('glGateCard');
        card.textContent = '';
        const add = function (title, body, actions) {
            card.appendChild(el('h2', { text: title }));
            card.appendChild(el('p', { text: body }));
            if (actions) card.appendChild(el('div', { class: 'gl-gate-actions' }, actions));
        };
        const link = function (label, href, primary) { return el('a', { class: 'gl-btn' + (primary ? ' gl-btn--primary' : ''), href: href, text: label }); };
        if (kind === 'loading') { card.appendChild(el('div', { class: 'gl-spinner', style: 'margin:0 auto 12px' })); card.appendChild(el('p', { text: 'Loading global chat...' })); }
        else if (kind === 'setup') add('Backend not connected', 'Paste your Supabase URL and anon key into supabase-config.js, then refresh.', [link('Home', 'index.html', true)]);
        else if (kind === 'login') add('Log in to join', 'Global chat is for logged-in SPECSOFT members. It only takes a moment.', [link('Log in', 'login.html?next=global.html', true), link('Sign up', 'login.html?mode=signup&next=global.html')]);
        else if (kind === 'sql') add('Global chat is not set up yet', 'Run supabase-global-chat.sql once in your Supabase SQL Editor, then refresh.', [link('Home', 'index.html', true)]);
        else if (kind === 'profile') add('Set up your profile first', 'Open your profile page once, then come back.', [link('Open profile', 'profile.html', true)]);
        else add('Could not load', text || 'Something went wrong.', [el('button', { type: 'button', class: 'gl-btn gl-btn--primary', onclick: function () { location.reload(); } }, 'Try again')]);
        $('glGate').hidden = false;
    }
    function hideGate() { $('glGate').hidden = true; }

    /* ------------------------------------------------------------ profiles */
    function cacheProfile(p) { if (p && p.id) S.profiles.set(p.id, p); }
    async function ensureProfiles(ids) {
        const need = ids.filter(function (id, i) { return id && !S.profiles.has(id) && ids.indexOf(id) === i; });
        if (!need.length) return;
        const res = await sb.from('profiles').select('id,username,display_name,avatar_url').in('id', need);
        if (res.data) res.data.forEach(cacheProfile);
    }

    function avatar(p, cls) {
        const name = nameOf(p);
        const wrap = el('span', { class: 'gl-av' + (cls ? ' ' + cls : '') }, name.charAt(0).toUpperCase());
        const url = p && safeHttps(p.avatar_url);
        if (url) {
            const img = el('img', { src: url, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
            img.addEventListener('error', function () { img.remove(); });
            wrap.appendChild(img);
        }
        return wrap;
    }

    /* ------------------------------------------------------------ text */
    function mentionsMe(body) {
        const u = S.profile && S.profile.username;
        if (!u || !body) return false;
        return body.toLowerCase().indexOf('@' + u.toLowerCase()) >= 0;
    }

    function renderText(body) {
        const frag = document.createDocumentFragment();
        const me = ((S.profile && S.profile.username) || '').toLowerCase();
        String(body).split(/(https?:\/\/[^\s<>"']+)/g).forEach(function (part, i) {
            if (i % 2 === 1) {
                frag.appendChild(el('a', { href: part, target: '_blank', rel: 'noopener noreferrer nofollow', text: part }));
                return;
            }
            part.split(/(@[A-Za-z0-9_.-]{2,32})/g).forEach(function (bit, j) {
                if (j % 2 === 1) frag.appendChild(el('span', { class: 'gl-mention' + (bit.slice(1).toLowerCase() === me ? ' is-me' : ''), text: bit }));
                else if (bit) frag.appendChild(document.createTextNode(bit));
            });
        });
        return frag;
    }

    function dayKey(d) { return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
    function dayLabel(d) {
        const now = new Date();
        if (dayKey(d) === dayKey(now)) return 'Today';
        const y = new Date(now.getTime() - 86400000);
        if (dayKey(d) === dayKey(y)) return 'Yesterday';
        return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
    }
    function clock(d) { return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
    function stamp(d) { return dayLabel(d) + ' at ' + clock(d); }

    function snippet(m) { return m.deleted_at ? 'Message deleted' : String(m.body || '').replace(/\s+/g, ' ').slice(0, 90); }

    /* ------------------------------------------------------------ feed */
    const feed = function () { return $('glFeed'); };
    function atBottomNow() { const f = feed(); return f.scrollHeight - f.scrollTop - f.clientHeight < 80; }
    function scrollToBottom() { const f = feed(); f.scrollTop = f.scrollHeight; S.atBottom = true; S.newCount = 0; paintJump(); }
    function paintJump() {
        $('glJump').hidden = S.atBottom;
        $('glJumpN').textContent = S.newCount > 0 ? String(S.newCount) : '';
    }

    function msgNode(m, prev) {
        const sender = m.sender || S.profiles.get(m.sender_id) || null;
        const d = new Date(m.created_at);
        const grouped = !!prev && prev.sender_id === m.sender_id && !m.reply_to && !prev.deleted_at === !m.deleted_at
            && (d - new Date(prev.created_at)) < GROUP_MS && dayKey(d) === dayKey(new Date(prev.created_at));
        const mine = S.me && m.sender_id === S.me.id;

        const node = el('div', { class: 'gl-msg' + (grouped ? ' is-grouped' : '') + (m.deleted_at ? ' is-deleted' : '') + (!mine && !m.deleted_at && mentionsMe(m.body) ? ' is-mention' : ''), 'data-id': m.id });

        node.appendChild(el('div', { class: 'gl-av-col' }, grouped ? el('span', { class: 'gl-hover-time', text: clock(d) }) : avatar(sender)));

        const col = el('div', { class: 'gl-body-col' });
        if (m.reply_to && !m.deleted_at) {
            const parent = S.byId.get(m.reply_to) || S.extra.get(m.reply_to);
            const pName = parent ? nameOf(parent.sender || S.profiles.get(parent.sender_id)) : 'a message';
            col.appendChild(el('button', { type: 'button', class: 'gl-quote', onclick: function () { jumpTo(m.reply_to); } },
                el('strong', { text: parent ? pName : 'Reply' }),
                el('span', { text: parent ? snippet(parent) : 'Original message' })));
        }
        if (!grouped) {
            col.appendChild(el('div', { class: 'gl-head' },
                el('span', { class: 'gl-name', text: nameOf(sender) }),
                sender && sender.username ? el('span', { class: 'gl-user', text: '@' + sender.username }) : null,
                el('span', { class: 'gl-time', text: stamp(d) })));
        }
        const text = el('div', { class: 'gl-text' });
        if (m.deleted_at) text.textContent = 'This message was deleted.'; else text.appendChild(renderText(m.body));
        col.appendChild(text);
        node.appendChild(col);

        if (!m.deleted_at) {
            const acts = el('div', { class: 'gl-actions' });
            acts.appendChild(iconBtn('Reply', ICON.reply, function () { startReply(m); }));
            if (mine || S.admin) acts.appendChild(iconBtn('Delete message', ICON.trash, function () { deleteMsg(m); }, true));
            node.appendChild(acts);
        }
        return node;
    }

    function iconBtn(label, svg, onclick, danger) {
        const b = el('button', { type: 'button', class: 'gl-iconbtn' + (danger ? ' is-danger' : ''), 'aria-label': label, title: label, onclick: onclick });
        b.innerHTML = svg;      // static icon strings above, never user text
        return b;
    }

    function renderFeed(keep) {
        const f = feed();
        const prevTop = f.scrollTop, prevH = f.scrollHeight;
        f.textContent = '';
        if (!S.noMore && S.msgs.length) {
            f.appendChild(el('button', { type: 'button', class: 'gl-older', onclick: loadOlder }, S.loadingOlder ? 'Loading...' : 'Load older messages'));
        }
        if (S.noMore || !S.msgs.length) {
            f.appendChild(el('div', { class: 'gl-msg gl-welcome' },
                el('div', { class: 'gl-av-col' }, el('span', { class: 'gl-av gl-av--logo', 'aria-hidden': 'true' }, 'S')),
                el('div', { class: 'gl-body-col' },
                    el('div', { class: 'gl-head' }, el('span', { class: 'gl-name', text: 'SPECSOFT' }), el('span', { class: 'gl-verified', title: 'Official', 'aria-label': 'Verified' })),
                    el('div', { class: 'gl-text', text: 'Welcome to Global Chat!' }),
                    el('div', { class: 'gl-text gl-text--soft', text: 'Be kind and have fun. ✨' }))));
        }
        if (!S.msgs.length) {
            f.appendChild(el('div', { class: 'gl-empty' }, el('span', { style: 'font-size:34px', text: '🌍' }), el('p', { text: 'Nobody has said anything yet. Be the first!' })));
            return;
        }
        let prev = null, lastDay = '';
        S.msgs.forEach(function (m) {
            const d = new Date(m.created_at);
            const k = dayKey(d);
            if (k !== lastDay) { f.appendChild(el('div', { class: 'gl-day', text: dayLabel(d) })); lastDay = k; prev = null; }
            f.appendChild(msgNode(m, prev));
            prev = m;
        });
        if (keep === 'bottom') scrollToBottom();
        else if (keep === 'older') f.scrollTop = prevTop + (f.scrollHeight - prevH);
        else f.scrollTop = prevTop;
    }

    function addMsg(m) {
        if (S.byId.has(m.id)) return false;
        S.byId.set(m.id, m);
        S.msgs.push(m);
        S.msgs.sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); });
        return true;
    }

    /* ------------------------------------------------------------ loading */
    const SELECT = 'id,sender_id,body,reply_to,created_at,deleted_at,sender:profiles(id,username,display_name,avatar_url)';

    async function fetchParents(rows) {
        const need = rows.map(function (m) { return m.reply_to; })
            .filter(function (id, i, a) { return id && !S.byId.has(id) && !S.extra.has(id) && a.indexOf(id) === i; });
        if (!need.length) return;
        const res = await sb.from('global_messages').select(SELECT).in('id', need);
        (res.data || []).forEach(function (p) { S.extra.set(p.id, p); cacheProfile(p.sender); });
    }

    async function loadFirst() {
        const res = await sb.from('global_messages').select(SELECT).order('created_at', { ascending: false }).limit(PAGE);
        if (res.error) throw res.error;
        const rows = (res.data || []).reverse();
        rows.forEach(function (m) { cacheProfile(m.sender); });
        await fetchParents(rows);
        rows.forEach(addMsg);
        S.noMore = rows.length < PAGE;
        renderFeed('bottom');
    }

    async function loadOlder() {
        if (S.loadingOlder || S.noMore || !S.msgs.length) return;
        S.loadingOlder = true;
        renderFeed('keep');
        try {
            const res = await sb.from('global_messages').select(SELECT).lt('created_at', S.msgs[0].created_at)
                .order('created_at', { ascending: false }).limit(PAGE);
            if (res.error) throw res.error;
            const rows = (res.data || []).reverse();
            rows.forEach(function (m) { cacheProfile(m.sender); });
            await fetchParents(rows);
            rows.forEach(addMsg);
            S.noMore = rows.length < PAGE;
        } catch (err) { toast(friendly(err)); }
        S.loadingOlder = false;
        renderFeed('older');
    }

    /* ------------------------------------------------------------ realtime */
    async function onInsert(row) {
        if (!row || S.byId.has(row.id)) return;
        try { await ensureProfiles([row.sender_id]); } catch (e) { /* shown as "Someone" */ }
        if (row.reply_to) { try { await fetchParents([row]); } catch (e) { /* ignore */ } }
        if (S.byId.has(row.id)) return;
        const m = Object.assign({}, row, { sender: S.profiles.get(row.sender_id) || null });
        const wasBottom = S.atBottom || atBottomNow();
        const mine = S.me && m.sender_id === S.me.id;
        addMsg(m);
        renderFeed(wasBottom || mine ? 'bottom' : 'keep');
        if (!wasBottom && !mine) { S.newCount++; S.atBottom = false; paintJump(); }
    }

    function onUpdate(row) {
        if (!row) return;
        const have = S.byId.get(row.id);
        if (have) { have.body = row.body; have.deleted_at = row.deleted_at; renderFeed('keep'); }
        else if (S.extra.has(row.id)) { const e = S.extra.get(row.id); e.body = row.body; e.deleted_at = row.deleted_at; }
    }

    function joinFeed() {
        S.feedCh = sb.channel('specsoft-global-feed')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'global_messages' }, function (p) { onInsert(p.new); })
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'global_messages' }, function (p) { onUpdate(p.new); })
            .subscribe();
    }

    /* ------------------------------------------------------------ presence */
    function paintOnline() {
        const people = [];
        S.online.forEach(function (v) { people.push(v); });
        people.sort(function (a, b) { return nameOf(a).localeCompare(nameOf(b)); });
        $('glOnlineN').textContent = String(people.length);
        const box = $('glSideList');
        box.textContent = '';
        if (!people.length) { box.appendChild(el('p', { class: 'gl-side-empty', text: 'Just you for now.' })); return; }
        people.forEach(function (p) {
            box.appendChild(el('div', { class: 'gl-person' }, avatar(p, 'gl-av--sm'), el('span', { class: 'gl-person-name', text: nameOf(p) + (S.me && p.id === S.me.id ? ' (you)' : '') }), el('i', { class: 'gl-person-dot', 'aria-hidden': 'true' })));
        });
    }

    function joinPresence() {
        const ch = sb.channel('specsoft-global-presence', { config: { presence: { key: S.me.id } } });
        S.presCh = ch;
        ch.on('presence', { event: 'sync' }, function () {
            const st = ch.presenceState ? ch.presenceState() : {};
            S.online = new Map();
            Object.keys(st).forEach(function (key) {
                const meta = st[key] && st[key][0];
                if (meta) S.online.set(key, { id: key, username: meta.username, display_name: meta.name, avatar_url: meta.avatar });
            });
            paintOnline();
        }).subscribe(function (status) {
            if (status === 'SUBSCRIBED') {
                ch.track({ name: S.profile.display_name || S.profile.username, username: S.profile.username, avatar: safeHttps(S.profile.avatar_url) || '' });
            }
        });
    }

    /* ------------------------------------------------------------ sending */
    function paintSend() {
        const v = $('glInput').value;
        const len = v.trim().length;
        $('glSend').disabled = S.sending || len === 0 || v.length > MAX_LEN;
        const c = $('glCount');
        c.textContent = v.length > MAX_LEN - 150 ? String(MAX_LEN - v.length) : '';
        c.classList.toggle('is-over', v.length > MAX_LEN);
    }
    function autosize() {
        const t = $('glInput');
        t.style.height = 'auto';
        t.style.height = Math.min(t.scrollHeight, 140) + 'px';
        paintSend();
    }

    function startReply(m) {
        S.replyTo = m;
        const sender = m.sender || S.profiles.get(m.sender_id);
        $('glReplyName').textContent = 'Replying to ' + nameOf(sender);
        $('glReplyText').textContent = snippet(m);
        $('glReplyBar').hidden = false;
        $('glInput').focus();
    }
    function cancelReply() { S.replyTo = null; $('glReplyBar').hidden = true; }

    async function send() {
        const input = $('glInput');
        const body = input.value.trim();
        if (!body || S.sending) return;
        if (body.length > MAX_LEN) { toast(ERR.too_long); return; }
        S.sending = true; paintSend();
        try {
            const res = await sb.rpc('global_send', { p_body: body, p_reply: S.replyTo ? S.replyTo.id : null });
            if (res.error) throw res.error;
            input.value = '';
            cancelReply();
            autosize();
            const row = res.data;
            if (row && row.id && !S.byId.has(row.id)) {
                const m = Object.assign({}, row, { sender: S.profile });
                if (m.reply_to) { try { await fetchParents([m]); } catch (e) { /* ignore */ } }
                addMsg(m);
                renderFeed('bottom');
            }
        } catch (err) { toast(friendly(err)); }
        S.sending = false; paintSend();
        if (window.matchMedia && !window.matchMedia('(pointer: coarse)').matches) input.focus();
    }

    async function deleteMsg(m) {
        if (!window.confirm('Delete this message for everyone?')) return;
        try {
            const res = await sb.rpc('global_delete', { p_id: m.id });
            if (res.error) throw res.error;
            m.deleted_at = new Date().toISOString(); m.body = '[deleted]';
            renderFeed('keep');
        } catch (err) { toast(friendly(err)); }
    }

    function jumpTo(id) {
        const node = feed().querySelector('[data-id="' + id + '"]');
        if (!node) { toast('That message is further back. Load older messages to see it.'); return; }
        node.scrollIntoView({ block: 'center' });
        node.classList.remove('is-flash'); void node.offsetWidth; node.classList.add('is-flash');
    }

    /* ------------------------------------------------------------ side panel (phones) */
    function openSide(open) {
        $('glApp').classList.toggle('is-side', open);
        $('glSideBtn').setAttribute('aria-expanded', String(open));
    }

    /* ------------------------------------------------------------ start */
    function wire() {
        const input = $('glInput');
        input.addEventListener('input', autosize);
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
                if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;     // phones: Enter = new line, use the button
                e.preventDefault(); send();
            } else if (e.key === 'Escape') cancelReply();
        });
        $('glSend').addEventListener('click', send);
        $('glReplyCancel').addEventListener('click', cancelReply);
        $('glJump').addEventListener('click', scrollToBottom);
        $('glSideBtn').addEventListener('click', function () { openSide(!$('glApp').classList.contains('is-side')); });
        $('glSideClose').addEventListener('click', function () { openSide(false); });
        $('glScrim').addEventListener('click', function () { openSide(false); });
        feed().addEventListener('scroll', function () {
            S.atBottom = atBottomNow();
            if (S.atBottom) S.newCount = 0;
            paintJump();
        }, { passive: true });
    }

    async function boot() {
        wire();
        if (!sb) { gate('setup'); return; }
        gate('loading');

        let session = null;
        try { session = (await sb.auth.getSession()).data.session; } catch (e) { session = null; }
        if (!session || !session.user) { gate('login'); return; }
        S.me = session.user;

        try {
            const pr = await sb.from('profiles').select('id,username,display_name,avatar_url').eq('id', S.me.id).maybeSingle();
            if (pr.error) throw pr.error;
            if (!pr.data) { gate('profile'); return; }
            S.profile = pr.data;
            cacheProfile(S.profile);

            try {
                const ad = await sb.from('global_admins').select('user_id').eq('user_id', S.me.id).maybeSingle();
                S.admin = !!(ad && ad.data);
            } catch (e) { S.admin = false; }

            await loadFirst();
        } catch (err) {
            console.error('Global chat failed to load:', err);
            if (isSetupMissing(err)) gate('sql'); else gate('error', friendly(err));
            return;
        }

        hideGate();
        joinFeed();
        joinPresence();
        paintOnline();
        sb.auth.onAuthStateChange(function (event) { if (event === 'SIGNED_OUT') location.reload(); });
        if (window.matchMedia && !window.matchMedia('(pointer: coarse)').matches) $('glInput').focus();
    }

    boot();
})();
