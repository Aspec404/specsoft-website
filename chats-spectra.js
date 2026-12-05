/* ======================================================================
   SPECSOFT Chats: @spectra mention  (chats-spectra.js)
   GOES NEXT TO: chats.js (load it right AFTER chats.js in chats.html)
   Needs: chats-spectra.css, the patched chats.js (it exposes window.chSpectraHook),
          and the patched spectra-chat edge function (mode "chatmention").

   How it works
   - Type @ in any chat: Spectra shows up at the top of the mention list.
   - Once "@spectra " is in the message box, a small menu appears:
     Ask Spectra / Summarize our conversation / Catch me up / Pull out to-dos / Explain the last message / Suggest a reply.
   - "@spectra what's up with this chat?" + Enter also works (it counts as Ask Spectra).
   - DMs and groups (and communities once SPCH.spectraTarget() exists): the person's message is sent normally and
     Spectra answers IN the chat as herself, as a reply under it (needs supabase-spectra-bot.sql + the spectra-chat function).
   - Anywhere she can't post yet, or if posting fails: her answer shows in a private panel with "Share in chat".
   - Spectra only reads this chat's recent messages WHEN someone tags her.
   ====================================================================== */
(function () {
    'use strict';
    const H = window.chSpectraHook;
    if (!H) return;
    const S = H.S;

    const TOKEN = /(^|\s)@spectra(?:_ai)?(?![A-Za-z0-9_])/i;      // @spectra or @spectra_ai (her real username)
    const TOKEN_ALL = /(^|\s)@spectra(?:_ai)?(?![A-Za-z0-9_])/ig;

    const ICON = {
        ask: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
        summarize: '<path d="M4 6h16M4 12h16M4 18h10"/>',
        catchup: '<path d="M11 19l-8-7 8-7v14zM21 19l-8-7 8-7v14z"/>',
        todos: '<path d="M5 12l4 4L19 7"/>',
        explain: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
        reply: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3"/>',
        close: '<path d="M6 6l12 12M18 6L6 18"/>'
    };
    const SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.2 6.3L21 10l-6.8 1.7L12 18l-2.2-6.3L3 10l6.8-1.7z" fill="currentColor"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" fill="currentColor"/></svg>';

    // action id -> label, hint, how many recent messages Spectra gets, and the label used when shared
    const ACTIONS = [
        { id: 'ask', label: 'Ask Spectra', hint: 'Type your question after @spectra', count: 15, tag: 'Answer' },
        { id: 'summarize', label: 'Summarize our conversation', hint: 'The big picture of the recent chat', count: 120, tag: 'Summary' },
        { id: 'catchup', label: 'Catch me up', hint: 'Quick recap of the latest stuff', count: 30, tag: 'Catch-up' },
        { id: 'todos', label: 'Pull out plans and to-dos', hint: 'Who is doing what, and when', count: 60, tag: 'Plans and to-dos' },
        { id: 'explain', label: 'Explain the last message', hint: 'Slang, jokes, references, context', count: 10, tag: 'Explained' },
        { id: 'reply', label: 'Suggest a reply', hint: 'Three ready-to-send options', count: 15, tag: 'Reply ideas' }
    ];
    const BY_ID = {};
    ACTIONS.forEach(function (a) { BY_ID[a.id] = a; });

    function svg(name, size) {
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('viewBox', '0 0 24 24');
        s.setAttribute('width', String(size || 18));
        s.setAttribute('height', String(size || 18));
        s.setAttribute('fill', 'none');
        s.setAttribute('stroke', 'currentColor');
        s.setAttribute('stroke-width', '2');
        s.setAttribute('stroke-linecap', 'round');
        s.setAttribute('stroke-linejoin', 'round');
        s.setAttribute('aria-hidden', 'true');
        s.innerHTML = ICON[name] || '';
        return s;
    }
    function sparkNode(cls) {
        const d = document.createElement('span');
        d.className = cls || 'chsp-avatar';
        d.innerHTML = SPARK;
        return d;
    }
    function node(tag, cls, text) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }

    const ST = { bar: null, panel: null, token: 0, room: null, dismissed: false, last: null, pending: null, posting: false };
    const MENU_TEXT = { summarize: 'summarize our conversation', catchup: 'catch me up', todos: 'pull out the plans and to-dos', explain: 'explain the last message' };

    // can Spectra answer IN this chat as herself? DMs and groups: yes. Communities: only when chats-channels.js tells us the open channel.
    function postTarget() {
        const r = S.current;
        if (!r) return null;
        if (r.kind !== 'community') return { room_id: r.room_id };
        const t = H.target && H.target();
        return t && t.channel_id ? { room_id: r.room_id, channel_id: t.channel_id, thread_id: t.thread_id || null } : null;
    }
    function canPost() { return !!postTarget(); }

    /* ---------------------------------------------------------------- composer helpers */
    function composerText() { try { return H.composer().value || ''; } catch (e) { return ''; } }
    function setComposer(text) {
        const input = H.composer();
        input.value = text;
        H.autosize();
    }
    function hasToken(text) { return TOKEN.test(text || ''); }
    function stripToken(text) { return String(text || '').replace(TOKEN_ALL, '$1').replace(/\s+/g, ' ').trim(); }
    function composerHost() { return document.querySelector('.ch-composer'); }

    /* ---------------------------------------------------------------- actions menu (shows when "@spectra " is in the box) */
    function ensureBar() {
        if (ST.bar) return ST.bar;
        const host = composerHost();
        if (!host) return null;
        const bar = node('div', 'chsp-bar');
        bar.id = 'chSpectraBar';
        bar.hidden = true;
        bar.setAttribute('role', 'menu');
        bar.setAttribute('aria-label', 'Spectra options');
        bar.addEventListener('mousedown', function (e) { e.preventDefault(); });      // keep the caret in the message box
        const head = node('div', 'chsp-head');
        head.appendChild(sparkNode('chsp-avatar chsp-avatar--sm'));
        head.appendChild(node('span', 'chsp-head-title', 'SPECTRA'));
        head.appendChild(node('span', 'chsp-head-sub', 'what do you need, bro?'));
        bar.appendChild(head);
        ACTIONS.forEach(function (a) {
            const b = node('button', 'chsp-opt');
            b.type = 'button';
            b.setAttribute('role', 'menuitem');
            b.appendChild(svg(a.id, 18));
            const t = node('span', 'chsp-opt-text');
            t.appendChild(node('strong', null, a.label));
            t.appendChild(node('small', null, a.hint));
            b.appendChild(t);
            b.addEventListener('click', function () { choose(a.id); });
            bar.appendChild(b);
        });
        const note = node('div', 'chsp-note', '');
        note.id = 'chSpectraNote';
        bar.appendChild(note);
        host.appendChild(bar);
        ST.bar = bar;
        return bar;
    }
    function showBar() {
        const b = ensureBar();
        if (!b) return;
        const n = document.getElementById('chSpectraNote');
        if (n) n.textContent = canPost()
            ? 'Spectra reads this chat\u2019s recent messages when you tag her, and she answers right here in the chat.'
            : 'Spectra only reads this chat\u2019s recent messages when you ask. Her answer stays private until you share it.';
        if (b.hidden) b.hidden = false;
    }
    function hideBar() { if (ST.bar && !ST.bar.hidden) ST.bar.hidden = true; }

    function refresh() {
        const t = composerText();
        if (!S.current || !hasToken(t)) { ST.dismissed = false; hideBar(); return; }
        // only after the token is finished (a space follows it), so it never fights the @mention list
        if (!/(^|\s)@spectra(?:_ai)?\s/i.test(t)) { hideBar(); return; }
        if (ST.dismissed) return;
        showBar();
    }

    function choose(id) {
        const typed = stripToken(composerText());
        // she answers in the chat: send the person's message normally, then she replies under it (see afterSend)
        if (canPost() && id !== 'reply') {
            if (id === 'ask' && !typed) {
                setComposer('@spectra_ai ');
                H.composer().focus();
                H.toast('Type your question after @spectra, then press send.');
                return;
            }
            ST.pending = { id: id, at: Date.now() };
            if (id !== 'ask') setComposer('@spectra_ai ' + MENU_TEXT[id]);
            hideBar();
            ST.dismissed = false;
            H.send();
            return;
        }
        if (id === 'ask') {
            if (!typed) {
                setComposer('@spectra_ai ');
                H.composer().focus();
                H.toast('Type your question after @spectra, then press send.');
                return;
            }
            clearToken();
            run('ask', typed);
            return;
        }
        clearToken();
        run(id, typed);
    }
    function clearToken() {
        setComposer('');
        hideBar();
        ST.dismissed = false;
    }

    /* ---------------------------------------------------------------- answer panel */
    function ensurePanel() {
        if (ST.panel) return ST.panel;
        const host = composerHost();
        if (!host) return null;
        const p = node('div', 'chsp-panel');
        p.id = 'chSpectraPanel';
        p.hidden = true;
        p.setAttribute('role', 'dialog');
        p.setAttribute('aria-label', 'Spectra');
        host.appendChild(p);
        ST.panel = p;
        return p;
    }
    function closePanel() {
        ST.token++;                                   // forget any answer that is still on its way
        if (ST.panel) { ST.panel.hidden = true; ST.panel.textContent = ''; }
    }
    function panelHead(p, title, onClose) {
        const head = node('div', 'chsp-phead');
        head.appendChild(sparkNode('chsp-avatar chsp-avatar--sm'));
        const t = node('div', 'chsp-ptitle');
        t.appendChild(node('strong', null, 'Spectra'));
        t.appendChild(node('small', null, title));
        head.appendChild(t);
        const x = node('button', 'chsp-x');
        x.type = 'button';
        x.setAttribute('aria-label', 'Close');
        x.appendChild(svg('close', 16));
        x.addEventListener('click', onClose);
        head.appendChild(x);
        p.appendChild(head);
    }
    function showLoading(a) {
        const p = ensurePanel();
        if (!p) return;
        hideBar();
        p.textContent = '';
        panelHead(p, a.tag, closePanel);
        const body = node('div', 'chsp-loading');
        body.appendChild(node('span', null, 'reading the chat'));
        const dots = node('i', 'chsp-dots');
        dots.innerHTML = '<b></b><b></b><b></b>';
        body.appendChild(dots);
        p.appendChild(body);
        p.hidden = false;
    }
    function cleanAnswer(t) {
        return String(t || '').replace(/\r/g, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/`{1,3}/g, '').replace(/\n{3,}/g, '\n\n').trim();
    }
    function showAnswer(a, text, question) {
        const p = ensurePanel();
        if (!p) return;
        p.textContent = '';
        panelHead(p, a.tag, closePanel);
        const answer = cleanAnswer(text);
        ST.last = { action: a, text: answer, question: question };

        if (a.id === 'reply') {
            const lines = answer.split('\n').map(function (l) { return l.replace(/^\s*[\u2022\-\*\d.)]+\s*/, '').trim(); }).filter(Boolean);
            const intro = lines.length > 3 ? lines.shift() : '';
            if (intro) p.appendChild(node('div', 'chsp-body chsp-body--tight', intro));
            const list = node('div', 'chsp-replies');
            lines.slice(0, 4).forEach(function (l) {
                const b = node('button', 'chsp-reply', l);
                b.type = 'button';
                b.title = 'Put this in the message box';
                b.addEventListener('click', function () {
                    setComposer(l);
                    closePanel();
                    H.composer().focus();
                });
                list.appendChild(b);
            });
            p.appendChild(list);
            p.appendChild(node('div', 'chsp-foot-note', 'Tap one to drop it into your message box. Edit it however you like.'));
            p.hidden = false;
            return;
        }

        p.appendChild(node('div', 'chsp-body', answer));
        const foot = node('div', 'chsp-foot');
        const share = node('button', 'chsp-btn chsp-btn--main', 'Share in chat');
        share.type = 'button';
        share.addEventListener('click', async function () {
            share.disabled = true;
            const ok = await H.post(('\u2728 Spectra \u00b7 ' + a.tag + '\n' + answer).slice(0, 1900));
            if (ok !== false) closePanel(); else share.disabled = false;
        });
        const copy = node('button', 'chsp-btn', 'Copy');
        copy.type = 'button';
        copy.addEventListener('click', function () {
            try { navigator.clipboard.writeText(answer).then(function () { H.toast('Copied.'); }); } catch (e) { H.toast('Could not copy.'); }
        });
        const again = node('button', 'chsp-btn', 'Redo');
        again.type = 'button';
        again.addEventListener('click', function () { run(a.id, question || ''); });
        foot.appendChild(share);
        foot.appendChild(copy);
        foot.appendChild(again);
        p.appendChild(foot);
        p.appendChild(node('div', 'chsp-foot-note', 'Only you can see this until you share it.'));
        p.hidden = false;
    }
    function showError(a, msg) {
        const p = ensurePanel();
        if (!p) return;
        p.textContent = '';
        panelHead(p, a.tag, closePanel);
        p.appendChild(node('div', 'chsp-body', msg));
        const foot = node('div', 'chsp-foot');
        const again = node('button', 'chsp-btn chsp-btn--main', 'Try again');
        again.type = 'button';
        again.addEventListener('click', function () { run(a.id, (ST.last && ST.last.question) || ''); });
        foot.appendChild(again);
        p.appendChild(foot);
        p.hidden = false;
    }

    /* ---------------------------------------------------------------- gathering the chat */
    function isGif(body) { return /^https?:\/\/\S+\.(gif|mp4|webp)(\?\S*)?$/i.test(body) || /^https?:\/\/(media\d*\.)?(giphy|tenor)\.com\/\S+$/i.test(body); }

    function toLine(m) {
        if (!m || m.deleted_at || m.pending) return null;
        let body = String(m.body || '').trim();
        if (!body) return null;
        if (H.parseBug(body) || H.isStreakInvite(body) || body.slice(0, 2) === '[[') return null;     // cards, not conversation
        if (hasToken(body)) return null;                                                                 // the "@spectra ..." messages that call her are not part of the conversation
        if (isGif(body)) body = '[sent a GIF]';
        else if (m.attachment_name && /^Attachment:/i.test(body)) body = '[sent a file: ' + m.attachment_name + ']';
        const p = H.senderOf(m);
        return { n: (p && (p.display_name || p.username)) || 'member', t: body.slice(0, 400), mine: m.sender_id === (S.me && S.me.id) };
    }

    async function collect(count) {
        const room = S.current;
        let rows = null;
        try {
            const sb = H.sb();
            let q = sb.from('chat_messages')
                .select('id,sender_id,body,created_at,deleted_at,attachment_name,sender:profiles(id,username,display_name)')
                .eq('room_id', room.room_id);
            const rm = S.roomMap.get(room.room_id);
            if (rm && rm.cleared_at) q = q.gt('created_at', rm.cleared_at);            // "Delete chat" hid older history for this person
            q = H.scope(q, room.room_id);                                              // community: only the open channel
            const res = await q.order('created_at', { ascending: false }).limit(Math.min(count, 150));
            if (!res.error && Array.isArray(res.data)) rows = res.data.reverse();
        } catch (e) { /* fall back to what is on screen */ }
        if (!rows) rows = S.messages.slice(-count);
        return rows.map(toLine).filter(Boolean);
    }

    function roomLabel() {
        const r = S.current || {};
        if (r.kind === 'dm') return 'a direct message chat';
        return String(r.name || r.title || 'a group chat').slice(0, 60);
    }

    /* ---------------------------------------------------------------- calling Spectra */
    async function ask(payload) {
        const sb = H.sb();
        const sess = await sb.auth.getSession();
        const tok = sess && sess.data && sess.data.session && sess.data.session.access_token;
        if (!tok) return { error: 'login' };
        const cfg = window.SPECSOFT_CONFIG || {};
        let r;
        try {
            r = await fetch(cfg.SUPABASE_URL + '/functions/v1/spectra-chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, apikey: cfg.SUPABASE_ANON_KEY },
                body: JSON.stringify(payload)
            });
        } catch (e) { return { error: 'net' }; }
        if (r.status === 429) return { error: 'rate' };
        if (r.status === 401) return { error: 'login' };
        if (!r.ok) return { error: 'server' };
        try { const j = await r.json(); return { text: (j && j.text) || '', posted: !!(j && j.posted) }; } catch (e) { return { error: 'server' }; }
    }

    async function run(id, question, opts) {
        opts = opts || {};
        const a = BY_ID[id] || BY_ID.ask;
        if (!S.current) return;
        const my = ++ST.token;
        ST.room = S.current.room_id;
        ST.last = { action: a, text: '', question: question || '' };
        showLoading(a);
        const lines = await collect(a.count);
        if (my !== ST.token) return;
        const need = a.id === 'ask' ? 0 : a.id === 'explain' ? 1 : 2;
        if (lines.length < need) {
            showError(a, 'There is not much in this chat to work with yet. Chat a little more and call me again.');
            return;
        }
        const res = await ask({
            mode: 'chatmention',
            action: a.id,
            question: question || '',
            me: nameOfMe(),
            room: roomLabel(),
            messages: lines.map(function (l) { return { n: l.mine ? l.n + ' (the person asking)' : l.n, t: l.t }; }),
            post: opts.post && a.id !== 'reply' ? Object.assign({}, postTarget(), { reply_to: opts.replyTo || null }) : undefined
        });
        if (my !== ST.token || !S.current || S.current.room_id !== ST.room) return;      // they closed it or switched chats
        if (res.error === 'rate') { showError(a, 'Easy bro, I need a few seconds between asks. Try again in a bit.'); return; }
        if (res.error === 'login') { showError(a, 'You got logged out. Refresh the page and log in again.'); return; }
        if (res.error || !res.text) { showError(a, 'I got distracted for a sec and lost it. Try again?'); return; }
        if (res.posted) { closePanel(); return; }          // she answered in the chat, her message shows up in the feed
        showAnswer(a, res.text, question || '');
        if (opts.post) { const f = ST.panel && ST.panel.querySelector('.chsp-foot-note'); if (f) f.textContent = 'I could not post this in the chat, so it is only visible to you. Share it if you want.'; }
    }

    function nameOfMe() {
        const p = S.profile || {};
        return String(p.display_name || p.username || 'me').slice(0, 40);
    }

    /* ---------------------------------------------------------------- hooks used by chats.js */
    // the Enter key: "@spectra something" never goes to the chat as a normal message
    function intercept(raw) {
        if (ST.posting || S.editing || S.pendingFile) return false;
        if (!hasToken(raw)) return false;
        const q = stripToken(raw);
        if (canPost() && q) return false;              // goes out as a normal message, then Spectra answers in the chat (afterSend)
        if (!q) {                                      // just "@spectra": show the menu
            ST.dismissed = false;
            if (!/(^|\s)@spectra(?:_ai)?\s/i.test(raw)) setComposer(String(raw).replace(/\s+$/, '') + ' ');
            showBar();
            return true;
        }
        let id = 'ask';
        if (/^(please |pls )?(summari[sz]e|recap|tl;?dr)\b/i.test(q)) id = 'summarize';
        else if (/^(please |pls )?(catch me up|what did i miss|what'?s going on)\b/i.test(q)) id = 'catchup';
        clearToken();
        run(id, id === 'ask' ? q : '');
        return true;
    }

    // called by chats.js right after a message was really sent
    function afterSend(real, sentBody) {
        if (ST.posting || !real || !canPost()) return;
        const text = String(sentBody || '');
        if (!hasToken(text)) return;
        let id = 'ask', q = stripToken(text);
        const pend = ST.pending;
        ST.pending = null;
        if (pend && Date.now() - pend.at < 15000) { id = pend.id; if (id !== 'ask') q = ''; }
        else if (/^(please |pls )?(summari[sz]e|recap|tl;?dr)\b/i.test(q)) { id = 'summarize'; q = ''; }
        else if (/^(please |pls )?(catch me up|what did i miss|what'?s going on)\b/i.test(q)) { id = 'catchup'; q = ''; }
        run(id, q, { post: true, replyTo: real.id });
    }

    window.chSpectra = {
        refresh: refresh,
        afterSend: afterSend,
        intercept: intercept,
        mentionItem: function (q) {
            q = String(q || '').toLowerCase();
            if (q && 'spectra_ai'.indexOf(q) !== 0) return null;
            return { spectra: true, user_id: 'spectra', role: '', profile: { username: 'spectra_ai', display_name: 'Spectra AI' }, rank: -1 };
        },
        avatar: function () { return sparkNode('chsp-avatar'); },
        setPosting: function (v) { ST.posting = !!v; }
    };

    /* ---------------------------------------------------------------- wiring */
    function wire() {
        const input = H.composer();
        if (!input) return;
        input.addEventListener('input', refresh);
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && ST.bar && !ST.bar.hidden) { ST.dismissed = true; hideBar(); e.stopPropagation(); }
        }, true);
        // catches a chat switch, a cleared message box and other changes that fire no input event
        setInterval(function () {
            refresh();
            if (ST.panel && !ST.panel.hidden && S.current && ST.room && S.current.room_id !== ST.room) closePanel();
        }, 600);
    }
    wire();
})();
