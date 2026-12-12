/* ==========================================================================
   SPECSOFT® Global Chat (global.js)  v3
   Its own page. Needs: supabase-config.js, supabase-global-chat.sql and
   supabase-global-chat-v2.sql (run once each).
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
    const MAX_IMG = 5 * 1024 * 1024;
    const GROUP_MS = 5 * 60 * 1000;  // same person within 5 minutes = grouped
    const QUICK = ['👍', '❤️', '😂', '🔥', '😭', '🎉', '💀'];
    const EMOJI = ('😀 😃 😄 😁 😆 😅 😂 🤣 🥲 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😝 😜 🤪 🤨 🧐 🤓 😎 🥸 🤩 🥳 😏 😒 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤬 🤯 😳 🥵 🥶 😱 😨 😰 😥 😓 🤗 🤔 🫡 🤭 🤫 🫢 😶 😐 😑 😬 🙄 😯 😦 😧 😮 😲 🥱 😴 🤤 😪 😵 🤐 🥴 🤢 🤮 🤧 😷 🤒 🤕 🤑 🤠 😈 👿 👹 👺 🤡 💩 👻 💀 ☠️ 👽 🤖 🎃 ' +
        '👋 🤚 🖐️ ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 💪 🧠 👀 👁️ ' +
        '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❤️‍🔥 💕 💞 💓 💗 💖 💘 💝 💯 💢 💥 💫 💦 💨 🔥 ✨ ⭐ 🌟 ⚡ 🌈 ☀️ 🌙 ❄️ 🌍 ' +
        '🎉 🎊 🎈 🎁 🏆 🥇 🎮 🕹️ 🎧 🎵 🎶 🎸 🎹 🎬 📸 💻 🖥️ ⌨️ 🖱️ 📱 💡 🔧 🚀 🛸 🍕 🍔 🍟 🌮 🍿 🍩 🍪 ☕ 🧋 🍺 🐶 🐱 🦊 🐼 🐸 🐵 🦄 🐢').split(' ');

    const GIPHY_KEY = String(window.GIPHY_API_KEY || '').trim();
    const GIPHY_READY = !!GIPHY_KEY && !/^PASTE_/i.test(GIPHY_KEY);

    // same image scanner settings as Chats (nsfw/mobilenet_v2_mid/ next to the pages)
    const NSFW_CFG = {
        cdn: ['https://cdn.jsdelivr.net/npm/nsfwjs@4.4.0/dist/browser/nsfwjs.min.js', 'https://unpkg.com/nsfwjs@4.4.0'],
        model: 'nsfw/mobilenet_v2_mid/', modelType: 'graph',
        explicit: 0.55, suggestive: 0.75
    };

    const $ = function (id) { return document.getElementById(id); };

    function el(tag, attrs) {
        const n = document.createElement(tag);
        if (attrs) Object.keys(attrs).forEach(function (k) {
            const v = attrs[k];
            if (v === null || v === undefined || v === false) return;
            if (k === 'text') n.textContent = v;
            else if (k === 'class') n.className = v;
            else if (k === 'style') n.setAttribute('style', v);
            else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
            else n.setAttribute(k, v === true ? '' : v);
        });
        const put = function (c) {
            if (c === null || c === undefined || c === false) return;
            if (Array.isArray(c)) { c.forEach(put); return; }
            n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
        };
        for (let i = 2; i < arguments.length; i++) put(arguments[i]);
        return n;
    }

    function safeHttps(v) { return typeof v === 'string' && /^https:\/\/[^\s]+$/i.test(v) ? v : null; }
    function nameOf(p) { return (p && (p.display_name || p.username)) || 'Someone'; }
    function isGiphy(u) { return /^https:\/\/(?:media\d*|i)\.giphy\.com\//i.test(u || ''); }

    const ICON = {
        react: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M8 14s1.5 2.2 4 2.2S16 14 16 14"/><line x1="9" y1="9.5" x2="9.01" y2="9.5"/><line x1="15" y1="9.5" x2="15.01" y2="9.5"/></svg>',
        reply: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>',
        edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
        trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>'
    };

    const ERR = {
        not_authenticated: 'Please log in again.',
        no_profile: 'Set up your profile first (open your profile page once).',
        empty_message: 'Write something first.',
        too_long: 'That message is too long (1000 characters max).',
        slow_down: 'Slow down a little, one message every second or so.',
        not_allowed: 'You cannot do that.',
        bad_media: 'That picture or GIF cannot be sent.',
        bad_emoji: 'That reaction is not allowed.',
        too_many_reactions: 'You can add up to 6 different reactions to one message.'
    };

    const S = {
        me: null, profile: null, admin: false,
        msgs: [], byId: new Map(), extra: new Map(), profiles: new Map(),
        reacts: new Map(),                       // message id -> Map(emoji -> Set(user ids))
        noMore: false, loadingOlder: false,
        replyTo: null, sending: false, editing: null,
        attach: null,                            // { file, preview }
        atBottom: true, newCount: 0, query: '',
        online: new Map(), typing: new Map(),
        feedCh: null, presCh: null, presReady: false, lastTypingSent: 0,
        pickMode: 'compose', reactTarget: null,
        mention: { list: [], idx: 0, open: false }
    };

    /* ------------------------------------------------------------ helpers */
    function isSetupMissing(err) {
        const m = String(err && (err.message || err.details || err.code) || '');
        return /42P01|PGRST205|PGRST202|schema cache|relation "?[\w.]*global_\w+"? does not exist|could not find the (table|function)/i.test(m);
    }
    function isPermission(err) {
        const m = String(err && (err.message || err.details || err.code) || '');
        return /42501|permission denied|row-level security/i.test(m);
    }
    function needsV2(err) {
        const m = String(err && (err.message || err.details || err.code) || '');
        return /global_reactions|global_react|global_edit|attachment_url|attachment_kind|edited_at|bucket not found|p_url|p_kind/i.test(m);
    }
    function rawMsg(err) { return String(err && (err.message || err.details || err.code) || '').replace(/\s+/g, ' ').slice(0, 110); }
    function friendly(err) {
        const msg = String(err && err.message || '');
        const keys = Object.keys(ERR);
        for (let i = 0; i < keys.length; i++) if (msg.indexOf(keys[i]) >= 0) return ERR[keys[i]];
        console.warn('[SPECSOFT global] server said:', err);
        // Supabase has the SQL but has not refreshed its API cache yet
        if (/schema cache/i.test(msg)) return 'Supabase has not refreshed yet. Run  notify pgrst, \'reload schema\';  in the SQL Editor, wait 10 seconds, then refresh. [' + rawMsg(err) + ']';
        if (needsV2(err)) return 'Part of supabase-global-chat-v2.sql is missing. [' + rawMsg(err) + ']';
        if (isSetupMissing(err)) return 'Global chat is not set up yet. Run supabase-global-chat.sql. [' + rawMsg(err) + ']';
        if (isPermission(err)) return 'Supabase blocked that (permissions). Run supabase-global-chat-fix.sql. [' + rawMsg(err) + ']';
        if (/failed to fetch|network/i.test(msg)) return 'Cannot reach the server. Check your connection.';
        return 'Something went wrong. [' + rawMsg(err) + ']';
    }

    let toastTimer = null;
    function toast(msg) {
        const t = $('glToast');
        t.textContent = msg;
        void t.offsetWidth;
        t.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3600);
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
        else if (kind === 'sql') add('Global chat is not set up yet', 'Run supabase-global-chat.sql, then supabase-global-chat-v2.sql, in your Supabase SQL Editor, then refresh.', [link('Home', 'index.html', true)]);
        else if (kind === 'perm') add('Supabase blocked access', 'The tables exist but this account is not allowed to read them yet. Run supabase-global-chat-fix.sql in your Supabase SQL Editor, then refresh.', [link('Home', 'index.html', true)]);
        else if (kind === 'profile') add('Set up your profile first', 'Open your profile page once, then come back.', [link('Open profile', 'profile.html', true)]);
        else add('Could not load', text || 'Something went wrong.', [el('button', { type: 'button', class: 'gl-btn gl-btn--primary', onclick: function () { location.reload(); } }, 'Try again')]);
        if (text && (kind === 'sql' || kind === 'perm' || kind === 'error')) card.appendChild(el('p', { style: 'margin:14px 0 0;font-family:JetBrains Mono,monospace;font-size:11.5px;opacity:.7;word-break:break-word', text: 'Details: ' + text }));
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

    function hueOf(str) {
        let h = 0;
        for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360;
        return h;
    }
    // coloured initial when there is no picture, a picture on top when there is one
    function avatar(p, cls) {
        const name = nameOf(p);
        const wrap = el('span', { class: 'gl-av' + (cls ? ' ' + cls : ''), style: 'background:hsl(' + hueOf(String((p && (p.id || p.username)) || name)) + ' 48% 34%);color:#fff;border-color:transparent' }, name.charAt(0).toUpperCase());
        const url = p && safeHttps(p.avatar_url);
        if (url) {
            const img = el('img', { src: url, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
            img.addEventListener('error', function () { img.remove(); });
            wrap.appendChild(img);
        }
        return wrap;
    }

    /* ------------------------------------------------------------ rich text */
    function mentionsMe(body) {
        const u = S.profile && S.profile.username;
        if (!u || !body) return false;
        return body.toLowerCase().indexOf('@' + u.toLowerCase()) >= 0;
    }

    const INLINE_RE = /(\*\*[^*\n]+?\*\*|~~[^~\n]+?~~|\*[^*\s][^*\n]*?\*|https?:\/\/[^\s<>"']+|@[A-Za-z0-9_.-]{2,32})/g;

    function inlineNodes(text, depth) {
        const frag = document.createDocumentFragment();
        const me = ((S.profile && S.profile.username) || '').toLowerCase();
        String(text).split(INLINE_RE).forEach(function (part, i) {
            if (!part) return;
            if (i % 2 === 0) { frag.appendChild(document.createTextNode(part)); return; }
            if (/^https?:/i.test(part)) {
                frag.appendChild(el('a', { href: part, target: '_blank', rel: 'noopener noreferrer nofollow', text: part }));
            } else if (part.charAt(0) === '@') {
                frag.appendChild(el('span', { class: 'gl-mention' + (part.slice(1).toLowerCase() === me ? ' is-me' : ''), text: part }));
            } else if (depth < 2 && part.slice(0, 2) === '**') {
                frag.appendChild(el('strong', null, inlineNodes(part.slice(2, -2), depth + 1)));
            } else if (depth < 2 && part.slice(0, 2) === '~~') {
                frag.appendChild(el('s', null, inlineNodes(part.slice(2, -2), depth + 1)));
            } else if (depth < 2 && part.charAt(0) === '*') {
                frag.appendChild(el('em', null, inlineNodes(part.slice(1, -1), depth + 1)));
            } else {
                frag.appendChild(document.createTextNode(part));
            }
        });
        return frag;
    }

    // ```code blocks```, `inline code`, **bold**, *italic*, ~~strike~~, links, @mentions
    function renderRich(body) {
        const frag = document.createDocumentFragment();
        String(body).split(/```([\s\S]*?)```/g).forEach(function (chunk, i) {
            if (i % 2 === 1) {
                const code = chunk.replace(/^[a-z0-9+#-]{1,12}\n/i, '').replace(/^\n+|\n+$/g, '');
                frag.appendChild(el('pre', { class: 'gl-pre' }, el('code', { text: code })));
                return;
            }
            chunk.split(/`([^`\n]+)`/g).forEach(function (piece, j) {
                if (j % 2 === 1) frag.appendChild(el('code', { class: 'gl-code', text: piece }));
                else if (piece) frag.appendChild(inlineNodes(piece, 0));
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
        return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
    }
    function clock(d) { return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
    function stamp(d) { return dayLabel(d) + ' at ' + clock(d); }

    function snippet(m) {
        if (m.deleted_at) return 'Message deleted';
        const t = String(m.body || '').replace(/\s+/g, ' ').slice(0, 90);
        return t || (m.attachment_kind === 'gif' ? 'GIF' : m.attachment_url ? 'Picture' : '');
    }

    /* ------------------------------------------------------------ reactions */
    function reactMap(id) {
        let m = S.reacts.get(id);
        if (!m) { m = new Map(); S.reacts.set(id, m); }
        return m;
    }
    function reactAdd(id, emoji, uid) {
        const m = reactMap(id);
        if (!m.has(emoji)) m.set(emoji, new Set());
        m.get(emoji).add(uid);
    }
    function reactRemove(id, emoji, uid) {
        const m = S.reacts.get(id);
        if (!m || !m.has(emoji)) return;
        m.get(emoji).delete(uid);
        if (!m.get(emoji).size) m.delete(emoji);
    }

    async function loadReacts(ids) {
        if (!ids.length) return;
        try {
            const res = await sb.from('global_reactions').select('message_id,user_id,emoji').in('message_id', ids);
            if (res.error) throw res.error;
            (res.data || []).forEach(function (r) { reactAdd(r.message_id, r.emoji, r.user_id); });
        } catch (e) { /* v2 SQL not run yet: reactions just stay empty */ }
    }

    async function toggleReact(m, emoji) {
        if (!m || m.deleted_at) return;
        const had = !!(S.reacts.get(m.id) && S.reacts.get(m.id).has(emoji) && S.reacts.get(m.id).get(emoji).has(S.me.id));
        if (had) reactRemove(m.id, emoji, S.me.id); else reactAdd(m.id, emoji, S.me.id);
        renderFeed('keep');
        try {
            const res = await sb.rpc('global_react', { p_id: m.id, p_emoji: emoji });
            if (res.error) throw res.error;
        } catch (err) {
            if (had) reactAdd(m.id, emoji, S.me.id); else reactRemove(m.id, emoji, S.me.id);
            renderFeed('keep');
            toast(friendly(err));
        }
    }

    function reactionsRow(m) {
        const map = S.reacts.get(m.id);
        if (!map || !map.size) return null;
        const row = el('div', { class: 'gl-reacts' });
        map.forEach(function (users, emoji) {
            const mine = users.has(S.me.id);
            const b = el('button', { type: 'button', class: 'gl-react' + (mine ? ' is-mine' : ''), 'aria-pressed': String(mine), 'aria-label': emoji + ' ' + users.size, onclick: function () { toggleReact(m, emoji); } },
                el('span', { text: emoji }), el('b', { text: String(users.size) }));
            row.appendChild(b);
        });
        return row;
    }

    /* ------------------------------------------------------------ popovers */
    function closePops(except) {
        ['glEmoji', 'glGif', 'glQuick', 'glMention'].forEach(function (id) { if (id !== except) $(id).hidden = true; });
        $('glEmojiBtn').setAttribute('aria-expanded', String(except === 'glEmoji'));
        $('glGifBtn').setAttribute('aria-expanded', String(except === 'glGif'));
        if (except !== 'glMention') S.mention.open = false;
    }

    function buildEmojiPicker() {
        const box = $('glEmoji');
        box.textContent = '';
        box.appendChild(el('div', { class: 'gl-pop-title', id: 'glEmojiTitle', text: 'Emoji' }));
        const grid = el('div', { class: 'gl-emoji-grid' });
        EMOJI.forEach(function (e) {
            grid.appendChild(el('button', { type: 'button', 'aria-label': e, text: e, onclick: function () { pickEmoji(e); } }));
        });
        box.appendChild(grid);
    }

    function openEmoji(mode, target) {
        S.pickMode = mode; S.reactTarget = target || null;
        closePops('glEmoji');
        $('glEmojiTitle').textContent = mode === 'react' ? 'Add a reaction' : 'Emoji';
        $('glEmoji').hidden = false;
        $('glEmojiBtn').setAttribute('aria-expanded', 'true');
    }

    function pickEmoji(e) {
        if (S.pickMode === 'react' && S.reactTarget) {
            toggleReact(S.reactTarget, e);
            closePops();
            return;
        }
        const t = $('glInput');
        const a = t.selectionStart == null ? t.value.length : t.selectionStart;
        const b = t.selectionEnd == null ? a : t.selectionEnd;
        if (t.value.length - (b - a) + e.length > MAX_LEN) { toast(ERR.too_long); return; }
        t.value = t.value.slice(0, a) + e + t.value.slice(b);
        t.selectionStart = t.selectionEnd = a + e.length;
        t.focus();
        autosize();
    }

    function showQuick(btn, m) {
        const q = $('glQuick');
        q.textContent = '';
        QUICK.forEach(function (e) {
            q.appendChild(el('button', { type: 'button', role: 'menuitem', 'aria-label': 'React ' + e, text: e, onclick: function () { closePops(); toggleReact(m, e); } }));
        });
        q.appendChild(el('button', { type: 'button', role: 'menuitem', 'aria-label': 'More reactions', text: '＋', style: 'font-size:20px;color:var(--gl-mute)', onclick: function () { openEmoji('react', m); } }));
        closePops('glQuick');
        q.hidden = false;
        const r = btn.getBoundingClientRect(), w = q.offsetWidth, h = q.offsetHeight;
        let left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
        let top = r.top - h - 8;
        if (top < 8) top = r.bottom + 8;
        q.style.left = left + 'px'; q.style.top = top + 'px';
    }

    /* ------------------------------------------------------------ GIFs */
    let gifTimer = null, gifSeq = 0;
    function gifNote(text) { const g = $('glGifGrid'); g.textContent = ''; g.appendChild(el('div', { class: 'gl-gif-note', text: text })); }

    async function gifLoad(q) {
        const seq = ++gifSeq;
        const g = $('glGifGrid');
        if (!GIPHY_READY) { gifNote('GIFs are not set up yet. Add a GIPHY API key in global.html.'); return; }
        gifNote('Loading...');
        try {
            const p = new URLSearchParams({ api_key: GIPHY_KEY, limit: '24', rating: 'pg-13', lang: 'en' });
            if (q) p.set('q', q);
            const r = await fetch('https://api.giphy.com/v1/gifs/' + (q ? 'search' : 'trending') + '?' + p.toString());
            if (!r.ok) throw new Error('giphy ' + r.status);
            const j = await r.json();
            if (seq !== gifSeq) return;
            g.textContent = '';
            const items = (j.data || []).filter(function (it) { return it && it.images && it.images.fixed_width && it.images.original; });
            if (!items.length) { gifNote('No GIFs found.'); return; }
            items.forEach(function (it) {
                const full = (it.images.original.url || '').split('?')[0];
                const thumb = it.images.fixed_width.url;
                if (!isGiphy(full) || !isGiphy(thumb)) return;
                g.appendChild(el('button', { type: 'button', 'aria-label': it.title || 'GIF', onclick: function () { sendGif(full); } },
                    el('img', { src: thumb, alt: it.title || 'GIF', loading: 'lazy', referrerpolicy: 'no-referrer' })));
            });
        } catch (e) { if (seq === gifSeq) gifNote('Could not load GIFs. Try again.'); }
    }

    function openGif() {
        closePops('glGif');
        $('glGif').hidden = false;
        $('glGifBtn').setAttribute('aria-expanded', 'true');
        $('glGifQ').value = '';
        gifLoad('');
        if (window.matchMedia && !window.matchMedia('(pointer: coarse)').matches) $('glGifQ').focus();
    }

    /* ------------------------------------------------------------ image safety scan (same model as Chats) */
    const NSFW = { promise: null, model: null };
    function loadScript(url) {
        return new Promise(function (resolve, reject) {
            const s = document.createElement('script');
            s.src = url; s.async = true; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
            s.onload = function () { resolve(); };
            s.onerror = function () { s.remove(); reject(new Error('could not load ' + url)); };
            document.head.appendChild(s);
        });
    }
    function ensureNsfw() {
        if (NSFW.promise) return NSFW.promise;
        NSFW.promise = (async function () {
            try {
                if (!window.nsfwjs) {
                    let last = null;
                    for (let i = 0; i < NSFW_CFG.cdn.length && !window.nsfwjs; i++) { try { await loadScript(NSFW_CFG.cdn[i]); } catch (e) { last = e; } }
                    if (!window.nsfwjs) throw last || new Error('scanner did not start');
                }
                NSFW.model = await window.nsfwjs.load(new URL(NSFW_CFG.model, location.href).href, NSFW_CFG.modelType ? { type: NSFW_CFG.modelType } : undefined);
            } catch (e) {
                NSFW.model = null;
                NSFW.promise = null;          // try again next time
                console.warn('[SPECSOFT global] image scanner could not start:', e);
            }
            return NSFW.model;
        })();
        return NSFW.promise;
    }
    // 'safe' | 'sensitive' | 'unavailable'
    async function scanImage(file) {
        const model = await ensureNsfw();
        if (!model) return 'unavailable';
        const url = URL.createObjectURL(file);
        try {
            const img = await new Promise(function (resolve, reject) {
                const im = new Image();
                im.onload = function () { resolve(im); };
                im.onerror = function () { reject(new Error('decode')); };
                im.src = url;
            });
            const preds = await model.classify(img);
            const p = {};
            (preds || []).forEach(function (x) { p[x.className] = x.probability; });
            const x = (p.Porn || 0) + (p.Hentai || 0), s = p.Sexy || 0;
            return (x >= NSFW_CFG.explicit || s >= NSFW_CFG.suggestive) ? 'sensitive' : 'safe';
        } catch (e) { return 'unavailable'; }
        finally { URL.revokeObjectURL(url); }
    }

    /* ------------------------------------------------------------ feed */
    const feed = function () { return $('glFeed'); };
    function atBottomNow() { const f = feed(); return f.scrollHeight - f.scrollTop - f.clientHeight < 80; }
    function scrollToBottom() { const f = feed(); f.scrollTop = f.scrollHeight; S.atBottom = true; S.newCount = 0; paintJump(); }
    function paintJump() {
        $('glJump').hidden = S.atBottom;
        $('glJumpN').textContent = S.newCount > 0 ? String(S.newCount) : '';
    }

    function iconBtn(label, svg, onclick, danger) {
        const b = el('button', { type: 'button', class: 'gl-iconbtn' + (danger ? ' is-danger' : ''), 'aria-label': label, title: label, onclick: onclick });
        b.innerHTML = svg;      // static icon strings above, never user text
        return b;
    }

    function msgNode(m, prev) {
        const sender = m.sender || S.profiles.get(m.sender_id) || null;
        const d = new Date(m.created_at);
        const grouped = !!prev && prev.sender_id === m.sender_id && !m.reply_to && !prev.deleted_at && !m.deleted_at
            && (d - new Date(prev.created_at)) < GROUP_MS && dayKey(d) === dayKey(new Date(prev.created_at));
        const mine = !!(S.me && m.sender_id === S.me.id);

        const node = el('div', { class: 'gl-msg' + (grouped ? ' is-grouped' : '') + (mine ? ' is-mine' : '') + (m.deleted_at ? ' is-deleted' : '') + (!mine && !m.deleted_at && mentionsMe(m.body) ? ' is-mention' : ''), 'data-id': m.id });

        node.appendChild(el('div', { class: 'gl-av-col' }, grouped ? el('span', { class: 'gl-hover-time', text: clock(d) }) : avatar(sender)));

        const col = el('div', { class: 'gl-body-col' });
        if (m.reply_to && !m.deleted_at) {
            const parent = S.byId.get(m.reply_to) || S.extra.get(m.reply_to);
            const pName = parent ? nameOf(parent.sender || S.profiles.get(parent.sender_id)) : 'Reply';
            col.appendChild(el('button', { type: 'button', class: 'gl-quote', onclick: function () { jumpTo(m.reply_to); } },
                el('strong', { text: pName }),
                el('span', { text: parent ? snippet(parent) : 'Original message' })));
        }
        if (!grouped) {
            col.appendChild(el('div', { class: 'gl-head' },
                el('span', { class: 'gl-name', text: nameOf(sender) }),
                el('span', { class: 'gl-stamp', text: stamp(d) })));
        }

        if (S.editing === m.id) {
            col.appendChild(editorNode(m));
        } else {
            if (m.deleted_at) {
                col.appendChild(el('div', { class: 'gl-text', text: 'This message was deleted.' }));
            } else {
                if (m.body) {
                    const text = el('div', { class: 'gl-text' });
                    text.appendChild(renderRich(m.body));
                    if (m.edited_at) text.appendChild(el('span', { class: 'gl-edited', text: '(edited)' }));
                    col.appendChild(text);
                }
                const media = m.attachment_url && safeHttps(m.attachment_url);
                if (media && (m.attachment_kind === 'gif' ? isGiphy(media) : true)) {
                    col.appendChild(el('a', { class: 'gl-media', href: media, target: '_blank', rel: 'noopener noreferrer' },
                        el('img', { src: media, alt: m.attachment_kind === 'gif' ? 'GIF' : 'Picture', loading: 'lazy', referrerpolicy: 'no-referrer' })));
                }
                const rr = reactionsRow(m);
                if (rr) col.appendChild(rr);
            }
        }
        node.appendChild(col);

        if (!m.deleted_at && S.editing !== m.id) {
            const acts = el('div', { class: 'gl-actions' });
            const rb = iconBtn('React', ICON.react, function (e) { e.stopPropagation(); showQuick(rb, m); });
            acts.appendChild(rb);
            acts.appendChild(iconBtn('Reply', ICON.reply, function () { startReply(m); }));
            if (mine) acts.appendChild(iconBtn('Edit message', ICON.edit, function () { startEdit(m); }));
            if (mine || S.admin) acts.appendChild(iconBtn('Delete message', ICON.trash, function () { deleteMsg(m); }, true));
            node.appendChild(acts);
        }
        return node;
    }

    function editorNode(m) {
        const ta = el('textarea', { maxlength: String(MAX_LEN), 'aria-label': 'Edit message' });
        ta.value = m.body || '';
        const save = el('button', { type: 'button', class: 'gl-btn gl-btn--primary', text: 'Save', onclick: function () { saveEdit(m, ta.value); } });
        const cancel = el('button', { type: 'button', class: 'gl-btn', text: 'Cancel', onclick: function () { S.editing = null; renderFeed('keep'); } });
        ta.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); saveEdit(m, ta.value); }
            else if (e.key === 'Escape') { S.editing = null; renderFeed('keep'); }
        });
        setTimeout(function () { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0);
        return el('div', { class: 'gl-edit' }, ta, el('div', { class: 'gl-edit-actions' }, save, cancel, el('small', { text: 'Enter to save, Esc to cancel' })));
    }

    function matchesQuery(m) {
        const q = S.query;
        if (!q) return true;
        if (m.deleted_at) return false;
        const p = m.sender || S.profiles.get(m.sender_id) || {};
        return (String(m.body || '') + ' ' + (p.display_name || '') + ' ' + (p.username || '')).toLowerCase().indexOf(q) >= 0;
    }

    // the first thing at the very top of the room (shown once you have scrolled back to the start)
    function welcomeNode() {
        const logo = el('span', { class: 'gl-av gl-av--logo', style: 'background:linear-gradient(135deg,var(--gl-accent),#fff);color:#0a0a0b;border-color:transparent' }, 'S');
        return el('div', { class: 'gl-msg' },
            el('div', { class: 'gl-av-col' }, logo),
            el('div', { class: 'gl-body-col' },
                el('div', { class: 'gl-head' }, el('span', { class: 'gl-name', text: 'SPECSOFT' })),
                el('div', { class: 'gl-text', text: 'Welcome to Global Chat!' }),
                el('div', { class: 'gl-sub', text: 'Be kind, follow the rules, and enjoy your stay at SPECSOFT. \u2728' })));
    }

    function renderFeed(keep) {
        const f = feed();
        const prevTop = f.scrollTop, prevH = f.scrollHeight;
        f.textContent = '';
        if (!S.noMore && S.msgs.length && !S.query) {
            f.appendChild(el('button', { type: 'button', class: 'gl-older', onclick: loadOlder }, S.loadingOlder ? 'Loading...' : 'Load older messages'));
        }
        if (S.noMore && !S.query) f.appendChild(welcomeNode());
        const list = S.msgs.filter(matchesQuery);
        if (!list.length) {
            f.appendChild(el('div', { class: 'gl-empty' },
                el('span', { style: 'font-size:34px', text: S.query ? '\uD83D\uDD0D' : '\uD83C\uDF0D' }),
                el('p', { text: S.query ? 'No loaded messages match that search.' : 'Nobody has said anything yet. Be the first!' })));
            return;
        }
        let prev = null;
        list.forEach(function (m) {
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
    const SELECT_V2 = 'id,sender_id,body,reply_to,created_at,deleted_at,edited_at,attachment_url,attachment_kind';
    const SELECT_V1 = 'id,sender_id,body,reply_to,created_at,deleted_at';
    let SELECT = SELECT_V2;

    async function query(build) {
        let res = await build(SELECT);
        if (res.error && SELECT === SELECT_V2 && needsV2(res.error)) {      // v2 SQL not run yet: still show text messages
            SELECT = SELECT_V1;
            res = await build(SELECT);
        }
        return res;
    }

    // fetch the people behind a batch of messages (one small query, no table join needed)
    async function withSenders(rows) {
        try { await ensureProfiles(rows.map(function (m) { return m.sender_id; })); } catch (e) { /* shown as "Someone" */ }
        rows.forEach(function (m) { m.sender = S.profiles.get(m.sender_id) || null; });
    }

    async function fetchParents(rows) {
        const need = rows.map(function (m) { return m.reply_to; })
            .filter(function (id, i, a) { return id && !S.byId.has(id) && !S.extra.has(id) && a.indexOf(id) === i; });
        if (!need.length) return;
        const res = await query(function (sel) { return sb.from('global_messages').select(sel).in('id', need); });
        const got = res.data || [];
        await withSenders(got);
        got.forEach(function (p) { S.extra.set(p.id, p); });
    }

    async function loadFirst() {
        const res = await query(function (sel) { return sb.from('global_messages').select(sel).order('created_at', { ascending: false }).limit(PAGE); });
        if (res.error) throw res.error;
        const rows = (res.data || []).reverse();
        await withSenders(rows);
        await fetchParents(rows);
        await loadReacts(rows.map(function (m) { return m.id; }));
        rows.forEach(addMsg);
        S.noMore = rows.length < PAGE;
        renderFeed('bottom');
    }

    async function loadOlder() {
        if (S.loadingOlder || S.noMore || !S.msgs.length) return;
        S.loadingOlder = true;
        renderFeed('keep');
        try {
            const before = S.msgs[0].created_at;
            const res = await query(function (sel) { return sb.from('global_messages').select(sel).lt('created_at', before).order('created_at', { ascending: false }).limit(PAGE); });
            if (res.error) throw res.error;
            const rows = (res.data || []).reverse();
            await withSenders(rows);
            await fetchParents(rows);
            await loadReacts(rows.map(function (m) { return m.id; }));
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
        const mine = !!(S.me && m.sender_id === S.me.id);
        S.typing.delete(m.sender_id); paintTyping();
        addMsg(m);
        renderFeed(wasBottom || mine ? 'bottom' : 'keep');
        if (!wasBottom && !mine) { S.newCount++; S.atBottom = false; paintJump(); }
    }

    function onUpdate(row) {
        if (!row) return;
        const have = S.byId.get(row.id) || S.extra.get(row.id);
        if (!have) return;
        have.body = row.body; have.deleted_at = row.deleted_at; have.edited_at = row.edited_at;
        have.attachment_url = row.attachment_url; have.attachment_kind = row.attachment_kind;
        if (row.deleted_at) S.reacts.delete(row.id);
        if (S.byId.has(row.id)) renderFeed('keep');
    }

    function joinFeed() {
        S.feedCh = sb.channel('specsoft-global-feed')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'global_messages' }, function (p) { onInsert(p.new); })
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'global_messages' }, function (p) { onUpdate(p.new); })
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'global_reactions' }, function (p) {
                const r = p.new; if (!r || !S.byId.has(r.message_id)) return;
                reactAdd(r.message_id, r.emoji, r.user_id); renderFeed('keep');
            })
            .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'global_reactions' }, function (p) {
                const r = p.old; if (!r || !r.message_id || !r.emoji || !r.user_id) return;
                reactRemove(r.message_id, r.emoji, r.user_id); renderFeed('keep');
            })
            .subscribe();
    }

    /* ------------------------------------------------------------ presence + typing */
    function paintOnline() {
        const people = [];
        S.online.forEach(function (v) { people.push(v); });
        people.sort(function (a, b) { return nameOf(a).localeCompare(nameOf(b)); });
        $('glOnlineN').textContent = String(people.length);
        $('glOnlineN2').textContent = String(people.length);
        const box = $('glSideList');
        box.textContent = '';
        if (!people.length) { box.appendChild(el('p', { class: 'gl-side-empty', text: 'Just you for now.' })); return; }
        people.forEach(function (p) {
            const you = S.me && p.id === S.me.id;
            box.appendChild(el('div', { class: 'gl-person' },
                el('span', { class: 'gl-person-av' }, avatar(p, 'gl-av--sm')),
                el('span', { class: 'gl-person-text' }, el('strong', { text: nameOf(p) + (you ? ' (you)' : '') }), el('small', { text: 'Online' }))));
        });
    }

    function paintTyping() {
        const now = Date.now();
        S.typing.forEach(function (v, k) { if (now - v.t > 4500) S.typing.delete(k); });
        const names = [];
        S.typing.forEach(function (v) { names.push(v.name); });
        const box = $('glTyping');
        box.textContent = '';
        if (!names.length) return;
        const label = names.length === 1 ? names[0] + ' is typing' : names.length === 2 ? names[0] + ' and ' + names[1] + ' are typing' : 'Several people are typing';
        box.appendChild(el('span', { class: 'gl-dots', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')));
        box.appendChild(el('span', { text: label }));
    }

    function sendTyping() {
        const now = Date.now();
        if (!S.presReady || now - S.lastTypingSent < 2500) return;
        S.lastTypingSent = now;
        try { S.presCh.send({ type: 'broadcast', event: 'typing', payload: { id: S.me.id, name: nameOf(S.profile) } }); } catch (e) { /* ignore */ }
    }

    function joinPresence() {
        const ch = sb.channel('specsoft-global-presence', { config: { presence: { key: S.me.id }, broadcast: { self: false } } });
        S.presCh = ch;
        ch.on('presence', { event: 'sync' }, function () {
            const st = ch.presenceState ? ch.presenceState() : {};
            S.online = new Map();
            Object.keys(st).forEach(function (key) {
                const meta = st[key] && st[key][0];
                if (meta) S.online.set(key, { id: key, username: meta.username, display_name: meta.name, avatar_url: meta.avatar });
            });
            paintOnline();
        }).on('broadcast', { event: 'typing' }, function (msg) {
            const p = msg && msg.payload;
            if (!p || !p.id || p.id === S.me.id) return;
            S.typing.set(p.id, { name: String(p.name || 'Someone').slice(0, 32), t: Date.now() });
            paintTyping();
            setTimeout(paintTyping, 4600);
        }).subscribe(function (status) {
            if (status === 'SUBSCRIBED') {
                S.presReady = true;
                ch.track({ name: S.profile.display_name || S.profile.username, username: S.profile.username, avatar: safeHttps(S.profile.avatar_url) || '' });
            }
        });
    }

    /* ------------------------------------------------------------ composer */
    function paintSend() {
        const v = $('glInput').value;
        const ok = (v.trim().length > 0 || !!S.attach) && v.length <= MAX_LEN;
        $('glSend').disabled = S.sending || !ok;
        const c = $('glCount');
        c.textContent = v.length > MAX_LEN - 150 ? String(MAX_LEN - v.length) : '';
        c.classList.toggle('is-over', v.length > MAX_LEN);
    }
    function autosize() {
        const t = $('glInput');
        t.style.height = 'auto';
        t.style.height = Math.min(t.scrollHeight, 140) + 'px';
        paintSend();
        updateMention();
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

    function setAttach(file) {
        if (S.attach && S.attach.preview) URL.revokeObjectURL(S.attach.preview);
        S.attach = null;
        if (file) {
            if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) { toast('Only PNG, JPEG, WebP or GIF pictures.'); }
            else if (file.size > MAX_IMG) { toast('That picture is over 5 MB.'); }
            else S.attach = { file: file, preview: URL.createObjectURL(file) };
        }
        $('glAttach').hidden = !S.attach;
        if (S.attach) { $('glAttachImg').src = S.attach.preview; $('glAttachName').textContent = S.attach.file.name; }
        $('glFile').value = '';
        paintSend();
    }

    function afterPosted(row) {
        if (row && row.id && !S.byId.has(row.id)) {
            const m = Object.assign({}, row, { sender: S.profile });
            addMsg(m);
            renderFeed('bottom');
        }
    }

    async function post(body, kind, url, reply) {
        const res = await sb.rpc('global_send', { p_body: body, p_reply: reply ? reply.id : null, p_url: url || null, p_kind: kind || null });
        if (res.error) throw res.error;
        const row = res.data;
        if (row && row.reply_to) { try { await fetchParents([row]); } catch (e) { /* ignore */ } }
        afterPosted(row);
    }

    async function send() {
        const input = $('glInput');
        const body = input.value.trim();
        if ((!body && !S.attach) || S.sending) return;
        if (body.length > MAX_LEN) { toast(ERR.too_long); return; }
        S.sending = true; paintSend();
        let uploaded = null;
        try {
            let kind = null, url = null;
            if (S.attach) {
                const verdict = await scanImage(S.attach.file);
                if (verdict === 'sensitive') { toast('That picture looks sensitive, so it cannot be sent in Global chat.'); S.sending = false; paintSend(); return; }
                if (verdict === 'unavailable') { toast('The picture safety check is not available right now, so pictures are off for the moment.'); S.sending = false; paintSend(); return; }
                const f = S.attach.file;
                const ext = f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : f.type === 'image/gif' ? 'gif' : 'jpg';
                uploaded = S.me.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
                const up = await sb.storage.from('global-media').upload(uploaded, f, { cacheControl: '31536000', upsert: false, contentType: f.type });
                if (up.error) throw up.error;
                url = sb.storage.from('global-media').getPublicUrl(uploaded).data.publicUrl;
                kind = 'image';
            }
            await post(body, kind, url, S.replyTo);
            input.value = '';
            cancelReply(); setAttach(null); autosize(); closePops();
        } catch (err) {
            if (uploaded) { try { await sb.storage.from('global-media').remove([uploaded]); } catch (e) { /* best effort */ } }
            toast(friendly(err));
        }
        S.sending = false; paintSend();
        if (window.matchMedia && !window.matchMedia('(pointer: coarse)').matches) input.focus();
    }

    async function sendGif(url) {
        if (S.sending || !isGiphy(url)) return;
        S.sending = true; paintSend(); closePops();
        try { await post('', 'gif', url, S.replyTo); cancelReply(); }
        catch (err) { toast(friendly(err)); }
        S.sending = false; paintSend();
    }

    function startEdit(m) { S.editing = m.id; renderFeed('keep'); }
    async function saveEdit(m, value) {
        const body = String(value).trim();
        if (body === String(m.body || '')) { S.editing = null; renderFeed('keep'); return; }
        if (!body && !m.attachment_url) { toast(ERR.empty_message); return; }
        if (body.length > MAX_LEN) { toast(ERR.too_long); return; }
        try {
            const res = await sb.rpc('global_edit', { p_id: m.id, p_body: body });
            if (res.error) throw res.error;
            m.body = body; m.edited_at = (res.data && res.data.edited_at) || new Date().toISOString();
            S.editing = null; renderFeed('keep');
        } catch (err) { toast(friendly(err)); }
    }

    async function deleteMsg(m) {
        if (!window.confirm('Delete this message for everyone?')) return;
        try {
            const res = await sb.rpc('global_delete', { p_id: m.id });
            if (res.error) throw res.error;
            m.deleted_at = new Date().toISOString(); m.body = '[deleted]'; m.attachment_url = null; m.attachment_kind = null;
            S.reacts.delete(m.id);
            renderFeed('keep');
        } catch (err) { toast(friendly(err)); }
    }

    function jumpTo(id) {
        const node = feed().querySelector('[data-id="' + id + '"]');
        if (!node) { toast('That message is further back. Load older messages to see it.'); return; }
        node.scrollIntoView({ block: 'center' });
        node.classList.remove('is-flash'); void node.offsetWidth; node.classList.add('is-flash');
    }

    /* ------------------------------------------------------------ @mention autocomplete */
    function mentionToken() {
        const t = $('glInput');
        const pos = t.selectionStart == null ? t.value.length : t.selectionStart;
        const m = /(^|\s)@([A-Za-z0-9_.-]{0,32})$/.exec(t.value.slice(0, pos));
        return m ? { start: pos - m[2].length - 1, end: pos, q: m[2].toLowerCase() } : null;
    }

    function updateMention() {
        const tok = mentionToken();
        const box = $('glMention');
        if (!tok) { box.hidden = true; S.mention.open = false; return; }
        const seen = new Set(), list = [];
        const add = function (p) {
            if (!p || !p.username || seen.has(p.id)) return;
            if (tok.q && p.username.toLowerCase().indexOf(tok.q) !== 0 && String(p.display_name || '').toLowerCase().indexOf(tok.q) !== 0) return;
            seen.add(p.id); list.push(p);
        };
        S.online.forEach(add);
        S.profiles.forEach(add);
        const top = list.slice(0, 6);
        if (!top.length) { box.hidden = true; S.mention.open = false; return; }
        S.mention = { list: top, idx: 0, open: true };
        closePops('glMention');
        box.textContent = '';
        top.forEach(function (p, i) {
            box.appendChild(el('button', { type: 'button', role: 'option', class: i === 0 ? 'is-on' : '', onmousedown: function (e) { e.preventDefault(); chooseMention(i); } },
                avatar(p), el('span', null, nameOf(p), ' ', el('small', { text: '@' + p.username }))));
        });
        box.hidden = false;
    }

    function moveMention(d) {
        const n = S.mention.list.length;
        S.mention.idx = (S.mention.idx + d + n) % n;
        Array.prototype.forEach.call($('glMention').children, function (b, i) { b.classList.toggle('is-on', i === S.mention.idx); });
    }

    function chooseMention(i) {
        const p = S.mention.list[i], tok = mentionToken(), t = $('glInput');
        if (!p || !tok) return;
        const ins = '@' + p.username + ' ';
        t.value = t.value.slice(0, tok.start) + ins + t.value.slice(tok.end);
        t.selectionStart = t.selectionEnd = tok.start + ins.length;
        $('glMention').hidden = true; S.mention.open = false;
        t.focus(); autosize();
    }

    /* ------------------------------------------------------------ side panel (smaller screens) */
    function openSide(open) {
        $('glApp').classList.toggle('is-side', open);
        $('glSideBtn').setAttribute('aria-expanded', String(open));
    }

    /* ------------------------------------------------------------ start */
    function wire() {
        const input = $('glInput');
        buildEmojiPicker();
        input.addEventListener('input', function () { autosize(); if (input.value.trim()) sendTyping(); });
        input.addEventListener('click', updateMention);
        input.addEventListener('keydown', function (e) {
            if (S.mention.open) {
                if (e.key === 'ArrowDown') { e.preventDefault(); moveMention(1); return; }
                if (e.key === 'ArrowUp') { e.preventDefault(); moveMention(-1); return; }
                if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); chooseMention(S.mention.idx); return; }
                if (e.key === 'Escape') { $('glMention').hidden = true; S.mention.open = false; return; }
            }
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
                if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;     // phones: Enter = new line, use the button
                e.preventDefault(); send();
            } else if (e.key === 'Escape') { cancelReply(); closePops(); }
        });
        input.addEventListener('paste', function (e) {
            const items = (e.clipboardData && e.clipboardData.files) || [];
            if (items.length && /^image\//.test(items[0].type)) { e.preventDefault(); setAttach(items[0]); }
        });
        $('glSend').addEventListener('click', send);
        $('glReplyCancel').addEventListener('click', cancelReply);
        $('glJump').addEventListener('click', scrollToBottom);

        $('glPlus').addEventListener('click', function () { $('glFile').click(); });
        $('glFile').addEventListener('change', function () { const f = $('glFile').files && $('glFile').files[0]; if (f) setAttach(f); });
        $('glAttachX').addEventListener('click', function () { setAttach(null); });
        $('glEmojiBtn').addEventListener('click', function (e) { e.stopPropagation(); if ($('glEmoji').hidden || S.pickMode !== 'compose') openEmoji('compose'); else closePops(); });
        $('glGifBtn').addEventListener('click', function (e) { e.stopPropagation(); if ($('glGif').hidden) openGif(); else closePops(); });
        $('glGifQ').addEventListener('input', function () {
            clearTimeout(gifTimer);
            gifTimer = setTimeout(function () { gifLoad($('glGifQ').value.trim().slice(0, 50)); }, 350);
        });
        ['glEmoji', 'glGif', 'glQuick'].forEach(function (id) { $(id).addEventListener('click', function (e) { e.stopPropagation(); }); });
        document.addEventListener('click', function () { closePops(); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePops(); });

        let searchTimer = null;
        $('glSearch').addEventListener('input', function () {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(function () {
                S.query = $('glSearch').value.trim().toLowerCase().slice(0, 60);
                renderFeed(S.query ? 'top' : 'bottom');
            }, 160);
        });
        $('glSideBtn').addEventListener('click', function () { openSide(!$('glApp').classList.contains('is-side')); });
        $('glSideClose').addEventListener('click', function () { openSide(false); });
        $('glScrim').addEventListener('click', function () { openSide(false); });
        feed().addEventListener('scroll', function () {
            S.atBottom = atBottomNow();
            if (S.atBottom) S.newCount = 0;
            paintJump();
            if (!$('glQuick').hidden) closePops();
        }, { passive: true });
        setInterval(function () { if (S.typing.size) paintTyping(); }, 1500);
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
            if (isPermission(err)) gate('perm', rawMsg(err));
            else if (isSetupMissing(err)) gate('sql', rawMsg(err));
            else gate('error', rawMsg(err) || 'Unknown error');
            return;
        }

        $('glMeAv').textContent = '';
        $('glMeAv').appendChild(avatar(S.profile));
        $('glMeName').textContent = nameOf(S.profile);

        hideGate();
        joinFeed();
        joinPresence();
        paintOnline();
        sb.auth.onAuthStateChange(function (event) { if (event === 'SIGNED_OUT') location.reload(); });
        if (window.matchMedia && !window.matchMedia('(pointer: coarse)').matches) $('glInput').focus();
    }

    boot();
})();
