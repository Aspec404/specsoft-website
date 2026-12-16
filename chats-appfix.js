

/* ==========================================================================
   Messenger-style composer buttons (phones and the app). The CSS above does the layout.
   ========================================================================== */
(function () {
    'use strict';
    var ICON = {
        files:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><polyline points="14 3 14 8 19 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/></svg>',
        photos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
        more:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
        like:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>'
    };

    function $(id) { return document.getElementById(id); }

    function make(id, cls, label, svg) {
        var b = document.createElement('button');
        b.type = 'button';
        b.id = id;
        b.className = 'ch-iconbtn ' + cls;
        b.setAttribute('aria-label', label);
        b.title = label;
        b.innerHTML = svg;
        return b;
    }

    function initComposer() {
        var row = document.querySelector('.ch-compose-row');
        var inp = $('chInput'), send = $('chSend'), attach = $('chAttachBtn'), file = $('chFileInput');
        if (!row || !inp || !send || $('chaFiles')) return;

        var files = make('chaFiles', 'cha-tool', 'Add files', ICON.files);
        var photos = make('chaPhotos', 'cha-tool', 'Add photos or videos', ICON.photos);
        var more = make('chaMore', 'cha-more', 'Show tools', ICON.more);
        var like = make('chaLike', 'cha-like', 'Send a thumbs up', ICON.like);
        row.appendChild(more);
        row.appendChild(files);
        row.appendChild(photos);
        row.appendChild(like);

        /* same trick the old "+" menu used: set what the picker may choose, open it, then clear it again */
        function pick(kind) {
            if (!attach || !file || attach.disabled) return;
            if (kind === 'photos') file.accept = 'image/*,video/*'; else file.removeAttribute('accept');
            attach.click();
            file.removeAttribute('accept');
        }
        files.addEventListener('click', function () { pick('files'); });
        photos.addEventListener('click', function () { pick('photos'); });

        /* thumbs-up: type the emoji, let chats.js notice, then press its own Send button */
        like.addEventListener('click', function () {
            if (!send.disabled) return;
            inp.textContent = '\uD83D\uDC4D';
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            window.setTimeout(function () { if (!send.disabled) send.click(); }, 40);
        });

        /* the ">" brings the tools back while you keep typing (pointerdown is cancelled so the keyboard stays up) */
        more.addEventListener('pointerdown', function (e) { e.preventDefault(); });
        more.addEventListener('click', function () { row.classList.add('cha-open'); });
        inp.addEventListener('click', function () { row.classList.remove('cha-open'); });

        function sync() {
            var busy = document.activeElement === inp || !send.disabled;
            row.classList.toggle('cha-collapsed', busy);
            if (!busy) row.classList.remove('cha-open');
        }
        inp.addEventListener('focus', sync);
        inp.addEventListener('blur', function () { window.setTimeout(sync, 0); });
        inp.addEventListener('input', sync);
        if (window.MutationObserver) {
            new MutationObserver(sync).observe(send, { attributes: true, attributeFilter: ['disabled'] });
            if (attach) {
                new MutationObserver(function () { files.disabled = photos.disabled = !!attach.disabled; })
                    .observe(attach, { attributes: true, attributeFilter: ['disabled'] });
            }
        }
        sync();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initComposer); else initComposer();
})();
