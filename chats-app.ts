/* ==========================================================================
   SPECSOFT® chats-app.ts   (TypeScript SOURCE, the browser runs the compiled chats-app.js)
   Build:  npx esbuild chats-app.ts --outfile=chats-app.js --target=es2018 --format=iife
   Check:  npx tsc --noEmit            (uses tsconfig.json)

   1. The Messenger-style message box (phones / the SPECSOFT app):
        idle ........ [+] [files] [image] [mic]  ( message box [emoji] )  [thumbs up]
        typing ...... [>]  ( message box [emoji] )  [send]
      [+] opens GIF, Polls, Code Block, Bug Report. The new buttons just press the buttons that already
      exist (attach, GIF, code, bug, send), so chats.js is untouched.
   2. Swipe navigation (touch only, screens 1100px wide and smaller):
        chat list ......... swipe RIGHT -> side menu follows your finger
        chat list ......... swipe LEFT  -> the open chat slides in (only if a chat is open)
        in a chat ......... swipe RIGHT -> back to the chat list
        side menu open .... swipe LEFT  -> it follows your finger and closes

   Swipe-to-reply (chats-mobile.js) and going back NEVER compete, the message decides:
     SOMEONE ELSE'S message:  swipe RIGHT = reply.  (a right swipe starting on it is NOT "back")
     YOUR message:            swipe LEFT  = reply.  (so a right swipe on it is free = back)
     blank space / top bar / left edge:  swipe RIGHT = back

   Smooth sliding: while a screen is moving (a finger drag, or the 0.3s after the screen changed)
   <div class="ch-app"> gets .is-paging / .is-sliding and chats-app.css pauses every animation inside
   the two screens, so the phone only has to move two pictures instead of repainting them every frame.
   ========================================================================== */

