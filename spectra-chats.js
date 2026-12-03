/* SPECSOFT® Spectra Code: "Chats" sidebar view + "Thinking steps".
   Chats: lists your conversations from Spectra Chat (same browser, read from localStorage "sa.chats"), lets you read them,
          open them in Spectra Chat, or add one to the project as a .md file so the Spectres can use it. Read-only: never edits your chats.
   Thinking steps: a live step list while Spectra works, saved as a collapsible "Thinking steps" block on her message.
   Load BEFORE spectra-code.js. No dependencies. */
(function (root) {
'use strict';
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var $ = function (s) { return document.querySelector(s); };

function css() {
  if (document.getElementById('scChCss')) return;
  var s = document.createElement('style'); s.id = 'scChCss';
  s.textContent =
    '.sch-q{width:calc(100% - 8px);margin:6px 4px 8px;padding:9px 12px;border:1px solid var(--ide-ln2,#444);border-radius:10px;background:var(--ide-bg,#050505);color:inherit;font:13px var(--font-mono,monospace);outline:0}' +
    '.sch-i{display:flex;flex-direction:column;gap:2px;width:100%;text-align:left;padding:8px 10px;border:0;border-radius:9px;background:none;color:var(--ide-i2,#c9c9c9);font:13px var(--font-sans,system-ui,sans-serif);cursor:pointer}' +
    '.sch-i b{font-weight:500;color:var(--ide-ink,#fff);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sch-i small{font:11px var(--font-mono,monospace);color:var(--ide-i3,#8b8b8b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sch-i:hover{background:var(--ide-hi,#222)}' +
    '#scChV{position:fixed;inset:0;z-index:96;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72);backdrop-filter:blur(4px)}#scChV[hidden]{display:none}' +
    '.chv-box{width:min(760px,94vw);height:min(720px,90vh);display:flex;flex-direction:column;border:1px solid var(--sa-line2,#444);border-radius:14px;background:var(--sa-glass,#111);color:var(--sa-ink,#fff);overflow:hidden}' +
    '.chv-h{display:flex;align-items:center;gap:8px;padding:11px 14px;border-bottom:1px solid var(--sa-line,#222);font:12px var(--font-mono,monospace);flex-wrap:wrap}.chv-h b{font:600 14px var(--font-sans,system-ui,sans-serif);flex:1;min-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.chv-h button,.chv-h a{border:1px solid var(--sa-line2,#444);border-radius:8px;background:none;color:inherit;font:12px var(--font-mono,monospace);padding:5px 10px;cursor:pointer;text-decoration:none}.chv-h button:hover,.chv-h a:hover{background:var(--sa-acc-dim,#222)}' +
    '.chv-b{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}' +
    '.chv-m{max-width:88%;padding:9px 13px;border-radius:12px;border:1px solid var(--sa-line,#222);font:13px/1.6 var(--font-sans,system-ui,sans-serif);white-space:pre-wrap;overflow-wrap:anywhere}.chv-m.u{align-self:flex-end;background:var(--sa-acc-dim,#222)}.chv-m small{display:block;margin-bottom:3px;font:11px var(--font-mono,monospace);color:var(--sa-ink3,#8b8b8b)}' +
    '.chv-m pre{margin:8px 0 0;padding:9px 11px;border-radius:9px;background:rgba(0,0,0,.35);overflow:auto;font:12px/1.55 var(--font-mono,monospace);white-space:pre}' +
    /* thinking steps */
    '#scThink{margin:0 18px 8px;padding:9px 14px;border:1px solid var(--ln,rgba(255,255,255,.1));border-radius:12px;font:12px var(--font-mono,monospace);color:var(--i2,#c9c9c9)}#scThink[hidden]{display:none}' +
    '.th-t{display:flex;align-items:center;gap:8px;margin-bottom:6px;color:var(--ink,#fff);font-weight:600;letter-spacing:.04em;text-transform:uppercase;font-size:11px}' +
    '.th-l{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:5px}.th-l li{display:flex;align-items:flex-start;gap:9px;line-height:1.45;animation:thIn .25s ease both}' +
    '.th-l i{flex:0 0 auto;width:14px;height:14px;margin-top:1px;border-radius:50%;border:1.5px solid currentColor;opacity:.55;position:relative}' +
    '.th-l li.run i{border-color:transparent;border-top-color:currentColor;opacity:1;animation:thSp .8s linear infinite}' +
    '.th-l li.ok i{background:currentColor;opacity:.9}.th-l li.ok i::after{content:"";position:absolute;left:3.5px;top:1.5px;width:3px;height:6px;border:solid var(--bg,#000);border-width:0 1.6px 1.6px 0;transform:rotate(45deg)}.th-l li.ok{color:var(--i3,#8b8b8b)}' +
    '@keyframes thSp{to{transform:rotate(360deg)}}@keyframes thIn{from{opacity:0;transform:translateY(4px)}}' +
    '.msg-th{margin:8px 0 2px;border:1px solid var(--ln,rgba(255,255,255,.1));border-radius:11px;font:12px var(--font-mono,monospace);color:var(--i2,#c9c9c9);overflow:hidden}' +
    '.msg-th summary{cursor:pointer;padding:7px 12px;list-style:none;user-select:none}.msg-th summary::-webkit-details-marker{display:none}.msg-th summary::before{content:"▸ ";opacity:.6}.msg-th[open] summary::before{content:"▾ "}' +
    '.msg-th ol{margin:0;padding:2px 12px 10px 34px;display:flex;flex-direction:column;gap:4px;color:var(--i3,#8b8b8b);line-height:1.45}';
  document.head.appendChild(s);
}

/* ======================= CHATS (reads Spectra Chat) ======================= */
function load() {
  try { var a = JSON.parse(localStorage.getItem('sa.chats')); return Array.isArray(a) ? a.filter(function (c) { return c && Array.isArray(c.messages); }) : []; } catch (e) { return []; }
}
var qv = '';
function rel(t) {
  var d = Math.max(0, Date.now() - (+t || 0)), m = Math.round(d / 60000);
  if (m < 1) return 'just now'; if (m < 60) return m + 'm ago'; var h = Math.round(m / 60); if (h < 24) return h + 'h ago';
  var dd = Math.round(h / 24); return dd < 30 ? dd + 'd ago' : new Date(+t).toLocaleDateString();
}
function list() {
  var all = load().filter(function (c) { return !c.arch; });
  var q = qv.trim().toLowerCase();
  var rows = all.map(function (c, i) { return { c: c, i: i }; }).filter(function (o) { return !q || String(o.c.title || '').toLowerCase().indexOf(q) >= 0 || o.c.messages.some(function (m) { return String(m.content || '').toLowerCase().indexOf(q) >= 0; }); });
  rows.sort(function (a, b) { return (b.c.pin ? 1 : 0) - (a.c.pin ? 1 : 0) || (b.c.t || 0) - (a.c.t || 0); });
  if (!all.length) return '<p class="sc-note">No Spectra Chat conversations in this browser yet. Chat with Spectra on the Spectra AI page and they show up here.</p>';
  if (!rows.length) return '<p class="sc-note">No chats match.</p>';
  return rows.slice(0, 80).map(function (o) {
    var last = o.c.messages.filter(function (m) { return m && m.content; }).slice(-1)[0];
    return '<button class="sch-i" data-sch="' + o.i + '"><b>' + (o.c.pin ? '📌 ' : '') + esc(o.c.title || 'Untitled chat') + '</b><small>' + o.c.messages.length + ' msgs · ' + rel(o.c.t) + (last ? ' · ' + esc(String(last.content).replace(/\s+/g, ' ').slice(0, 40)) : '') + '</small></button>';
  }).join('');
}
function html() { css(); return '<input class="sch-q" id="schQ" placeholder="Search your chats" value="' + esc(qv) + '" autocomplete="off" spellcheck="false"><div id="schL">' + list() + '</div><a class="sc-btn" href="spectra-ai.html" style="display:block;margin:10px 8px;text-align:center;text-decoration:none">Open Spectra Chat</a>'; }
function bind() {
  var q = $('#schQ'); if (!q) return;
  q.oninput = function () { qv = q.value; var l = $('#schL'); if (l) l.innerHTML = list(); };
}
function plain(c) {
  return '# ' + (c.title || 'Spectra chat') + '\n\n' + c.messages.filter(function (m) { return m && m.content; }).map(function (m) { return '**' + (m.role === 'user' ? 'You' : 'Spectra') + ':** ' + String(m.content).trim(); }).join('\n\n') + '\n';
}
function msgHtml(txt) { // escape first, then turn ``` fences into code blocks
  return esc(txt).replace(/```[\w-]*\n?([\s\S]*?)```/g, function (_, c) { return '<pre>' + c.replace(/\n$/, '') + '</pre>'; });
}
var viewEl = null;
function openChat(idx, hooks) {
  css(); var c = load().filter(function (x) { return !x.arch; });
  var rows = c.map(function (x, i) { return { c: x, i: i }; });
  var ch = c[idx]; if (!ch) return;
  if (!viewEl) { viewEl = document.createElement('div'); viewEl.id = 'scChV'; viewEl.hidden = true; document.body.appendChild(viewEl); }
  viewEl.innerHTML = '<div class="chv-box"><div class="chv-h"><b>' + esc(ch.title || 'Untitled chat') + '</b><span>' + ch.messages.length + ' messages · ' + rel(ch.t) + '</span><button type="button" data-add title="Adds this conversation to your project as a .md file (review it in Source Control)">Add to project</button><a href="spectra-ai.html">Open in Spectra Chat</a><button type="button" data-x>Close</button></div><div class="chv-b">' +
    (ch.messages.filter(function (m) { return m && m.content; }).map(function (m) { return '<div class="chv-m ' + (m.role === 'user' ? 'u' : 'a') + '"><small>' + (m.role === 'user' ? 'You' : 'Spectra') + '</small>' + msgHtml(m.content) + '</div>'; }).join('') || '<p class="sc-note">This chat is empty.</p>') + '</div></div>';
  viewEl.hidden = false;
  var b = viewEl.querySelector('.chv-b'); b.scrollTop = 0;
  viewEl.onclick = function (e) {
    var t = e.target;
    if (t === viewEl || t.closest('[data-x]')) { viewEl.hidden = true; return; }
    if (t.closest('[data-add]') && hooks && hooks.add) { hooks.add(ch, plain(ch)); var btn = t.closest('[data-add]'); btn.textContent = 'Added!'; btn.disabled = true; }
  };
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && viewEl && !viewEl.hidden) { viewEl.hidden = true; e.stopPropagation(); } }, true);

