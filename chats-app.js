/* GENERATED from chats-app.ts: edit the .ts, then rebuild (see the top of chats-app.ts). The browser runs this file. */
"use strict";
(() => {
  (function() {
    "use strict";
    const $ = (id) => document.getElementById(id);
    const root = document.documentElement;
    const mqPhone = window.matchMedia ? window.matchMedia("(max-width: 700px)") : null;
    const mqPager = window.matchMedia ? window.matchMedia("(max-width: 1100px)") : null;
    function syncMode() {
      const on = root.classList.contains("in-app") || !!(mqPhone && mqPhone.matches);
      root.classList.toggle("ch-appmode", on);
      if (!on) closePlus();
    }
    let plusBtn = null;
    let plusMenu = null;
    function closePlus() {
      if (!plusMenu || plusMenu.hidden) return;
      plusMenu.hidden = true;
      if (plusBtn) plusBtn.setAttribute("aria-expanded", "false");
    }
    let toastTimer;
    function toast(msg) {
      const t = $("chToast");
      if (!t) return;
      const host = document.querySelector("dialog[open]") || document.body;
      if (t.parentNode !== host) host.appendChild(t);
      t.textContent = msg;
      void t.offsetWidth;
      t.classList.add("show");
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        t.classList.remove("show");
      }, 2600);
    }
    function openPlus() {
      var _a, _b, _c;
      if (!plusMenu || !plusBtn) return;
      const dev = $("chDevMenu");
      if (dev && !dev.hidden) {
        dev.hidden = true;
        (_a = $("chDevBtn")) == null ? void 0 : _a.setAttribute("aria-expanded", "false");
      }
      const em = $("chEmoji");
      if (em && !em.hidden && em.parentNode === plusMenu.parentNode) {
        em.hidden = true;
        (_b = $("chEmojiBtn")) == null ? void 0 : _b.setAttribute("aria-expanded", "false");
      }
      const gif = $("chGif");
      if (gif && !gif.hidden) (_c = $("chGifBtn")) == null ? void 0 : _c.click();
      plusMenu.hidden = false;
      plusBtn.setAttribute("aria-expanded", "true");
    }
    function initPlus() {
      plusBtn = $("chPlusBtn");
      plusMenu = $("chPlusMenu");
      if (!plusBtn || !plusMenu) return;
      const btn = plusBtn, menu = plusMenu;
      const attach = $("chAttachBtn");
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        if (menu.hidden) openPlus();
        else closePlus();
      });
      menu.addEventListener("click", (e) => {
        const target = e.target;
        const item = target && target.closest ? target.closest("[data-act]") : null;
        if (!item) return;
        const act = item.getAttribute("data-act");
        const file = $("chFileInput");
        closePlus();
        if (act === "images" || act === "files") {
          if (file) {
            if (act === "images") file.accept = "image/*,video/*";
            else file.removeAttribute("accept");
          }
          attach == null ? void 0 : attach.click();
          file == null ? void 0 : file.removeAttribute("accept");
        } else if (act === "gif") {
          window.setTimeout(() => {
            var _a;
            (_a = $("chGifBtn")) == null ? void 0 : _a.click();
          }, 0);
        } else if (act === "code") {
          window.setTimeout(() => {
            var _a;
            (_a = $("chDevCode")) == null ? void 0 : _a.click();
          }, 0);
        } else if (act === "bug") {
          window.setTimeout(() => {
            var _a;
            (_a = $("chDevBug")) == null ? void 0 : _a.click();
          }, 0);
        } else if (act === "poll") {
          toast("Polls are coming soon");
        }
      });
      document.addEventListener("click", (e) => {
        if (menu.hidden) return;
        const t = e.target;
        if (t && (menu.contains(t) || btn.contains(t))) return;
        closePlus();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closePlus();
      });
      const syncLock = () => {
        btn.disabled = !!(attach && attach.disabled);
        if (btn.disabled) closePlus();
      };
      if (attach && window.MutationObserver) {
        new MutationObserver(syncLock).observe(attach, { attributes: true, attributeFilter: ["disabled"] });
      }
      syncLock();
      const app = $("chApp");
      if (app && window.MutationObserver) {
        new MutationObserver(closePlus).observe(app, { attributes: true, attributeFilter: ["data-view"] });
      }
    }
    function initComposer() {
      var _a, _b, _c;
      const row = document.querySelector(".ch-compose-row");
      const input = $("chInput");
      if (!row || !input) return;
      const attach = $("chAttachBtn");
      const file = $("chFileInput");
      const send = $("chSend");
      const tools = ["chFilesBtn", "chImgBtn", "chLikeBtn"].map((id) => $(id));
      const pick = (accept) => {
        if (file) {
          if (accept) file.accept = accept;
          else file.removeAttribute("accept");
        }
        attach == null ? void 0 : attach.click();
        file == null ? void 0 : file.removeAttribute("accept");
      };
      (_a = $("chFilesBtn")) == null ? void 0 : _a.addEventListener("click", () => pick(null));
      (_b = $("chImgBtn")) == null ? void 0 : _b.addEventListener("click", () => pick("image/*,video/*"));
      (_c = $("chLikeBtn")) == null ? void 0 : _c.addEventListener("click", () => {
        const box = input;
        if (!send || box.value) return;
        box.value = "\u{1F44D}";
        send.disabled = false;
        send.click();
        window.setTimeout(() => {
          if (box.value === "\u{1F44D}") {
            box.value = "";
            send.disabled = true;
            row.classList.remove("is-typing");
          }
        }, 2500);
      });
      const chev = $("chChevBtn");
      chev == null ? void 0 : chev.addEventListener("pointerdown", (e) => {
        e.preventDefault();
      });
      chev == null ? void 0 : chev.addEventListener("click", () => {
        row.classList.add("cha-expand");
      });
      input.addEventListener("focus", () => {
        row.classList.add("cha-focus");
      });
      input.addEventListener("blur", () => {
        row.classList.remove("cha-focus", "cha-expand");
      });
      input.addEventListener("pointerdown", () => {
        row.classList.remove("cha-expand");
      });
      const syncLock = () => {
        for (const b of tools) if (b) b.disabled = !!(attach && attach.disabled);
      };
      if (attach && window.MutationObserver) {
        new MutationObserver(syncLock).observe(attach, { attributes: true, attributeFilter: ["disabled"] });
      }
      syncLock();
    }
    function initPager() {
      const appEl = $("chApp"), listEl = $("chList"), mainEl = $("chMain"), sideEl = $("chSide"), scrimEl = $("chScrim");
      if (!appEl || !listEl || !mainEl || !sideEl || !scrimEl) return;
      const app = appEl, list = listEl, main = mainEl, side = sideEl, scrim = scrimEl;
      const PARALLAX = 28;
      const EDGE = 22;
      const SKIP = 'input, textarea, select, video, audio, pre, [contenteditable="true"], .ch-notes-scroll, .ch-imgtray-row, .ch-emoji, .ch-gif, .ch-quick, .ch-members, .ch-viewer';
      const ON_MESSAGE = ".ch-msg-body, .ch-msg-av";
      let G = null;
      let raf = 0;
      const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
      const view = () => app.dataset.view || "list";
      const convoOpen = () => {
        const c = $("chConvo");
        return !!c && !c.hidden;
      };
      const onOthersMessage = (t) => {
        const row = t.closest(".ch-msg");
        return !!row && !row.classList.contains("ch-msg--own") && !!t.closest(ON_MESSAGE);
      };
      function blocked() {
        if (!mqPager || !mqPager.matches) return true;
        if (document.querySelector("dialog[open]")) return true;
        const gate = $("chGate");
        if (gate && !gate.hidden) return true;
        const mem = $("chMembers");
        if (mem && !mem.hidden) return true;
        const emo = $("chEmoji");
        if (emo && !emo.hidden) return true;
        if (plusMenu && !plusMenu.hidden) return true;
        return false;
      }
      function clearInline() {
        for (const el of [list, main]) {
          el.style.transform = "";
          el.style.opacity = "";
          el.style.visibility = "";
        }
        side.style.transform = "";
        side.style.visibility = "";
        side.style.boxShadow = "";
        scrim.style.opacity = "";
      }
      function paint() {
        raf = 0;
        const g = G;
        if (!g || !g.locked) return;
        const w = g.w, dx = g.dx;
        let p, x;
        if (g.mode === "back") {
          p = clamp(dx / w, 0, 1);
          main.style.transform = `translate3d(${p * w}px,0,0)`;
          list.style.visibility = "visible";
          list.style.opacity = String(0.35 + 0.65 * p);
          list.style.transform = `translate3d(${-PARALLAX * (1 - p)}%,0,0)`;
        } else if (g.mode === "to-chat") {
          p = clamp(-dx / w, 0, 1);
          main.style.visibility = "visible";
          main.style.transform = `translate3d(${(1 - p) * w}px,0,0)`;
          list.style.transform = `translate3d(${-PARALLAX * p}%,0,0)`;
          list.style.opacity = String(1 - 0.65 * p);
        } else if (g.mode === "drawer-open") {
          x = clamp(dx, 0, g.sw);
          p = x / g.sw;
          side.style.visibility = "visible";
          side.style.boxShadow = "18px 0 50px rgba(0,0,0,0.5)";
          side.style.transform = `translate3d(${x - g.sw * 1.02}px,0,0)`;
          scrim.style.opacity = String(p);
        } else {
          x = clamp(dx, -g.sw, 0);
          p = -x / g.sw;
          side.style.transform = `translate3d(${x}px,0,0)`;
          scrim.style.opacity = String(1 - p);
        }
        g.p = p;
      }
      function speed(g) {
        const s = g.samples, last = s[s.length - 1];
        let first = last;
        for (let i = s.length - 1; i >= 0; i--) {
          if (last.t - s[i].t <= 100) first = s[i];
          else break;
        }
        const vx = (last.x - first.x) / (last.t - first.t || 1);
        return g.mode === "back" || g.mode === "drawer-open" ? vx : -vx;
      }
      function swallowClick() {
        const stop = (ev) => {
          if (ev.isTrusted === false) return;
          ev.stopPropagation();
          ev.preventDefault();
        };
        window.addEventListener("click", stop, true);
        window.setTimeout(() => {
          window.removeEventListener("click", stop, true);
        }, 350);
      }
      document.addEventListener("pointerdown", (e) => {
        if (G || e.pointerType === "mouse" || !e.isPrimary || blocked()) return;
        const t = e.target;
        if (!t || !t.closest || !app.contains(t)) return;
        let mode;
        if (app.classList.contains("is-drawer")) {
          if (!(t.closest(".ch-side") || t.closest(".ch-scrim"))) return;
          mode = "drawer-close";
        } else if (view() === "list") {
          if (!t.closest(".ch-list") || t.closest(SKIP)) return;
          mode = "list";
        } else {
          const atEdge = e.clientX < EDGE;
          const inHeader = !!t.closest(".ch-convo-head");
          if (!atEdge && !inHeader) {
            if (!t.closest(".ch-main")) return;
            if (t.closest(SKIP)) return;
            if (onOthersMessage(t)) return;
          }
          mode = "back";
        }
        G = { mode, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, p: 0, locked: false, w: 1, sw: 1, samples: [{ x: e.clientX, t: Date.now() }] };
      }, { passive: true });
      document.addEventListener("pointermove", (e) => {
        const g = G;
        if (!g || e.pointerId !== g.id) return;
        const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
        if (!g.locked) {
          if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
          if (Math.abs(dy) > Math.abs(dx) * 0.8) {
            G = null;
            return;
          }
          let m = g.mode;
          if (m === "list") {
            if (dx > 0) m = "drawer-open";
            else if (convoOpen()) m = "to-chat";
            else {
              G = null;
              return;
            }
          } else if (m === "back" && dx < 0) {
            G = null;
            return;
          } else if (m === "drawer-close" && dx > 0) {
            G = null;
            return;
          }
          g.mode = m;
          g.locked = true;
          g.w = app.clientWidth || window.innerWidth;
          g.sw = side.offsetWidth || 300;
          app.classList.add("is-paging");
          try {
            app.setPointerCapture(e.pointerId);
          } catch (e2) {
          }
          const ae = document.activeElement;
          if (ae && ae !== document.body && ae.blur && (m === "back" || m === "to-chat")) ae.blur();
        }
        g.dx = dx;
        g.samples.push({ x: e.clientX, t: Date.now() });
        if (g.samples.length > 12) g.samples.shift();
        if (!raf) raf = requestAnimationFrame(paint);
      });
      function release(e) {
        var _a;
        const g = G;
        if (!g || e.pointerId !== g.id) return;
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
          paint();
        }
        G = null;
        if (!g.locked) return;
        try {
          app.releasePointerCapture(e.pointerId);
        } catch (e2) {
        }
        const commit = e.type !== "pointercancel" && (g.p > 0.38 || g.p > 0.06 && speed(g) > 0.5);
        clearInline();
        app.classList.remove("is-paging");
        if (commit) {
          if (g.mode === "back") {
            const b = $("chBack");
            if (b) b.click();
            else app.dataset.view = "list";
          } else if (g.mode === "to-chat") {
            app.dataset.view = "chat";
          } else if (g.mode === "drawer-open") {
            (_a = $("chMenuBtn")) == null ? void 0 : _a.click();
          } else if (g.mode === "drawer-close") {
            const sc = $("chSideClose");
            if (sc) sc.click();
            else scrim.click();
          }
        }
        swallowClick();
      }
      document.addEventListener("pointerup", release);
      document.addEventListener("pointercancel", release);
      let slideTimer;
      let lastView = view();
      let lastDrawer = app.classList.contains("is-drawer");
      if (window.MutationObserver) {
        new MutationObserver(() => {
          const v = view(), d = app.classList.contains("is-drawer");
          if (v === lastView && d === lastDrawer) return;
          lastView = v;
          lastDrawer = d;
          app.classList.add("is-sliding");
          window.clearTimeout(slideTimer);
          slideTimer = window.setTimeout(() => {
            app.classList.remove("is-sliding");
          }, 350);
        }).observe(app, { attributes: true, attributeFilter: ["data-view", "class"] });
      }
    }
    function init() {
      syncMode();
      if (mqPhone && mqPhone.addEventListener) mqPhone.addEventListener("change", syncMode);
      else if (mqPhone && mqPhone.addListener) mqPhone.addListener(syncMode);
      initPlus();
      initComposer();
      initPager();
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  })();
})();
