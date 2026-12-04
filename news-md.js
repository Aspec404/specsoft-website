/* SPECSOFT(R) News formatter (news-md.js)
   Turns a message written with simple markdown into SAFE DOM nodes.
   It never uses innerHTML: every piece of text goes in as a text node, links are limited to
   https / http / mailto, and colors must be a #hex value. So a post can never inject HTML or script.

   Syntax
     **bold**  *italic*  ***bold italic***  __underline__  ~~strike~~  `code`
     [c=#ff5c5c]colored text[/c]       [link text](https://example.com)
     # Big heading   ## Medium   ### Small      > quote      --- line
     - bullet        1. numbered
     :::dropdown Title        (a collapsible box, close it with a line holding only :::)
     ...anything, even more formatting...
     :::
     ```  code block  ```        \* a backslash shows the next symbol as plain text */
(function () {
    'use strict';
    if (window.SpecNewsMd) return;

    function el(tag, cls) { var n = document.createElement(tag); if (cls) n.className = cls; return n; }
    function safeUrl(u) { return /^(https?:\/\/|mailto:)/i.test(u) ? u : null; }

    // text with line breaks kept
    function textNodes(str) {
        var f = document.createDocumentFragment();
        String(str).split('\n').forEach(function (part, i) {
            if (i) f.appendChild(document.createElement('br'));
            if (!part) return;
            if (window.SpecNewsEmoji) window.SpecNewsEmoji.append(f, part);   // Fluent emoji images (news-emoji.js)
            else f.appendChild(document.createTextNode(part));
        });
        return f;
    }

    var INLINE = [
        ['code',  /`([^`\n]+)`/],
        ['esc',   /\\([\\`*_~\[\]()#>:{}!.+\-])/],
        ['link',  /\[([^\]\n]+)\]\(([^)\s]+)\)/],
        ['color', /\[c=(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\]([\s\S]+?)\[\/c\]/],
        ['bi',    /\*\*\*([^\s*](?:[\s\S]*?[^\s*])?)\*\*\*/],
        ['b',     /\*\*([^\s*](?:[\s\S]*?[^\s*])?)\*\*/],
        ['u',     /__([^\s_](?:[\s\S]*?[^\s_])?)__/],
        ['s',     /~~([^\s~](?:[\s\S]*?[^\s~])?)~~/],
        ['i',     /\*([^\s*](?:[^*\n]*?[^\s*])?)\*/]
    ];

    function inline(text, parent, depth) {
        depth = depth || 0;
        if (depth > 6) { parent.appendChild(textNodes(text)); return; }
        var rest = String(text);
        while (rest) {
            var best = null, which = -1;
            for (var k = 0; k < INLINE.length; k++) {
                var m = INLINE[k][1].exec(rest);
                if (m && (best === null || m.index < best.index)) { best = m; which = k; }
            }
            if (!best) { parent.appendChild(textNodes(rest)); break; }
            if (best.index > 0) parent.appendChild(textNodes(rest.slice(0, best.index)));
            build(INLINE[which][0], best, parent, depth);
            rest = rest.slice(best.index + best[0].length);
        }
    }

    function build(kind, m, parent, depth) {
        var n;
        if (kind === 'code') { n = el('code', 'nw-code'); n.textContent = m[1]; parent.appendChild(n); }
        else if (kind === 'esc') { parent.appendChild(document.createTextNode(m[1])); }
        else if (kind === 'link') {
            var url = safeUrl(m[2]);
            if (!url) { parent.appendChild(textNodes(m[0])); return; }
            n = el('a', 'nw-link');
            n.setAttribute('href', url);
            n.setAttribute('target', '_blank');
            n.setAttribute('rel', 'noopener noreferrer nofollow');
            inline(m[1], n, depth + 1); parent.appendChild(n);
        }
        else if (kind === 'color') { n = el('span', 'nw-color'); n.style.color = m[1]; inline(m[2], n, depth + 1); parent.appendChild(n); }
        else if (kind === 'bi') { n = el('strong'); var e = el('em'); inline(m[1], e, depth + 1); n.appendChild(e); parent.appendChild(n); }
        else {
            n = el({ b: 'strong', i: 'em', u: 'u', s: 's' }[kind]);
            inline(m[1], n, depth + 1); parent.appendChild(n);
        }
    }

    var RE_HEAD = /^(#{1,3})\s+(.+)$/, RE_HR = /^\s*(-{3,}|\*{3,})\s*$/, RE_UL = /^\s*[-*+]\s+(.*)$/, RE_OL = /^\s*\d+[.)]\s+(.*)$/,
        RE_QUOTE = /^>\s?(.*)$/, RE_DD = /^:::\s*dropdown\b\s*(.*)$/i, RE_FENCE = /^```/;

    function startsBlock(line) {
        return RE_HEAD.test(line) || RE_HR.test(line) || RE_UL.test(line) || RE_OL.test(line) || RE_QUOTE.test(line) || RE_DD.test(line) || RE_FENCE.test(line);
    }

    function blocks(src, parent, depth) {
        var lines = String(src).replace(/\r\n?/g, '\n').split('\n'), i = 0, m;
        while (i < lines.length) {
            var line = lines[i];
            if (!line.trim()) { i++; continue; }

            if (RE_FENCE.test(line)) {
                var code = []; i++;
                while (i < lines.length && !RE_FENCE.test(lines[i])) { code.push(lines[i]); i++; }
                i++;
                var pre = el('pre', 'nw-pre'), c = el('code'); c.textContent = code.join('\n'); pre.appendChild(c); parent.appendChild(pre);
                continue;
            }

            if ((m = RE_DD.exec(line))) {
                var title = m[1].trim() || 'Details', depthCount = 1, inner = []; i++;
                while (i < lines.length) {
                    if (RE_DD.test(lines[i])) depthCount++;
                    else if (/^:::\s*$/.test(lines[i])) { depthCount--; if (depthCount === 0) break; }
                    inner.push(lines[i]); i++;
                }
                i++;
                var det = el('details', 'nw-dd'), sum = el('summary');
                inline(title, sum, 3); det.appendChild(sum);
                var box = el('div', 'nw-dd-body');
                if (depth < 3) blocks(inner.join('\n'), box, depth + 1); else box.textContent = inner.join('\n');
                det.appendChild(box); parent.appendChild(det);
                continue;
            }

            if ((m = RE_HEAD.exec(line))) {
                var h = el('h' + (m[1].length + 3), 'nw-h' + m[1].length);   // # -> h4, ## -> h5, ### -> h6 (the post title is the h3)
                inline(m[2], h, 0); parent.appendChild(h); i++; continue;
            }
            if (RE_HR.test(line)) { parent.appendChild(el('hr', 'nw-hr')); i++; continue; }

            if (RE_QUOTE.test(line)) {
                var q = [];
                while (i < lines.length && (m = RE_QUOTE.exec(lines[i]))) { q.push(m[1]); i++; }
                var bq = el('blockquote', 'nw-quote');
                if (depth < 3) blocks(q.join('\n'), bq, depth + 1); else bq.textContent = q.join('\n');
                parent.appendChild(bq); continue;
            }

            if (RE_UL.test(line) || RE_OL.test(line)) {
                var ordered = RE_OL.test(line), re = ordered ? RE_OL : RE_UL, list = el(ordered ? 'ol' : 'ul', 'nw-list-md');
                while (i < lines.length && (m = re.exec(lines[i]))) { var li = el('li'); inline(m[1], li, 0); list.appendChild(li); i++; }
                parent.appendChild(list); continue;
            }

            var para = [line]; i++;
            while (i < lines.length && lines[i].trim() && !startsBlock(lines[i])) { para.push(lines[i]); i++; }
            var p = el('p'); inline(para.join('\n'), p, 0); parent.appendChild(p);
        }
    }

    window.SpecNewsMd = {
        render: function (text) {
            var f = document.createDocumentFragment();
            blocks(String(text || '').slice(0, 20000), f, 0);
            return f;
        }
    };
})();