(function (): void {
    'use strict';

    type PagerMode = 'list' | 'back' | 'to-chat' | 'drawer-open' | 'drawer-close';
    interface Sample { x: number; t: number; }
    interface Gesture {
        mode: PagerMode;
        id: number;
        x0: number;
        y0: number;
        dx: number;
        p: number;            // 0..1 how far the move has gone
        locked: boolean;      // true once we know it is a sideways swipe
        w: number;            // screen width
        sw: number;           // side menu width
        samples: Sample[];
    }

    const $ = <T extends HTMLElement = HTMLElement>(id: string): T | null => document.getElementById(id) as T | null;
    const root = document.documentElement;
    const mqPhone: MediaQueryList | null = window.matchMedia ? window.matchMedia('(max-width: 700px)') : null;
    const mqPager: MediaQueryList | null = window.matchMedia ? window.matchMedia('(max-width: 1100px)') : null;

    /* ---- app mode: phones + the SPECSOFT app get the new composer ---- */
    function syncMode(): void {
        const on = root.classList.contains('in-app') || !!(mqPhone && mqPhone.matches);
        root.classList.toggle('ch-appmode', on);
        if (!on) closePlus();
    }

    /* ======================================================================
       1. THE "+" MENU
       ====================================================================== */
    let plusBtn: HTMLButtonElement | null = null;
    let plusMenu: HTMLElement | null = null;

    function closePlus(): void {
        if (!plusMenu || plusMenu.hidden) return;
        plusMenu.hidden = true;
        if (plusBtn) plusBtn.setAttribute('aria-expanded', 'false');
    }

    let toastTimer: number | undefined;
    function toast(msg: string): void {
        const t = $('chToast');
        if (!t) return;
        const host: Element = document.querySelector('dialog[open]') || document.body;
        if (t.parentNode !== host) host.appendChild(t);
        t.textContent = msg;
        void t.offsetWidth;
        t.classList.add('show');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => { t.classList.remove('show'); }, 2600);
    }

    function openPlus(): void {
        if (!plusMenu || !plusBtn) return;
        // tidy the other pop-ups first
        const dev = $('chDevMenu');
        if (dev && !dev.hidden) {
            dev.hidden = true;
            $('chDevBtn')?.setAttribute('aria-expanded', 'false');
        }
        const em = $('chEmoji');
        if (em && !em.hidden && em.parentNode === plusMenu.parentNode) {
            em.hidden = true;
            $('chEmojiBtn')?.setAttribute('aria-expanded', 'false');
        }
        const gif = $('chGif');
        if (gif && !gif.hidden) $('chGifBtn')?.click();                    // toggles the GIF panel closed
        plusMenu.hidden = false;
        plusBtn.setAttribute('aria-expanded', 'true');
    }

    function initPlus(): void {
        plusBtn = $<HTMLButtonElement>('chPlusBtn');
        plusMenu = $('chPlusMenu');
        if (!plusBtn || !plusMenu) return;
        const btn = plusBtn, menu = plusMenu;
        const attach = $<HTMLButtonElement>('chAttachBtn');

        btn.addEventListener('click', () => {
            if (btn.disabled) return;
            if (menu.hidden) openPlus(); else closePlus();
        });

        menu.addEventListener('click', (e: MouseEvent) => {
            const target = e.target as Element | null;
            const item = target && target.closest ? target.closest<HTMLElement>('[data-act]') : null;
            if (!item) return;
            const act = item.getAttribute('data-act');
            const file = $<HTMLInputElement>('chFileInput');
            closePlus();

            if (act === 'images' || act === 'files') {
                if (file) { if (act === 'images') file.accept = 'image/*,video/*'; else file.removeAttribute('accept'); }
                attach?.click();                                           // opens the file picker (chats.js handles what comes back)
                file?.removeAttribute('accept');                           // the picker has read it; the PC attach button stays unrestricted
            } else if (act === 'gif') {
                window.setTimeout(() => { $('chGifBtn')?.click(); }, 0);
            } else if (act === 'code') {
                window.setTimeout(() => { $('chDevCode')?.click(); }, 0);
            } else if (act === 'bug') {
                window.setTimeout(() => { $('chDevBug')?.click(); }, 0);
            } else if (act === 'poll') {
                toast('Polls are coming soon');
            }
        });

        // tap anywhere else, or press Escape, to close it
        document.addEventListener('click', (e: MouseEvent) => {
            if (menu.hidden) return;
            const t = e.target as Node | null;
            if (t && (menu.contains(t) || btn.contains(t))) return;
            closePlus();
        });
        document.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Escape') closePlus(); });

        // the "+" locks and unlocks together with the old attach button (chats.js disables it in read-only chats)
        const syncLock = (): void => {
            btn.disabled = !!(attach && attach.disabled);
            if (btn.disabled) closePlus();
        };
        if (attach && window.MutationObserver) {
            new MutationObserver(syncLock).observe(attach, { attributes: true, attributeFilter: ['disabled'] });
        }
        syncLock();

        // leaving the chat (or switching screens) closes it
        const app = $('chApp');
        if (app && window.MutationObserver) {
            new MutationObserver(closePlus).observe(app, { attributes: true, attributeFilter: ['data-view'] });
        }
    }

    /* ======================================================================
       1b. MESSENGER-STYLE BOX: files / image / thumbs up / the ">" that folds the tools
       ====================================================================== */
    function initComposer(): void {
        const row = document.querySelector<HTMLElement>('.ch-compose-row');
        const input = $('chInput');
        if (!row || !input) return;
        const attach = $<HTMLButtonElement>('chAttachBtn');
        const file = $<HTMLInputElement>('chFileInput');
        const send = $<HTMLButtonElement>('chSend');
        const tools = ['chFilesBtn', 'chImgBtn', 'chLikeBtn'].map((id) => $<HTMLButtonElement>(id));

        // pick files / pictures through the old attach button (chats.js handles what comes back)
        const pick = (accept: string | null): void => {
            if (file) { if (accept) file.accept = accept; else file.removeAttribute('accept'); }
            attach?.click();
            file?.removeAttribute('accept');                                   // the picker has read it; the PC attach button stays unrestricted
        };
        $('chFilesBtn')?.addEventListener('click', () => pick(null));
        $('chImgBtn')?.addEventListener('click', () => pick('image/*,video/*'));

        // thumbs up = send a 👍 straight away (only shown when there is nothing else to send)
        $('chLikeBtn')?.addEventListener('click', () => {
            const box = input as HTMLElement & { value: string };
            if (!send || box.value) return;
            box.value = '\u{1F44D}';
            send.disabled = false;
            send.click();
            window.setTimeout(() => {                                          // if the send failed the 👍 comes back into the box: clear it
                if (box.value === '\u{1F44D}') { box.value = ''; send.disabled = true; row.classList.remove('is-typing'); }
            }, 2500);
        });

        // focused or typing = tools fold into ">" ; tap ">" to bring them back (keep the keyboard open while doing it)
        const chev = $('chChevBtn');
        chev?.addEventListener('pointerdown', (e: PointerEvent) => { e.preventDefault(); });
        chev?.addEventListener('click', () => { row.classList.add('cha-expand'); });
        input.addEventListener('focus', () => { row.classList.add('cha-focus'); });
        input.addEventListener('blur', () => { row.classList.remove('cha-focus', 'cha-expand'); });
        input.addEventListener('pointerdown', () => { row.classList.remove('cha-expand'); });   // tapping the box folds them again

        // the new buttons lock together with the old attach button (read-only chats)
        const syncLock = (): void => { for (const b of tools) if (b) b.disabled = !!(attach && attach.disabled); };
        if (attach && window.MutationObserver) {
            new MutationObserver(syncLock).observe(attach, { attributes: true, attributeFilter: ['disabled'] });
        }
        syncLock();
    }

    /* ======================================================================
       2. SWIPE NAVIGATION
       ====================================================================== */
    function initPager(): void {
        const appEl = $('chApp'), listEl = $('chList'), mainEl = $('chMain'), sideEl = $('chSide'), scrimEl = $('chScrim');
        if (!appEl || !listEl || !mainEl || !sideEl || !scrimEl) return;
        // plain (never null) names for everything below, so the functions further down type-check cleanly
        const app: HTMLElement = appEl, list: HTMLElement = listEl, main: HTMLElement = mainEl, side: HTMLElement = sideEl, scrim: HTMLElement = scrimEl;

        const PARALLAX = 28;      // % the chat list moves while the chat covers it (matches chats-app.css)
        const EDGE = 22;          // px: the very left strip always counts as "back"
        // never steal a swipe from these (typing, code scrolling, video seek bars, the notes strip, pickers...)
        const SKIP = 'input, textarea, select, video, audio, pre, [contenteditable="true"], .ch-notes-scroll, .ch-imgtray-row, .ch-emoji, .ch-gif, .ch-quick, .ch-members, .ch-viewer';
        // a touch that starts on one of these, inside SOMEONE ELSE'S message, is "reply" (not "back")
        const ON_MESSAGE = '.ch-msg-body, .ch-msg-av';

        let G: Gesture | null = null;
        let raf = 0;

        const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
        const view = (): string => app.dataset.view || 'list';
        const convoOpen = (): boolean => { const c = $('chConvo'); return !!c && !c.hidden; };
        // true when the finger landed on the body / avatar of someone else's message (a right swipe there = reply)
        const onOthersMessage = (t: Element): boolean => {
            const row = t.closest('.ch-msg');
            return !!row && !row.classList.contains('ch-msg--own') && !!t.closest(ON_MESSAGE);
        };

        function blocked(): boolean {
            if (!mqPager || !mqPager.matches) return true;                   // PC layout: no swiping
            if (document.querySelector('dialog[open]')) return true;         // a dialog or the image viewer is open
            const gate = $('chGate'); if (gate && !gate.hidden) return true; // loading / locked screen
            const mem = $('chMembers'); if (mem && !mem.hidden) return true;
            const emo = $('chEmoji'); if (emo && !emo.hidden) return true;
            if (plusMenu && !plusMenu.hidden) return true;
            return false;
        }

        function clearInline(): void {
            for (const el of [list, main]) { el.style.transform = ''; el.style.opacity = ''; el.style.visibility = ''; }
            side.style.transform = ''; side.style.visibility = ''; side.style.boxShadow = '';
            scrim.style.opacity = '';
        }

        // one paint per screen frame, no matter how many touch events came in (this is what keeps it smooth)
        function paint(): void {
            raf = 0;
            const g = G;
            if (!g || !g.locked) return;
            const w = g.w, dx = g.dx;
            let p: number, x: number;
            if (g.mode === 'back') {
                p = clamp(dx / w, 0, 1);
                main.style.transform = `translate3d(${p * w}px,0,0)`;
                list.style.visibility = 'visible';
                list.style.opacity = String(0.35 + 0.65 * p);
                list.style.transform = `translate3d(${-PARALLAX * (1 - p)}%,0,0)`;
            } else if (g.mode === 'to-chat') {
                p = clamp(-dx / w, 0, 1);
                main.style.visibility = 'visible';
                main.style.transform = `translate3d(${(1 - p) * w}px,0,0)`;
                list.style.transform = `translate3d(${-PARALLAX * p}%,0,0)`;
                list.style.opacity = String(1 - 0.65 * p);
            } else if (g.mode === 'drawer-open') {
                x = clamp(dx, 0, g.sw);
                p = x / g.sw;
                side.style.visibility = 'visible';
                side.style.boxShadow = '18px 0 50px rgba(0,0,0,0.5)';
                side.style.transform = `translate3d(${x - g.sw * 1.02}px,0,0)`;
                scrim.style.opacity = String(p);
            } else {                                                          // drawer-close
                x = clamp(dx, -g.sw, 0);
                p = -x / g.sw;
                side.style.transform = `translate3d(${x}px,0,0)`;
                scrim.style.opacity = String(1 - p);
            }
            g.p = p;
        }

        function speed(g: Gesture): number {                                  // px per ms in the direction of the action
            const s = g.samples, last = s[s.length - 1];
            let first = last;
            for (let i = s.length - 1; i >= 0; i--) { if (last.t - s[i].t <= 100) first = s[i]; else break; }
            const vx = (last.x - first.x) / ((last.t - first.t) || 1);
            return (g.mode === 'back' || g.mode === 'drawer-open') ? vx : -vx;
        }

        function swallowClick(): void {                                       // the finger lifting must not also "tap" what is underneath
            const stop = (ev: Event): void => { if (ev.isTrusted === false) return; ev.stopPropagation(); ev.preventDefault(); };
            window.addEventListener('click', stop, true);
            window.setTimeout(() => { window.removeEventListener('click', stop, true); }, 350);
        }

        document.addEventListener('pointerdown', (e: PointerEvent) => {
            if (G || e.pointerType === 'mouse' || !e.isPrimary || blocked()) return;
            const t = e.target as Element | null;
            if (!t || !t.closest || !app.contains(t)) return;

            let mode: PagerMode;
            if (app.classList.contains('is-drawer')) {
                if (!(t.closest('.ch-side') || t.closest('.ch-scrim'))) return;
                mode = 'drawer-close';
            } else if (view() === 'list') {
                if (!t.closest('.ch-list') || t.closest(SKIP)) return;
                mode = 'list';                                                // right = side menu, left = open chat (decided once the finger moves)
            } else {
                const atEdge = e.clientX < EDGE;
                const inHeader = !!t.closest('.ch-convo-head');
                if (!atEdge && !inHeader) {
                    if (!t.closest('.ch-main')) return;
                    if (t.closest(SKIP)) return;
                    // a right swipe on someone else's message is "reply"; everywhere else in the chat it is "back"
                    if (onOthersMessage(t)) return;
                }
                mode = 'back';
            }
            G = { mode, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, p: 0, locked: false, w: 1, sw: 1, samples: [{ x: e.clientX, t: Date.now() }] };
        }, { passive: true });

        document.addEventListener('pointermove', (e: PointerEvent) => {
            const g = G;
            if (!g || e.pointerId !== g.id) return;
            const dx = e.clientX - g.x0, dy = e.clientY - g.y0;

            if (!g.locked) {
                if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
                if (Math.abs(dy) > Math.abs(dx) * 0.8) { G = null; return; }  // it is a scroll
                let m: PagerMode = g.mode;
                if (m === 'list') {
                    if (dx > 0) m = 'drawer-open';
                    else if (convoOpen()) m = 'to-chat';
                    else { G = null; return; }
                } else if (m === 'back' && dx < 0) { G = null; return; }
                else if (m === 'drawer-close' && dx > 0) { G = null; return; }
                g.mode = m;
                g.locked = true;
                g.w = app.clientWidth || window.innerWidth;
                g.sw = side.offsetWidth || 300;
                app.classList.add('is-paging');
                try { app.setPointerCapture(e.pointerId); } catch { /* ignore */ }
                const ae = document.activeElement as HTMLElement | null;
                if (ae && ae !== document.body && ae.blur && (m === 'back' || m === 'to-chat')) ae.blur();
            }

            g.dx = dx;
            g.samples.push({ x: e.clientX, t: Date.now() });
            if (g.samples.length > 12) g.samples.shift();
            if (!raf) raf = requestAnimationFrame(paint);
        });

        function release(e: PointerEvent): void {
            const g = G;
            if (!g || e.pointerId !== g.id) return;
            // a quick flick can lift the finger before the next frame was painted: finish that paint now so the distance is up to date
            if (raf) { cancelAnimationFrame(raf); raf = 0; paint(); }
            G = null;
            if (!g.locked) return;
            try { app.releasePointerCapture(e.pointerId); } catch { /* ignore */ }

            const commit = e.type !== 'pointercancel' && (g.p > 0.38 || (g.p > 0.06 && speed(g) > 0.5));

            // clear the finger-following numbers; the normal CSS transitions finish the move from where the finger left it
            clearInline();
            app.classList.remove('is-paging');

            if (commit) {
                if (g.mode === 'back') { const b = $('chBack'); if (b) b.click(); else app.dataset.view = 'list'; }
                else if (g.mode === 'to-chat') { app.dataset.view = 'chat'; }
                else if (g.mode === 'drawer-open') { $('chMenuBtn')?.click(); }
                else if (g.mode === 'drawer-close') { const sc = $('chSideClose'); if (sc) sc.click(); else scrim.click(); }
            }
            swallowClick();
        }
        document.addEventListener('pointerup', release);
        document.addEventListener('pointercancel', release);

        // SMOOTH: for 0.35s after the screen (or the side menu) changed, chats-app.css pauses all animations inside the screens
        let slideTimer: number | undefined;
        let lastView = view();
        let lastDrawer = app.classList.contains('is-drawer');
        if (window.MutationObserver) {
            new MutationObserver(() => {
                const v = view(), d = app.classList.contains('is-drawer');
                if (v === lastView && d === lastDrawer) return;
                lastView = v; lastDrawer = d;
                app.classList.add('is-sliding');
                window.clearTimeout(slideTimer);
                slideTimer = window.setTimeout(() => { app.classList.remove('is-sliding'); }, 350);
            }).observe(app, { attributes: true, attributeFilter: ['data-view', 'class'] });
        }
    }

    /* ---------- start ---------- */
    function init(): void {
        syncMode();
        if (mqPhone && mqPhone.addEventListener) mqPhone.addEventListener('change', syncMode);
        else if (mqPhone && mqPhone.addListener) mqPhone.addListener(syncMode);
        initPlus();
        initComposer();
        initPager();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
