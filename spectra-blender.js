/* SPECSOFT® Spectra Code: /blender-generate (Lumen 4.5 only).
   Spectra returns a compact "parts" recipe. This file turns it into real geometry, draws a live 3D preview,
   and writes a Blender (bpy) script from the SAME geometry, so the preview matches what Blender builds.
   Load BEFORE spectra-code.js. No dependencies. */
(function (root) {
'use strict';
var TAU = Math.PI * 2;
var rad = function (d) { return d * Math.PI / 180; };
var clampI = function (n, lo, hi, d) { n = Math.round(+n); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
var num = function (n, d) { n = +n; return isFinite(n) ? n : d; };

/* ---------- command parsing: "/blender-generate a low poly sword @ComputerUse" ---------- */
function parse(text) {
  var cu = /@computer-?use\b/i.test(text);
  var rest = String(text).replace(/@computer-?use\b/ig, ' ').trim();
  var rx = /^\/blender-gen\w*/i; // also accepts the typo "/blender-geneate"
  if (!rx.test(rest)) return null;
  return { cu: cu, desc: rest.replace(rx, '').replace(/\s+/g, ' ').trim() };
}

/* ---------- primitives (centered on their own origin, Z is up, like Blender) ---------- */
function signedVolume(v, f) {
  var s = 0;
  f.forEach(function (face) {
    for (var i = 1; i < face.length - 1; i++) {
      var a = v[face[0]], b = v[face[i]], c = v[face[i + 1]];
      s += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
  });
  return s;
}
function outward(g) { // closed solids must have outward-facing faces
  if (signedVolume(g.v, g.f) < 0) g.f = g.f.map(function (x) { return x.slice().reverse(); });
  return g;
}
function mBox(p) {
  var s = p.size || [1, 1, 1], x = s[0] / 2, y = s[1] / 2, z = s[2] / 2;
  return outward({ v: [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]],
    f: [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]] });
}
function mSphere(p) {
  var r = num(p.r, 0.5), lon = clampI(p.seg, 6, 48, 20), rings = Math.max(3, Math.round(lon / 2)), v = [[0, 0, r]], f = [], i, j;
  for (i = 1; i < rings; i++) {
    var ph = Math.PI * i / rings;
    for (j = 0; j < lon; j++) { var th = TAU * j / lon; v.push([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph)]); }
  }
  v.push([0, 0, -r]);
  var last = v.length - 1;
  for (j = 0; j < lon; j++) f.push([0, 1 + j, 1 + (j + 1) % lon]);
  for (i = 0; i < rings - 2; i++) {
    var b = 1 + i * lon, b2 = b + lon;
    for (j = 0; j < lon; j++) { var k = (j + 1) % lon; f.push([b + j, b2 + j, b2 + k, b + k]); }
  }
  var lb = 1 + (rings - 2) * lon;
  for (j = 0; j < lon; j++) f.push([last, lb + (j + 1) % lon, lb + j]);
  return outward({ v: v, f: f });
}
function mCyl(p, cone) {
  var r1 = num(p.r, 0.5), r2 = cone ? num(p.r2, 0) : r1, h = num(p.h, 1), n = clampI(p.seg, 3, 64, 24), v = [], f = [], j;
  for (j = 0; j < n; j++) { var t = TAU * j / n; v.push([r1 * Math.cos(t), r1 * Math.sin(t), -h / 2]); }
  var apex = r2 <= 0.0005;
  if (apex) v.push([0, 0, h / 2]);
  else for (j = 0; j < n; j++) { var u = TAU * j / n; v.push([r2 * Math.cos(u), r2 * Math.sin(u), h / 2]); }
  for (j = 0; j < n; j++) { var k = (j + 1) % n; f.push(apex ? [j, k, n] : [j, k, n + k, n + j]); }
  var bot = []; for (j = n - 1; j >= 0; j--) bot.push(j); f.push(bot);
  if (!apex) { var top = []; for (j = 0; j < n; j++) top.push(n + j); f.push(top); }
  return outward({ v: v, f: f });
}
function mTorus(p) {
  var R = num(p.R, 0.5), r = num(p.r, 0.15), s1 = clampI(p.seg, 6, 64, 24), s2 = clampI(p.seg2, 4, 32, 10), v = [], f = [], i, k;
  for (i = 0; i < s1; i++) for (k = 0; k < s2; k++) {
    var th = TAU * i / s1, ph = TAU * k / s2, rr = R + r * Math.cos(ph);
    v.push([rr * Math.cos(th), rr * Math.sin(th), r * Math.sin(ph)]);
  }
  for (i = 0; i < s1; i++) for (k = 0; k < s2; k++) {
    var i1 = (i + 1) % s1, k1 = (k + 1) % s2;
    f.push([i * s2 + k, i1 * s2 + k, i1 * s2 + k1, i * s2 + k1]);
  }
  return outward({ v: v, f: f });
}
function mPlane(p) {
  var s = p.size || [1, 1], x = s[0] / 2, y = s[1] / 2;
  return { v: [[-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0]], f: [[0, 1, 2, 3]] };
}
function mMesh(p) {
  var v = (p.verts || []).map(function (a) { return [num(a[0], 0), num(a[1], 0), num(a[2], 0)]; });
  var f = (p.faces || []).filter(function (x) { return Array.isArray(x) && x.length >= 3 && x.every(function (i) { return Number.isInteger(i) && i >= 0 && i < v.length; }); });
  return { v: v, f: f };
}
function base(p) {
  switch (p.type) {
    case 'box': return mBox(p);
    case 'sphere': return mSphere(p);
    case 'cylinder': return mCyl(p, false);
    case 'cone': return mCyl(p, true);
    case 'torus': return mTorus(p);
    case 'plane': return mPlane(p);
    case 'mesh': return mMesh(p);
  }
  return { v: [], f: [] };
}
/* scale, then rotate (Blender XYZ euler: Rz*Ry*Rx), then move */
function place(pt, pos, rot, scl) {
  var x = pt[0] * scl[0], y = pt[1] * scl[1], z = pt[2] * scl[2];
  var a = rad(rot[0]), b = rad(rot[1]), c = rad(rot[2]), t;
  t = y * Math.cos(a) - z * Math.sin(a); z = y * Math.sin(a) + z * Math.cos(a); y = t;
  t = x * Math.cos(b) + z * Math.sin(b); z = -x * Math.sin(b) + z * Math.cos(b); x = t;
  t = x * Math.cos(c) - y * Math.sin(c); y = x * Math.sin(c) + y * Math.cos(c); x = t;
  return [x + pos[0], y + pos[1], z + pos[2]];
}
var r4 = function (n) { return Math.round(n * 10000) / 10000; };
function geometry(part) {
  var p = part || {}, g = base(p), pos = p.pos || [0, 0, 0], rot = p.rot || [0, 0, 0], scl = p.scale || [1, 1, 1];
  var flip = scl[0] * scl[1] * scl[2] < 0;
  return {
    name: String(p.name || 'Part').replace(/[^\w -]/g, '').slice(0, 30) || 'Part',
    color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#bbbbbb',
    smooth: !!p.smooth,
    v: g.v.map(function (q) { return place(q, pos, rot, scl).map(r4); }),
    f: flip ? g.f.map(function (x) { return x.slice().reverse(); }) : g.f
  };
}

/* ---------- Blender script ---------- */
var lin = function (c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
function rgba(hex) { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)].map(function (c) { return r4(lin(c)); }).concat([1]); }
var py = function (s) { return JSON.stringify(String(s)); };
function script(name, geos, prompt) {
  var L = [
    '# Generated by Spectra Code (Lumen 4.5) with /blender-generate',
    '# Request: ' + String(prompt || '').replace(/[\r\n]+/g, ' ').slice(0, 120),
    '# How to run: open Blender > Scripting tab > New > paste this file > Run Script (Alt+P).',
    '# Units are meters, Z is up. Everything is parented to one empty so you can move the whole model.',
    'import bpy', '',
    'def make_material(name, color):',
    '    mat = bpy.data.materials.new(name)',
    '    mat.use_nodes = True',
    '    bsdf = mat.node_tree.nodes.get("Principled BSDF")',
    '    if bsdf:',
    '        bsdf.inputs["Base Color"].default_value = color',
    '    mat.diffuse_color = color',
    '    return mat', '',
    'def add_part(name, verts, faces, color, smooth):',
    '    mesh = bpy.data.meshes.new(name)',
    '    mesh.from_pydata(verts, [], faces)',
    '    mesh.validate()',
    '    mesh.update()',
    '    obj = bpy.data.objects.new(name, mesh)',
    '    bpy.context.collection.objects.link(obj)',
    '    obj.data.materials.append(make_material(name + "_mat", color))',
    '    for poly in mesh.polygons:',
    '        poly.use_smooth = smooth',
    '    return obj', '',
    'root = bpy.data.objects.new(' + py(name) + ', None)',
    'bpy.context.collection.objects.link(root)',
    'parts = []', ''
  ];
  geos.forEach(function (g) {
    L.push('# ' + g.name + ' (' + g.v.length + ' verts, ' + g.f.length + ' faces)');
    L.push('parts.append(add_part(' + py(g.name) + ', ' +
      '[' + g.v.map(function (q) { return '(' + q.join(', ') + ')'; }).join(', ') + '], ' +
      '[' + g.f.map(function (x) { return '(' + x.join(', ') + ')'; }).join(', ') + '], ' +
      '(' + rgba(g.color).join(', ') + '), ' + (g.smooth ? 'True' : 'False') + '))');
  });
  L.push('', 'for obj in parts:', '    obj.parent = root', '', 'bpy.ops.object.select_all(action="DESELECT")', 'root.select_set(True)', 'bpy.context.view_layer.objects.active = root',
    'print("Spectra: built ' + py(name).slice(1, -1) + ' with " + str(len(parts)) + " parts")', '');
  return L.join('\n');
}
function build(out, prompt) {
  var name = String((out && out.name) || 'SpectraMesh').replace(/[^\w -]/g, '').slice(0, 40) || 'SpectraMesh';
  var geos = ((out && out.parts) || []).map(geometry).filter(function (g) { return g.v.length && g.f.length; });
  var verts = 0, faces = 0; geos.forEach(function (g) { verts += g.v.length; faces += g.f.length; });
  return { name: name, geos: geos, verts: verts, faces: faces, script: geos.length ? script(name, geos, prompt) : '' };
}
var slug = function (n) { return String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'mesh'; };

