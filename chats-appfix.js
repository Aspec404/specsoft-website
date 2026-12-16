


/* ==========================================================================
   Composer fixes: paperclip icon + the emoji backdrop that covered the emoji sheet
   ========================================================================== */
(function () {
    'use strict';

    /* 1. "files" button gets a paperclip (the same clip your attach button used before) */
    var CLIP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.4 11.1-8.5 8.5a5.7 5.7 0 0 1-8.1-8.1l9.2-9.2a3.8 3.8 0 0 1 5.4 5.4l-9.2 9.2a1.9 1.9 0 0 1-2.7-2.7l8.5-8.5"/></svg>';
    function clip() {
        var b = document.getElementById('chFilesBtn');
        if (b) b.innerHTML = CLIP;
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', clip); else clip();

    /* 2. The dark backdrop is added to the page root, but the emoji sheet lives inside the chat screen. That screen is its own layer
          (will-change in chats-app.css), so the backdrop ended up IN FRONT of the sheet: everything dimmed and nothing could be tapped.
          Fix: the moment the backdrop appears, move it into the same place as the sheet, right behind it. */
    function fixScrim(node) {
        if (!node || node.nodeType !== 1 || !node.classList.contains('ch-emoji-scrim')) return;
        var box = document.getElementById('chEmoji');
        if (!box || !box.parentNode || node.parentNode === box.parentNode) return;
        box.parentNode.insertBefore(node, box);
        node.style.zIndex = '39';
    }
    function watch() {
        var app = document.getElementById('chApp') || document.querySelector('.ch-app');
        if (!app || !window.MutationObserver) return;
        new MutationObserver(function (list) {
            list.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, fixScrim); });
        }).observe(app, { childList: true });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();

/* ==========================================================================
   Composer icons hop in one after another every time a chat opens (the CSS does the animating, this only sets the class)
   ========================================================================== */
(function () {
    'use strict';
    var timer = 0;
    function init() {
        var app = document.getElementById('chApp') || document.querySelector('.ch-app');
        var row = document.querySelector('.ch-compose-row');
        if (!app || !row || !window.MutationObserver) return;
        var last = app.dataset.view || 'list';
        new MutationObserver(function () {
            var v = app.dataset.view || 'list';
            if (v === last) return;
            last = v;
            if (v !== 'chat') return;
            row.classList.remove('cha-intro');
            void row.offsetWidth;                       /* restart the animation if it is still running */
            row.classList.add('cha-intro');
            window.clearTimeout(timer);
            timer = window.setTimeout(function () { row.classList.remove('cha-intro'); }, 900);
        }).observe(app, { attributes: true, attributeFilter: ['data-view'] });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
