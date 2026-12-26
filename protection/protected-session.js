"use strict";
(() => {
  if (window.PORTFOLIO_PROTECTED_SESSION) return;
  window.PORTFOLIO_PROTECTED_SESSION = true;
  const src = document.currentScript.src;
  const base = new URL("./", src);
  const workerPath = new URL("protected-worker.js", base).pathname;
  const replayed = new WeakSet();
  let checking = null, redirecting = false, clickSequence = 0;
  let heartbeatTimer = null, pageActive = true, lifecycleRevision = 0, pendingTarget = null;
  const endedMarker = "portfolio-protected-ended";
  const recoveryKey = "portfolio-protected-recovery";
  const sessionCopy={
    'zh-HK':{checking:'正在檢查驗證狀態…',locked:'需要人機驗證',ended:'請重新載入頁面，再完成人機驗證。',reload:'重新載入',lock:'重新驗證'},
    en:{checking:'Checking verification…',locked:'Verification required',ended:'Reload this page to verify again.',reload:'Reload',lock:'Verify again'},
    'zh-CN':{checking:'正在检查验证状态…',locked:'需要人机验证',ended:'请重新加载页面，再完成人机验证。',reload:'重新加载',lock:'重新验证'},
    ja:{checking:'確認中…',locked:'確認が必要です',ended:'ページを再読み込みし、もう一度確認してください。',reload:'再読み込み',lock:'もう一度確認'},
    ko:{checking:'인증 상태 확인 중…',locked:'인증 필요',ended:'페이지를 새로고침하고 다시 인증해 주세요.',reload:'새로고침',lock:'다시 인증'},
    th:{checking:'กำลังตรวจสอบการยืนยัน…',locked:'ต้องยืนยันก่อน',ended:'โปรดโหลดหน้านี้ใหม่เพื่อยืนยันอีกครั้ง',reload:'โหลดใหม่',lock:'ยืนยันอีกครั้ง'},
    ru:{checking:'Проверка…',locked:'Требуется проверка',ended:'Обновите страницу и пройдите проверку ещё раз.',reload:'Обновить',lock:'Повторить проверку'}
  };
  const sessionText=()=>{
    let lang=document.documentElement.lang;
    // The access check runs before the portfolio's deferred language render.
    if(!document.body?.classList.contains('js')){
      const requested=new URL(location.href).searchParams.get('lang');
      if(Object.hasOwn(sessionCopy, requested))lang=requested;
      else {try{const stored=localStorage.getItem('bernie-portfolio-language');if(Object.hasOwn(sessionCopy, stored))lang=stored;}catch{}}
    }
    return Object.hasOwn(sessionCopy, lang) ? sessionCopy[lang] : sessionCopy['zh-HK'];
  };
  document.addEventListener('portfolio:language',()=>{document.documentElement.dataset.sessionCopy=sessionText().checking;});

  // This cover is independent of the site's styles and animation lifecycle.
  // It also hides a restored bfcache document until the worker confirms access.
  const style = document.createElement("style");
  style.textContent = "html.portfolio-session-checking{background:#070d18}html.portfolio-session-checking body{visibility:hidden!important}html.portfolio-session-checking::after{content:'驗證網站存取權限 / Checking access';position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:#070d18;color:#8ae7ff;font:500 13px/1.6 system-ui;text-align:center;padding:24px;box-sizing:border-box}html.portfolio-session-recovery::after{display:none}";
  document.head.append(style);
  style.textContent=style.textContent.replace("'驗證網站存取權限 / Checking access'",'attr(data-session-copy)');
  const cover = () => { document.documentElement.dataset.sessionCopy=sessionText().checking;document.documentElement.classList.add("portfolio-session-checking"); };
  const uncover = () => document.documentElement.classList.remove("portfolio-session-checking");

  function controller() {
    const worker = navigator.serviceWorker?.controller;
    if (!worker) return null;
    try {
      const url = new URL(worker.scriptURL);
      return url.origin === base.origin && url.pathname === workerPath ? worker : null;
    } catch { return null; }
  }

  function ask(type) {
    return new Promise((resolve, reject) => {
      const worker = controller();
      if (!worker) { reject(new Error("No protected session")); return; }
      const channel = new MessageChannel();
      const timer = setTimeout(() => finish(new Error("Session check timed out")), 8000);
      function finish(error, value) {
        clearTimeout(timer);
        channel.port1.onmessage = null;
        channel.port1.close();
        if (error) reject(error); else resolve(value);
      }
      channel.port1.onmessage = event => {
        if (controller() !== worker) finish(new Error("Protected controller changed"));
        else if (!event.data?.ok) finish(new Error("Session unavailable"));
        else finish(null, type === "LOCK" ? event : event.data);
      };
      try { worker.postMessage({type}, [channel.port2]); } catch (error) { finish(error); }
    });
  }

  function stopHeartbeat() {
    if (heartbeatTimer !== null) clearTimeout(heartbeatTimer);
    heartbeatTimer = null;
  }

  function scheduleHeartbeat() {
    if (heartbeatTimer !== null || redirecting || !pageActive || document.hidden) return;
    // Mitigate ordinary idle eviction while a visitor reads the foreground
    // page. Browsers may still terminate the worker; no state is restored.
    heartbeatTimer = setTimeout(() => {
      heartbeatTimer = null;
      if (pageActive && !document.hidden && !redirecting) verify();
    }, 15000);
  }

  function invalidateCheck(forgetTarget = false) {
    lifecycleRevision++;
    checking = null;
    stopHeartbeat();
    if (forgetTarget) { pendingTarget = null; clickSequence++; }
  }

  // A retiring page will never be uncovered. Skip its layout while closing
  // overlays so both tabs can acknowledge the lock before the worker's
  // fallback. Temporary status checks keep their layout and scroll position.
  function retirePage() {
    cover();
    document.body?.style.setProperty("display", "none", "important");
  }

  function returnToGate(target = pendingTarget, ended = true, notice) {
    const receipt = notice?.ports?.[0];
    stopHeartbeat();
    retirePage();
    if (redirecting) return;
    redirecting = true;
    let destination = new URL(location.href);
    try {
      const candidate = new URL(target || location.href, location.href);
      if (scoped(candidate)) destination = candidate;
    } catch {}
    // Persist only a short explanation, time and path. The destination's
    // query/hash stay in navigation; no credentials or full URLs are stored.
    try {
      if (ended) sessionStorage.setItem(endedMarker, JSON.stringify({reason:"ended", time:Date.now(), path:destination.pathname}));
      else sessionStorage.removeItem(endedMarker);
    } catch {}
    const navigate = () => {
      if (destination.href === location.href) location.reload();
      else location.replace(destination.pathname + destination.search + destination.hash);
      // Signal only after the cover is active and the navigation has started.
      // An older worker, a suspended page or a failed navigation still uses
      // the existing forced return to the gate.
      if (receipt) {
        try { receipt.postMessage("RETURNING"); receipt.close(); } catch {}
      }
    };
    // No credentials are stored. This timestamp only prevents an automatic
    // reload loop if a host accidentally serves the wrong bootstrap document.
    let recent = false;
    try {
      const last = JSON.parse(sessionStorage.getItem(recoveryKey) || "null");
      recent = last?.path === destination.pathname && Date.now() - last.time < 10000;
      sessionStorage.setItem(recoveryKey, JSON.stringify({path:destination.pathname, time:Date.now()}));
    } catch {}
    if (!recent) {
      // A busy tab may receive this notice only after the worker has taken
      // over its navigation. Stay covered and let that request finish.
      // A missing or older controller cannot defer a normal reload.
      const deadline = notice?.data?.fallbackAt;
      if (!receipt || !Number.isFinite(deadline) || Date.now() < deadline) {
        navigate();
        return;
      }
      const resume = () => {
        if (receipt.onmessage === null) return;
        clearTimeout(timer);
        receipt.onmessage = null;
        if (pageActive) navigate();
        else receipt.close();
      };
      // A worker can disappear without signalling a failed navigation.
      const timer = setTimeout(resume, 8000);
      receipt.onmessage = event => { if (event.data === "RELOAD") resume(); };
      return;
    }
    // Keep any old private DOM hidden while offering an explicit recovery.
    const panel = document.createElement("div");
    panel.setAttribute("role", "alertdialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", sessionText().locked);
    panel.style.cssText = "visibility:visible!important;position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;background:#070d18;color:#d9f5ff;font:16px/1.6 system-ui;text-align:center;padding:24px;box-sizing:border-box";
    const text = document.createElement("p");
    text.textContent = sessionText().ended;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = sessionText().reload;
    button.style.cssText = "font:inherit;color:#070d18;background:#65ddff;border:0;padding:12px 24px;cursor:pointer";
    button.addEventListener("click", () => {
      try { sessionStorage.removeItem(recoveryKey); } catch {}
      navigate();
    });
    panel.append(text, button);
    document.documentElement.classList.add("portfolio-session-recovery");
    document.documentElement.append(panel);
    button.focus();
  }

  async function verify(hidden = false) {
    if (hidden) cover();
    if (redirecting || !pageActive || document.hidden) return false;
    if (!checking) {
      const revision = lifecycleRevision;
      const current = () => revision === lifecycleRevision && pageActive && !document.hidden && !redirecting;
      const check = ask("STATE").then(state => {
        if (!current()) return false;
        if (state.unlocked !== true) { returnToGate(); return false; }
        try { sessionStorage.removeItem(recoveryKey); } catch {}
        uncover();
        scheduleHeartbeat();
        return true;
      }).catch(() => { if (current()) returnToGate(); return false; }).finally(() => { if (checking === check) checking = null; });
      checking = check;
    }
    return checking;
  }

  function scoped(url) { return url.origin === base.origin && url.pathname.startsWith(base.pathname) && !url.username && !url.password; }

  // The capture listener runs before the existing router. Only a confirmed
  // unlocked worker gets the original click path, including its page motion.
  window.addEventListener("click", event => {
    if (replayed.has(event) || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest("a[href]");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    let url;
    try { url = new URL(link.href, location.href); } catch { return; }
    if (!scoped(url) || (url.pathname === location.pathname && url.search === location.search)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const ticket = ++clickSequence;
    pendingTarget = url.href;
    verify().then(ok => {
      if (!ok || ticket !== clickSequence || !link.isConnected) return;
      pendingTarget = null;
      const click = new MouseEvent("click", {bubbles:true, cancelable:true, view:window, button:0, detail:event.detail});
      replayed.add(click);
      link.dispatchEvent(click);
    });
  }, true);

  // Keep only known public destinations in the worker, even when a visitor
  // follows a link containing other query parameters or a custom fragment.
  const returnSections = {
    "index.html": ["selected-work", "explore", "chapters"],
    "about.html": ["my-story", "now", "game-library", "about-approach-title"],
    "experience.html": ["overview", "shift", "practice"],
    "education.html": ["campus", "programme", "courses", "methods"],
    "projects.html": ["collection", "selected-work", "lunar", "aerovate", "photography"],
    "photography.html": ["ref-photo-title", "ref-photo-compare-title", "ref-photo-details-title", "ref-photo-workflow-title"],
    "equipment.html": ["overview", "camera-specs", "flash", "lighting", "lighting-notes"],
    "stem.html": ["overview", "flight-lab", "drone-reference", "activities", "ref-stem-flight-title"],
    "contact.html": ["contact-form"],
  };
  function noteChapter() {
    if (redirecting || !scoped(location)) return;
    const name = location.pathname.slice(base.pathname.length) || "index.html";
    if (!/^[a-z]+\.html$/.test(name)) return;
    const message = {type:"CHAPTER", name};
    const language = /^\?lang=([a-zA-Z-]+)$/.exec(location.search)?.[1];
    const section = location.hash.slice(1);
    if (Object.hasOwn(sessionCopy, language)) message.language = language;
    if (returnSections[name]?.includes(section)) message.section = section;
    try { controller()?.postMessage(message); } catch {}
  }
  document.addEventListener("portfolio:navigated", noteChapter);
  // The existing language switch writes the URL just after this event.
  document.addEventListener("portfolio:language", () => queueMicrotask(noteChapter));
  window.addEventListener("hashchange", noteChapter);

  window.addEventListener("popstate", event => {
    if (replayed.has(event)) return;
    event.stopImmediatePropagation();
    const ticket = ++clickSequence;
    pendingTarget = null;
    verify().then(ok => {
      if (!ok || ticket !== clickSequence) return;
      const pop = new PopStateEvent("popstate", {state:event.state});
      replayed.add(pop);
      window.dispatchEvent(pop);
    });
  }, true);
  window.addEventListener("pagehide", () => { pageActive = false; invalidateCheck(true); cover(); });
  window.addEventListener("pageshow", () => { pageActive = true; invalidateCheck(); verify(true); });
  document.addEventListener("visibilitychange", () => {
    invalidateCheck(document.hidden);
    if (!document.hidden) verify(true);
  });
  navigator.serviceWorker?.addEventListener("controllerchange", () => { invalidateCheck(); verify(true); });
  navigator.serviceWorker?.addEventListener("message", event => {
    if (event.source && event.source === controller() && event.data?.type === "LOCKED") {
      returnToGate(null, false, event);
    }
  });
  const originalFetch = window.fetch;
  window.fetch = function(...args) {
    return originalFetch.apply(this, args).then(response => {
      if (response.headers.get("X-Portfolio-Locked") === "1") {
        returnToGate();
        throw new Error("Protected session ended");
      }
      return response;
    });
  };

  function mount(scope) {
    const group = document.querySelector(".footer-links");
    if (!group || group.querySelector(".site-lock")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "site-lock";
    function render() {
      button.textContent = sessionText().lock;
    }
    async function lock() {
      button.disabled = true;
      invalidateCheck(true);
      retirePage();
      let notice;
      try { notice = await ask("LOCK"); } catch {}
      returnToGate(null, false, notice);
    }
    group.append(button);
    render();
    if (scope) {
      scope.on(button, "click", lock);
      scope.on(document, "portfolio:language", render);
      scope.cleanup(() => button.remove());
    } else {
      button.addEventListener("click", lock);
      document.addEventListener("portfolio:language", render);
    }
  }
  function registerLockButton() {
    if (window.PORTFOLIO_PAGES?.register) window.PORTFOLIO_PAGES.register("protected-session", src, mount);
    else {
      mount();
      document.addEventListener("portfolio:navigated", () => mount());
    }
  }
  // Only the footer needs to wait for a deferred router. Verification and
  // history handling start immediately, including on a background tab.
  if (document.readyState === "interactive" && !window.PORTFOLIO_PAGES?.register) {
    document.addEventListener("DOMContentLoaded", registerLockButton, {once:true});
  } else registerLockButton();
  // Firefox can restore fields across both reloads through the gate, even
  // after Back. Use the existing return marker once, before the first check
  // removes it. Keep normal refresh, chapter navigation and visibility alone.
  try {
    const form = document.querySelector("form#contact-form:not([action])");
    if (form) {
      const last = JSON.parse(sessionStorage.getItem(recoveryKey) || "null");
      if (last?.path === location.pathname && Number.isFinite(last.time)) form.reset();
    }
  } catch {} // An unavailable form or storage must never prevent verification.
  verify(true);
})();