/* ---------- live 3D viewer (plain canvas, no libraries) ---------- */
var viewEl = null, raf = 0;
function css() {
  if (document.getElementById('scBlCss')) return;
  var s = document.createElement('style'); s.id = 'scBlCss';
  s.textContent = '#scBl{position:fixed;inset:0;z-index:95;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72);backdrop-filter:blur(4px)}#scBl[hidden]{display:none}' +
    '.bl-box{width:min(960px,94vw);max-height:94vh;display:flex;flex-direction:column;border:1px solid var(--sa-line2,#444);border-radius:14px;background:var(--sa-glass,#111);color:var(--sa-ink,#fff);overflow:hidden;font-family:var(--font-mono,monospace)}' +
    '.bl-h{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--sa-line,#222);font-size:12px;flex-wrap:wrap}.bl-h b{font-size:13px}.bl-h small{color:var(--sa-ink3,#888)}.bl-h span{flex:1}' +
    '.bl-h button{border:1px solid var(--sa-line2,#444);border-radius:8px;background:none;color:inherit;font:12px var(--font-mono,monospace);padding:5px 10px;cursor:pointer}.bl-h button:hover,.bl-h button.on{background:var(--sa-acc-dim,#222)}' +
    '#blCv{display:block;width:100%;height:min(560px,64vh);background:radial-gradient(circle at 50% 35%,#1b1b1b,#0a0a0a);cursor:grab;touch-action:none}#blCv:active{cursor:grabbing}' +
    '.bl-f{padding:9px 14px;border-top:1px solid var(--sa-line,#222);font-size:11px;color:var(--sa-ink3,#888)}' +
    '#scSug{position:fixed;z-index:80;display:flex;flex-direction:column;gap:2px;min-width:240px;padding:5px;border:1px solid var(--sa-line2,#444);border-radius:10px;background:var(--sa-glass,#111);font:12px var(--font-mono,monospace)}#scSug[hidden]{display:none}' +
    '#scSug button{display:flex;flex-direction:column;align-items:flex-start;gap:1px;border:0;border-radius:7px;background:none;color:var(--sa-ink,#fff);padding:6px 9px;cursor:pointer;text-align:left;font:inherit}#scSug button:hover,#scSug button.on{background:var(--sa-acc-dim,#222)}#scSug small{color:var(--sa-ink3,#888)}';
  document.head.appendChild(s);
}
function view(b, scriptText) {
  css();
  if (!b || !b.geos || !b.geos.length) return;
  if (!viewEl) {
    viewEl = document.createElement('div'); viewEl.id = 'scBl'; viewEl.hidden = true;
    viewEl.innerHTML = '<div class="bl-box"><div class="bl-h"><b id="blT"></b><small id="blS"></small><span></span><button type="button" data-w>Wireframe</button><button type="button" data-r class="on">Spin</button><button type="button" data-c>Copy script</button><button type="button" data-d>Download .py</button><button type="button" data-x>Close</button></div><canvas id="blCv"></canvas><div class="bl-f">Drag to orbit, scroll to zoom. In Blender: Scripting tab, paste the script, press Alt+P. The script is also saved in your project (Git tab, accept it to keep it).</div></div>';
    document.body.appendChild(viewEl);
  }
  var cv = viewEl.querySelector('#blCv'), ctx = cv.getContext('2d'), wire = false, spin = true, yaw = 0.6, pit = 0.45, zoom = 1, drag = null;
  viewEl.querySelector('#blT').textContent = b.name;
  viewEl.querySelector('#blS').textContent = b.geos.length + ' parts · ' + b.verts + ' verts · ' + b.faces + ' faces';
  var tris = [], mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  b.geos.forEach(function (g) {
    g.v.forEach(function (q) { for (var i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], q[i]); mx[i] = Math.max(mx[i], q[i]); } });
    var rgb = [parseInt(g.color.slice(1, 3), 16), parseInt(g.color.slice(3, 5), 16), parseInt(g.color.slice(5, 7), 16)];
    g.f.forEach(function (f) { for (var i = 1; i < f.length - 1; i++) { if (tris.length < 30000) tris.push({ a: g.v[f[0]], b: g.v[f[i]], c: g.v[f[i + 1]], rgb: rgb }); } });
  });
  var ctr = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
  var rad_ = Math.max(0.01, Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2);
  tris.forEach(function (t) { // flat shading is fixed in world space, so precompute the normal
    var u = [t.b[0] - t.a[0], t.b[1] - t.a[1], t.b[2] - t.a[2]], w = [t.c[0] - t.a[0], t.c[1] - t.a[1], t.c[2] - t.a[2]];
    var n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    t.n = [n[0] / l, n[1] / l, n[2] / l];
  });
  var LIGHT = [-0.4, -0.6, 0.7], ll = Math.hypot(LIGHT[0], LIGHT[1], LIGHT[2]); LIGHT = LIGHT.map(function (x) { return x / ll; });
  function proj(p, cy, sy, cp, sp, W, H, f) {
    var x = p[0] - ctr[0], y = p[1] - ctr[1], z = p[2] - ctr[2];
    var x1 = x * cy - y * sy, y1 = x * sy + y * cy, y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
    var d = rad_ * 3.4 / zoom + y2, k = f / Math.max(d, 0.05);
    return [W / 2 + x1 * k, H / 2 + rad_ * 0.05 * k - z2 * k, y2];
  }
  function draw() {
    var dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), f = Math.min(W, H) * 1.5;
    var list = tris.map(function (t) {
      var a = proj(t.a, cy, sy, cp, sp, W, H, f), bb = proj(t.b, cy, sy, cp, sp, W, H, f), c = proj(t.c, cy, sy, cp, sp, W, H, f);
      return { a: a, b: bb, c: c, t: t, z: (a[2] + bb[2] + c[2]) / 3 };
    }).sort(function (p, q) { return q.z - p.z; });
    ctx.lineJoin = 'round';
    list.forEach(function (o) {
      var t = o.t, lam = Math.abs(t.n[0] * LIGHT[0] + t.n[1] * LIGHT[1] + t.n[2] * LIGHT[2]), sh = 0.32 + 0.68 * lam;
      var col = 'rgb(' + Math.round(t.rgb[0] * sh) + ',' + Math.round(t.rgb[1] * sh) + ',' + Math.round(t.rgb[2] * sh) + ')';
      ctx.beginPath(); ctx.moveTo(o.a[0], o.a[1]); ctx.lineTo(o.b[0], o.b[1]); ctx.lineTo(o.c[0], o.c[1]); ctx.closePath();
      if (wire) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.6; ctx.stroke(); }
      else { ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 0.7; ctx.stroke(); }
    });
  }
  function loop() { if (viewEl.hidden) return; if (spin && !drag) yaw += 0.008; draw(); raf = requestAnimationFrame(loop); }
  var txt = scriptText || b.script, btnW = viewEl.querySelector('[data-w]'), btnR = viewEl.querySelector('[data-r]');
  btnW.classList.remove('on'); btnR.classList.add('on');
  function close() { viewEl.hidden = true; cancelAnimationFrame(raf); }
  viewEl.onclick = function (e) {
    var t = e.target;
    if (t === viewEl || t.closest('[data-x]')) return close();
    if (t.closest('[data-w]')) { wire = !wire; btnW.classList.toggle('on', wire); }
    if (t.closest('[data-r]')) { spin = !spin; btnR.classList.toggle('on', spin); }
    if (t.closest('[data-c]')) { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { t.textContent = 'Copied!'; }, function () { t.textContent = 'Copy failed'; }); setTimeout(function () { var cb = viewEl.querySelector('[data-c]'); if (cb) cb.textContent = 'Copy script'; }, 1400); }
    if (t.closest('[data-d]')) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/x-python' })); a.download = slug(b.name) + '.py'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
  };
  cv.onpointerdown = function (e) { drag = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (er) { } };
  cv.onpointermove = function (e) { if (!drag) return; yaw += (e.clientX - drag.x) * 0.01; pit = Math.max(-1.45, Math.min(1.45, pit + (e.clientY - drag.y) * 0.01)); drag = { x: e.clientX, y: e.clientY }; };
  cv.onpointerup = cv.onpointercancel = function () { drag = null; };
  cv.onwheel = function (e) { e.preventDefault(); zoom = Math.max(0.3, Math.min(6, zoom * (e.deltaY < 0 ? 1.1 : 0.9))); };
  viewEl.hidden = false; cancelAnimationFrame(raf); loop();
}