/* ======================= THINKING STEPS ======================= */
var steps = [], seq = 0, panel = null;
function ensure() {
  css(); if (panel && document.body.contains(panel)) return panel;
  var st = $('#scStatus'); if (!st) return null;
  panel = document.createElement('div'); panel.id = 'scThink'; panel.hidden = true;
  st.parentNode.insertBefore(panel, st.nextSibling); return panel;
}
function draw() {
  var p = ensure(); if (!p) return;
  if (!steps.length) { p.hidden = true; return; }
  p.hidden = false;
  p.innerHTML = '<div class="th-t">Thinking steps</div><ol class="th-l">' + steps.map(function (s) { return '<li class="' + (s.ok ? 'ok' : 'run') + '"><i></i><span>' + esc(s.t) + '</span></li>'; }).join('') + '</ol>';
}
var Think = {
  start: function () { steps = []; seq = 0; draw(); },
  /* add a step. By default the previous plain step is marked done first; pass keep=true for parallel work (several Spectres at once). Returns an id. */
  add: function (text, keep) {
    var t = String(text || '').trim().slice(0, 120); if (!t) return 0; t = t.charAt(0).toUpperCase() + t.slice(1);
    if (!keep) steps.forEach(function (s) { if (!s.par) s.ok = true; });
    var id = ++seq; steps.push({ id: id, t: t, ok: false, par: !!keep }); draw(); return id;
  },
  /* add several already-finished steps (the model's own reasoning steps) */
  addDone: function (arr) {
    (Array.isArray(arr) ? arr : []).slice(0, 8).forEach(function (x) { var t = String(x || '').trim().slice(0, 120); if (t) { steps.push({ id: ++seq, t: t, ok: true }); } }); draw();
  },
  done: function (id) { steps.forEach(function (s) { if (s.id === id) s.ok = true; }); draw(); },
  /* finish: hide the live panel and hand back the step texts so they can be saved on the message */
  end: function () { var out = steps.map(function (s) { return s.t; }); steps = []; if (panel) panel.hidden = true; return out; },
  html: function (arr) {
    if (!Array.isArray(arr) || !arr.length) return '';
    return '<details class="msg-th"><summary>Thinking steps (' + arr.length + ')</summary><ol>' + arr.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol></details>';
  }
};

root.SCChats = { html: html, bind: bind, open: openChat };
root.SCThink = Think;
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', css); else css(); }
})(typeof window !== 'undefined' ? window : globalThis);
