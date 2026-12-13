"use strict";
(() => {
  const script = document.currentScript?.src;
  if (!script || window.PORTFOLIO_VIEWER || !window.HTMLDialogElement?.prototype.showModal) return;
  window.PORTFOLIO_VIEWER = true;
  const base = new URL("../", script);
  const labels = {
    "zh-HK":["放大圖片","關閉","上一張","下一張","縮小","放大","還原大小","圖片說明","暫時顯示唔到圖片。","用左右鍵轉相，加減鍵縮放，按 0 還原。放大後用方向鍵移動。"],
    en:["View full image","Close","Previous image","Next image","Zoom out","Zoom in","Reset zoom","Image details","Image unavailable.","Use the left and right arrows to browse, + or − to zoom and 0 to reset. When zoomed in, use the arrows to pan."],
    "zh-CN":["查看大图","关闭","上一张","下一张","缩小","放大","还原大小","图片说明","暂时无法显示图片。","用左右键切换图片，加减键缩放，按 0 还原。放大后用方向键移动。"],
    ja:["画像を拡大","閉じる","前の画像","次の画像","縮小","拡大","倍率をリセット","画像の説明","画像を表示できません。","左右キーで切り替え、＋と−で拡大・縮小、0で元に戻します。拡大中は矢印キーで移動できます。"],
    ko:["큰 이미지 보기","닫기","이전 이미지","다음 이미지","축소","확대","확대 비율 초기화","이미지 설명","이미지를 표시할 수 없습니다.","좌우 방향키로 사진을 바꾸고 +와 −로 확대하거나 축소하세요. 0으로 초기화하고 확대 중에는 방향키로 이동하세요."],
    th:["ดูภาพขนาดใหญ่","ปิด","ภาพก่อนหน้า","ภาพถัดไป","ย่อ","ขยาย","คืนขนาดเดิม","รายละเอียดภาพ","ไม่สามารถแสดงภาพได้","ใช้ลูกศรซ้ายขวาเพื่อเปลี่ยนภาพ กด + หรือ − เพื่อซูม และ 0 เพื่อคืนขนาดเดิม เมื่อขยายแล้วใช้ลูกศรเลื่อนภาพ"],
    ru:["Открыть изображение","Закрыть","Предыдущее изображение","Следующее изображение","Уменьшить","Увеличить","Сбросить масштаб","Об изображении","Изображение недоступно.","Листайте стрелками влево и вправо. Масштаб меняется клавишами + и −, сбрасывается клавишей 0. При увеличении перемещайтесь стрелками."],
  };
  const retry = {
    "zh-HK":"再試一次", en:"Try again", "zh-CN":"重试", ja:"再試行",
    ko:"다시 시도", th:"ลองอีกครั้ง", ru:"Повторить"
  };
  const locale = () => Object.hasOwn(labels, document.documentElement.lang) ? document.documentElement.lang : "en";
  const words = () => labels[locale()];
  const text = n => n?.textContent.trim().replace(/\s+/gu, " ") || "";
  const clamp = (value, max) => Math.max(-max, Math.min(max, value));
  function imageURL(image) {
    // A visitor can advance to a detailed plate in the viewer before its
    // inline counterpart has ever been close to the viewport.
    const source = image.currentSrc || image.getAttribute("src") || image.dataset.refSrc;
    if (!source) return null;
    try {
      const url = new URL(source, image.baseURI);
      if (url.origin === base.origin && url.pathname.startsWith(base.pathname)) return url.href;
      if (/^data:image\//i.test(source)) return url.href;
    } catch { /* An invalid image should not interrupt browsing. */ }
    return null;
  }
  const iconPaths = {
    close:"M6 6l12 12M18 6 6 18", prev:"M15 5l-7 7 7 7", next:"M9 5l7 7-7 7",
    minus:"M5 12h14", plus:"M5 12h14M12 5v14", info:"M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18M12 11v5m0-9v.4"
  };

  function mount(scope) {
    const body = document.body, main = document.querySelector("main#main");
    const page = body?.dataset.page;
    const groups = {
      index:["#selected-work .home-browser img"],
      experience:[".work-record .work-browser img"],
      education:[".edu-campus-photo > img, .edu-campus-photo > .edu-campus-window > img"],
      projects:[".project-entry .project-image > img, .project-entry .gear-flash-image > img, " +
        ".project-entry .gear-flash-image > .flash-picture > img"],
      photography:[".ref-photo-slide > img", ".ref-photo-observations .ref-card > img"],
      equipment:[".ref-studio-photo"],
      stem:["img[data-stem-image]"],
    };
    if (!main || !Object.hasOwn(groups, page) || body.hasAttribute("data-protected-gate") ||
        location.origin !== base.origin || (location.pathname !== new URL(page + ".html", base).pathname &&
        !(page === "index" && location.pathname === base.pathname))) return () => {};
    const controller = new AbortController();
    const listen = (node, name, fn, options = {}) => node.addEventListener(name, fn, {...options, signal:controller.signal});
    const blocked = () => main.inert || !main.isConnected || document.hidden ||
      document.documentElement.classList.contains("portfolio-session-checking");
    const items = [];
    const references = ["photography","equipment","stem"].includes(page);
    const editorial = !references && page !== "index";
    let active = null;
    const previewSize = typeof ResizeObserver === "function" ? new ResizeObserver(positionPreviews) : null;
    function positionPreviews() {
      for (const {host, image, button} of items) {
        if (host.matches(".home-browser, .work-browser")) {
          // The browser bar and caption can both wrap in translation.
          button.style.top = Math.round(image.offsetTop + 10) + "px";
        }
      }
    }
    const content = item => {
      const {image, host} = item;
      const figure = image.closest("figure, article, .home-browser") || host;
      const caption = figure.querySelector("figcaption, .home-caption");
      if (editorial) {
        const article = image.closest(".project-entry, .edu-campus, .work-record");
        const title = text(image.closest(".gear-flash")?.querySelector("h3")) ||
          text(article?.querySelector("h2")) || image.alt || words()[0];
        // A caption may also hold the live flash demo button.
        const note = caption && [...caption.childNodes]
          .filter(node => !node.matches?.('button,[aria-hidden="true"],[hidden]'))
          .map(text).filter(Boolean).join(" ") || image.alt;
        return {title, note:note === title ? "" : note};
      }
      const section = figure.closest("section, header");
      const title = text(figure.querySelector("h3, figcaption strong")) ||
        text(section?.querySelector("h1, h2")) || image.alt || words()[0];
      const note = text(caption?.querySelector("p") || caption || figure.querySelector("p")) || image.alt;
      return {title, note:note === title ? "" : note};
    };

    function relabel() {
      if (controller.signal.aborted) return;
      for (const item of items) {
        item.button.title = words()[0];
        item.button.setAttribute("aria-label", words()[0] + " · " + content(item).title);
      }
      active?.relabel();
    }
    function attach() {
      if (items.length || controller.signal.aborted) return;
      const area = references ? main.querySelector('[data-reference-media="' + page + '"]') : main;
      if (!area) return;
      ready.disconnect();
      for (const selector of groups[page]) {
        const batch = [];
        for (const image of area.querySelectorAll(selector)) {
          // Respect linked previews, hotspots and the original equipment viewer.
          const host = image.parentElement;
          if (!host || image.closest('a, button, picture, [role="button"], [data-eq-stage], [data-reference-original]') ||
              image.hasAttribute("tabindex") || image.onclick || host.hasAttribute("data-pv-frame")) continue;
          if (editorial && (!imageURL(image) || image.closest(
            '[aria-hidden="true"],[role="link"],[role="tab"],[data-dialog],dialog,[data-carousel],[usemap]'
          ) || host.onclick)) continue;
          const button = document.createElement("button");
          button.type = "button";
          button.className = "pv-launch";
          button.setAttribute("aria-haspopup", "dialog");
          button.append(document.createElement("span"));
          host.setAttribute("data-pv-frame", getComputedStyle(host).position === "static" ? "relative" : "placed");
          image.setAttribute("data-pv-picture", "");
          image.after(button);
          const slide = image.closest("[data-ref-photo-slide]");
          const item = {image, host, button, batch, slide};
          batch.push(item);
          items.push(item);
          if (host.matches(".home-browser, .work-browser")) {
            previewSize?.observe(host);
            previewSize?.observe(image);
            listen(image, "load", positionPreviews);
          }
          listen(button, "click", () => open(item));
          listen(image, "dragstart", event => event.preventDefault());
          let drag = null, swiped = false;
          if (slide) {
            listen(image, "pointerdown", event => {
              if (!event.isPrimary || event.button !== 0) return;
              drag = {id:event.pointerId, x:event.clientX, y:event.clientY};
              swiped = false;
              image.setPointerCapture(event.pointerId);
            });
            // A browser fling can swallow the next tap, even after the slide
            // has settled. Consume only a deliberate, single horizontal drag.
            listen(image, "touchmove", event => {
              if (!drag || !event.cancelable || event.touches.length !== 1) return;
              const touch = event.touches[0];
              const dx = Math.abs(touch.clientX - drag.x), dy = Math.abs(touch.clientY - drag.y);
              if (dx > 6 && dx > dy * 1.35) event.preventDefault();
            }, {passive:false});
            listen(image, "pointerup", event => {
              if (drag?.id !== event.pointerId) return;
              const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
              drag = null;
              if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
              swiped = true;
              if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                const direction = dx < 0 ? 1 : -1;
                area.querySelector('[data-ref-photo-direction="' + direction + '"]')?.click();
              }
            });
            listen(image, "pointercancel", () => { drag = null; swiped = true; });
          }
          listen(image, "click", () => { if (!swiped) open(item); swiped = false; });
        }
      }
      positionPreviews();
      relabel();
    }

    function open(origin) {
      if (blocked() || active || document.querySelector("dialog[open]")) return;
      const modals = document.querySelectorAll('[aria-modal="true"]:not([hidden],[aria-hidden="true"])');
      if ([...modals].some(n => n.getClientRects().length && getComputedStyle(n).visibility !== "hidden")) return;
      // A project search can hide entire articles after the viewer mounts.
      // Respect the current filter without excluding the carousel's other slides.
      const batch = editorial ? origin.batch.filter(({image}) =>
        !image.closest('[hidden],[inert],[aria-hidden="true"]') && image.getClientRects().length &&
        getComputedStyle(image).visibility === "visible") : origin.batch;
      if (!batch.includes(origin)) return;
      let index = batch.indexOf(origin), scale = 1, x = 0, y = 0, gesture = null, closed = false;
      const dialog = document.createElement("dialog");
      dialog.className = "pv-viewer";
      dialog.setAttribute("aria-labelledby", "pv-heading");
      dialog.setAttribute("aria-describedby", "pv-instructions");
      dialog.innerHTML =
        '<div class="pv-head"><h2 id="pv-heading"></h2><div class="pv-head-actions">' +
        '<button type="button" data-pv="info" aria-controls="pv-details" aria-expanded="true"></button>' +
        '<button type="button" data-pv="close" autofocus></button></div></div>' +
        '<div class="pv-plane"><img class="pv-image" draggable="false" alt="">' +
        '<div class="pv-fallback" hidden><p class="pv-message" role="status"></p><button type="button" data-pv="retry"></button></div></div>' +
        '<div id="pv-details" tabindex="0"><p class="pv-caption"></p><p class="pv-attribution"></p></div>' +
        '<div class="pv-tools"><div class="pv-browse"><button type="button" data-pv="prev"></button>' +
        '<span class="pv-count" aria-live="polite" aria-atomic="true"></span><button type="button" data-pv="next"></button></div>' +
        '<div class="pv-zoom"><button type="button" data-pv="minus"></button><button type="button" data-pv="reset"></button>' +
        '<button type="button" data-pv="plus"></button></div></div><p id="pv-instructions"></p>';
      const find = selector => dialog.querySelector(selector);
      const controls = Object.fromEntries([...dialog.querySelectorAll("button")].map(button => [button.dataset.pv, button]));
      for (const [action, path] of Object.entries(iconPaths)) {
        controls[action].innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';
      }
      const plane = find(".pv-plane"), picture = find(".pv-image"), details = find("#pv-details");
      const count = find(".pv-count"), fallback = find(".pv-fallback");
      const pointers = new Map();
      const session = new AbortController();
      const on = (node, name, fn, options = {}) => node.addEventListener(name, fn, {...options, signal:session.signal});

      function refresh() {
        const item = batch[index], data = content(item), copy = words();
        find("#pv-heading").textContent = data.title;
        find("#pv-instructions").textContent = copy[9];
        find(".pv-caption").textContent = data.note;
        const source = imageURL(item.image);
        const credit = [...main.querySelectorAll("[data-ref-file]")].find(n =>
          source?.endsWith("/" + n.dataset.refFile));
        const attribution = find(".pv-attribution");
        attribution.textContent = credit?.dataset.refAttribution || "";
        attribution.hidden = !attribution.textContent;
        picture.alt = item.image.alt || data.title;
        find(".pv-message").textContent = copy[8];
        controls.retry.textContent = retry[locale()];
        count.textContent = (index + 1) + " / " + batch.length;
        find(".pv-browse").hidden = batch.length < 2;
        const names = {close:1, prev:2, next:3, minus:4, plus:5, reset:6, info:7};
        for (const [action, label] of Object.entries(names)) {
          const button = controls[action];
          button.title = copy[label];
          button.setAttribute("aria-label", copy[label]);
        }
        controls.info.hidden = !data.note && attribution.hidden;
        details.hidden = controls.info.hidden || controls.info.getAttribute("aria-expanded") === "false";
      }

      let pending = null, lastTransform = "";
      function attribute(node, key, value) {
        if (node.getAttribute(key) !== value) node.setAttribute(key, value);
      }
      function paint() {
        pending = null;
        if (closed) return;
        const transform = "translate3d(" + x + "px," + y + "px,0) scale(" + scale + ")";
        if (transform !== lastTransform) {
          picture.style.transform = transform;
          lastTransform = transform;
        }
        plane.classList.toggle("pv-enlarged", scale > 1);
        const percent = Math.round(scale * 100) + "%";
        if (controls.reset.textContent !== percent) controls.reset.textContent = percent;
        attribute(controls.reset, "aria-label", words()[6] + " · " + percent);
        attribute(controls.minus, "aria-disabled", String(picture.hidden || scale <= 1));
        attribute(controls.plus, "aria-disabled", String(picture.hidden || scale >= 4));
        attribute(controls.reset, "aria-disabled", String(picture.hidden));
      }
      function redraw(continuous = false) {
        if (closed) return;
        const width = plane.clientWidth, height = plane.clientHeight;
        const w = picture.naturalWidth || width || 1, h = picture.naturalHeight || height || 1;
        const fit = Math.min(width / w, height / h);
        x = clamp(x, Math.max(0, (w * fit * scale - width) / 2));
        y = clamp(y, Math.max(0, (h * fit * scale - height) / 2));
        // Clamp each input to preserve its focal point. For continuous gestures
        // commit just the latest position each frame. Buttons stay synchronous.
        if (continuous) {
          pending ??= requestAnimationFrame(paint);
          return;
        }
        if (pending !== null) cancelAnimationFrame(pending);
        paint();
      }
      function zoom(value, focus = {x:0, y:0}, start = {scale, x, y, focus}, continuous = false) {
        if (picture.hidden) return;
        scale = Math.max(1, Math.min(4, value));
        x = focus.x - (start.focus.x - start.x) * scale / start.scale;
        y = focus.y - (start.focus.y - start.y) * scale / start.scale;
        redraw(continuous);
      }
      function finishImage(success) {
        picture.hidden = !success;
        fallback.hidden = success;
        plane.removeAttribute("aria-busy");
        redraw();
      }
      function display(i) {
        const next = (i + batch.length) % batch.length;
        const image = batch[next].image;
        index = next;
        pointers.clear(); gesture = null;
        x = y = 0; scale = 1;
        refresh();
        details.scrollTop = 0;
        if (document.activeElement === controls.retry) controls.close.focus({preventScroll:true});
        fallback.hidden = true;
        picture.hidden = true;
        plane.setAttribute("aria-busy", "true");
        // Use only the image already selected by this site. No third-party
        // viewer, content export, object URL or history entry is needed.
        const source = imageURL(image);
        if (source) {
          picture.src = source;
          if (picture.complete && picture.naturalWidth) finishImage(true);
          else redraw();
          return;
        }
        picture.removeAttribute("src");
        finishImage(false);
      }
      function dismiss(restore = true) {
        if (closed) return;
        closed = true;
        if (pending !== null) cancelAnimationFrame(pending);
        const chosen = batch[index];
        session.abort();
        size?.disconnect();
        pointers.clear();
        active = null;
        if (dialog.open) dialog.close();
        dialog.remove();
        body.classList.remove("portfolio-viewing");
        if (restore && !blocked()) {
          if (origin.slide && origin !== chosen) {
            main.querySelector('[data-ref-photo-select="' + chosen.slide.dataset.refPhotoSlide + '"]')?.click();
          }
          (origin.slide ? chosen : origin).button.focus({preventScroll:true});
        }
      }
      const size = typeof ResizeObserver === "function" ? new ResizeObserver(() => redraw()) : null;
      on(picture, "load", () => finishImage(true));
      on(picture, "error", () => finishImage(false));
      on(controls.retry, "click", () => display(index));
      on(dialog, "cancel", event => { event.preventDefault(); dismiss(); });
      on(dialog, "close", () => dismiss());
      on(controls.close, "click", () => dismiss());
      on(controls.info, "click", () => {
        controls.info.setAttribute("aria-expanded", String(details.hidden));
        details.hidden = !details.hidden;
        redraw();
      });
      on(controls.prev, "click", () => display(index - 1));
      on(controls.next, "click", () => display(index + 1));
      on(controls.plus, "click", () => zoom(scale + .5));
      on(controls.minus, "click", () => zoom(scale - .5));
      on(controls.reset, "click", () => zoom(1));
      on(dialog, "keydown", event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
        const key = event.key;
        if (key === "Tab") {
          const buttons = [...dialog.querySelectorAll('button, [tabindex="0"]')].filter(n => n.getClientRects().length);
          const first = buttons[0], last = buttons.at(-1);
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
          return;
        }
        if (event.target === details && ["ArrowUp", "ArrowDown", "Home", "End"].includes(key)) return;
        if (key === "Escape") dismiss();
        else if (key === "+" || key === "=") zoom(scale + .5);
        else if (key === "-" || key === "_") zoom(scale - .5);
        else if (key === "0") zoom(1);
        else if (key === "Home" || key === "End") display(key === "Home" ? 0 : batch.length - 1);
        else if (scale > 1 && key.startsWith("Arrow")) {
          if (key === "ArrowLeft") x += 60;
          if (key === "ArrowRight") x -= 60;
          if (key === "ArrowUp") y += 60;
          if (key === "ArrowDown") y -= 60;
          redraw();
        } else if (batch.length > 1 && (key === "ArrowLeft" || key === "ArrowRight")) {
          display(index + (key === "ArrowRight" ? 1 : -1));
        } else return;
        event.preventDefault();
        event.stopPropagation();
      });

      // All offsets are measured from the centre of the visible image plane.
      // Preserve the point under the fingers while their midpoint also moves.
      function point(event) {
        const box = plane.getBoundingClientRect();
        return {x:event.clientX - box.left - box.width / 2, y:event.clientY - box.top - box.height / 2};
      }
      function fingers() {
        const [a, b] = pointers.values();
        if (!b) return {focus:a, distance:0};
        return {focus:{x:(a.x + b.x) / 2, y:(a.y + b.y) / 2}, distance:Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))};
      }
      on(plane, "touchmove", event => {
        if (event.cancelable && pointers.size) event.preventDefault();
      }, {passive:false});
      on(plane, "wheel", event => {
        if (event.ctrlKey || event.metaKey || !event.deltaY || picture.hidden) return;
        event.preventDefault();
        const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? plane.clientHeight : 1);
        zoom(scale * Math.exp(-clamp(delta, 160) / 360), point(event), undefined, true);
      }, {passive:false});
      on(plane, "pointerdown", event => {
        if (event.button !== 0 || pointers.size >= 2 || picture.hidden) return;
        plane.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, point(event));
        gesture = {...fingers(), x, y, scale, moved:false};
      });
      on(plane, "pointermove", event => {
        if (!pointers.has(event.pointerId) || !gesture) return;
        pointers.set(event.pointerId, point(event));
        const {focus, distance} = fingers();
        if (distance && gesture.distance) {
          gesture.moved = true;
          zoom(gesture.scale * distance / gesture.distance, focus, gesture, true);
        } else {
          const dx = focus.x - gesture.focus.x, dy = focus.y - gesture.focus.y;
          if (Math.hypot(dx, dy) > 6) gesture.moved = true;
          if (gesture.moved && scale > 1) { x = gesture.x + dx; y = gesture.y + dy; redraw(true); }
        }
      });
      function finish(event) {
        if (!pointers.delete(event.pointerId) || !gesture) return;
        // WebKit can deliver the entire tail of a drag before the next
        // animation frame. Commit the final offset as the pointer releases.
        if (pending !== null && event.type === "pointerup") redraw();
        const start = gesture;
        if (pointers.size) {
          gesture = {...fingers(), x, y, scale, moved:true, continued:true};
          return;
        }
        gesture = null;
        if (event.type !== "pointerup" || start.continued) return;
        const focus = point(event), dx = focus.x - start.focus.x, dy = focus.y - start.focus.y;
        if (!start.moved && Math.hypot(dx, dy) < 8) zoom(scale === 1 ? 2 : 1, focus);
        else if (scale === 1 && batch.length > 1 && Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          display(index + (dx < 0 ? 1 : -1));
        }
      }
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) on(plane, type, finish);
      on(window, "resize", () => redraw());
      on(window, "pagehide", () => dismiss(false));
      on(document, "visibilitychange", () => { if (document.hidden) dismiss(false); });
      on(document, "portfolio:navigation-start", () => dismiss(false));
      body.append(dialog);
      active = {dismiss, relabel:() => { refresh(); redraw(); }};
      try {
        dialog.showModal();
        body.classList.add("portfolio-viewing");
        display(index);
        size?.observe(plane);
        controls.close.focus({preventScroll:true});
      } catch { dismiss(false); }
    }

    const ready = new MutationObserver(attach);
    if (references) ready.observe(body, {attributes:true, attributeFilter:["data-portfolio-media"]});
    const state = new MutationObserver(records => {
      if (blocked()) active?.dismiss(false);
      if (records.some(record => record.attributeName === "lang")) queueMicrotask(relabel);
    });
    state.observe(document.documentElement, {attributes:true, attributeFilter:["class","lang"]});
    state.observe(main, {attributes:true, attributeFilter:["inert"]});
    listen(document, "portfolio:language", () => queueMicrotask(relabel));
    attach();
    const dispose = () => {
      active?.dismiss(false);
      controller.abort();
      state.disconnect();
      ready.disconnect();
      previewSize?.disconnect();
      for (const {image, button, host} of items) {
        button.remove();
        host.removeAttribute("data-pv-frame");
        image.removeAttribute("data-pv-picture");
      }
    };
    scope?.cleanup(dispose);
    return dispose;
  }
  if (window.PORTFOLIO_PAGES?.register) window.PORTFOLIO_PAGES.register("portfolio-viewer", script, mount);
  else {
    let dispose = mount();
    document.addEventListener("portfolio:navigated", () => { dispose(); dispose = mount(); });
  }
})();