/* ---------- little suggestion popup when you type "/" or "@" in the prompt box ---------- */
function hints() {
  var ta = document.getElementById('scIn'); if (!ta || ta._blSug) return; ta._blSug = 1; css();
  var box = document.createElement('div'); box.id = 'scSug'; box.hidden = true; document.body.appendChild(box);
  var cur = null;
  function show(items) {
    if (!items.length) { box.hidden = true; return; }
    cur = items; box.innerHTML = items.map(function (it, i) { return '<button type="button" data-i="' + i + '"' + (i ? '' : ' class="on"') + '>' + it.t + '<small>' + it.d + '</small></button>'; }).join('');
    var r = ta.getBoundingClientRect(); box.style.left = Math.max(8, r.left) + 'px'; box.style.bottom = (window.innerHeight - r.top + 8) + 'px'; box.hidden = false;
  }
  function pick(i) {
    var it = cur && cur[i]; if (!it) return;
    ta.value = ta.value.replace(it.rx, it.ins); box.hidden = true; ta.focus();
  }
  ta.addEventListener('input', function () {
    var v = ta.value;
    if (/^\/[\w-]*$/.test(v) && '/blender-generate'.indexOf(v.toLowerCase()) === 0) show([{ t: '/blender-generate', d: 'Lumen 4.5: build a Blender mesh script + live 3D preview', rx: /^\/[\w-]*$/, ins: '/blender-generate ' }]);
    else if (/(^|\s)@\w*$/.test(v) && '@computeruse'.indexOf((v.match(/@\w*$/) || [''])[0].toLowerCase()) === 0) show([{ t: '@ComputerUse', d: 'Spectra works in her virtual workspace and opens the 3D viewer for you', rx: /@\w*$/, ins: '@ComputerUse ' }]);
    else box.hidden = true;
  });
  ta.addEventListener('keydown', function (e) { if (!box.hidden && (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey))) { e.preventDefault(); e.stopImmediatePropagation(); pick(0); } else if (e.key === 'Escape') box.hidden = true; }, true);
  box.addEventListener('mousedown', function (e) { var b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); pick(+b.dataset.i); } });
  ta.addEventListener('blur', function () { setTimeout(function () { box.hidden = true; }, 120); });
}
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hints); else hints(); }

root.SCBlender = { parse: parse, build: build, view: view, slug: slug, geometry: geometry };
if (typeof module !== 'undefined') module.exports = root.SCBlender;
})(typeof window !== 'undefined' ? window : globalThis);
