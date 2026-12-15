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
  const previewOnly = {
    "zh-HK":"暫時只睇到預覽圖。", en:"Only a preview is available.", "zh-CN":"暂时只能显示预览图。",
    ja:"プレビューのみ表示できます。", ko:"미리보기만 표시할 수 있습니다.",
    th:"แสดงได้เฉพาะภาพตัวอย่าง", ru:"Доступно только превью."
  };
  const overviewText = {
    "zh-HK":["圖片總覽","返回原圖","用方向鍵揀圖，按 Enter 查看，按 Esc 返回原圖。"],
    en:["Image overview","Back to image","Use the arrow keys to browse, Enter to view and Escape to return to the image."],
    "zh-CN":["图片总览","返回原图","用方向键选择图片，按 Enter 查看，按 Esc 返回原图。"],
    ja:["画像一覧","画像に戻る","矢印キーで選び、Enter で表示します。Esc で元の画像に戻ります。"],
    ko:["이미지 목록","이미지로 돌아가기","방향키로 선택하고 Enter로 엽니다. Esc를 누르면 원래 이미지로 돌아갑니다."],
    th:["ภาพทั้งหมด","กลับไปที่ภาพ","ใช้ปุ่มลูกศรเลือกภาพ กด Enter เพื่อดูภาพ หรือกด Esc เพื่อกลับไปที่ภาพเดิม"],
    ru:["Все изображения","Вернуться к изображению","Выберите изображение стрелками и нажмите Enter, чтобы открыть его. Нажмите Esc, чтобы вернуться."],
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
      if (url.origin === base.origin && url.pathname.startsWith(base.pathname)) return originals.get(url.href) || url.href;
      if (/^data:image\//i.test(source)) return url.href;
    } catch { /* An invalid image should not interrupt browsing. */ }
    return null;
  }
  // Only these public references have separate low-bandwidth previews.
  // Never derive a URL from a private filename or a visitor's query string.
  const previewSources = new Map([
    "cosplay-raiden-costume.webp", "cosplay-keqing-prop.webp", "drone-components.jpg", "tello-classroom.jpg"
  ].map(file => {
    const original = new URL("assets/references/" + file, base);
    return [original.href, new URL("preview-" + file.split(".")[0] + ".webp", original).href];
  }));
  const originals = new Map([...previewSources].map(([full, small]) => [small, full]));
  const iconPaths = {
    close:"M6 6l12 12M18 6 6 18", prev:"M15 5l-7 7 7 7", next:"M9 5l7 7-7 7",
    back:"M20 12H4m7-7-7 7 7 7", overview:"M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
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
              swiped = false;
              if (event.pointerType === "touch" && area.hasAttribute("data-ref-page-zoom")) return;
              drag = {id:event.pointerId, x:event.clientX, y:event.clientY};
              image.setPointerCapture(event.pointerId);
            });
            listen(image, "touchstart", event => {
              if (event.touches.length > 1) { drag = null; swiped = true; }
            }, {passive:true});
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
        '<div class="pv-head"><button type="button" data-pv="back" hidden></button>' +
        '<h2 id="pv-heading"></h2><div class="pv-head-actions">' +
        '<button type="button" data-pv="info" aria-controls="pv-details" aria-expanded="true"></button>' +
        '<button type="button" data-pv="close" autofocus></button></div></div>' +
        '<div class="pv-plane"><img class="pv-image" draggable="false" alt="">' +
        '<div class="pv-fallback"><p class="pv-message" id="pv-message" role="status"></p></div></div>' +
        '<div id="pv-details" tabindex="0"><p class="pv-caption"></p><p class="pv-attribution"></p></div>' +
        '<div class="pv-tools"><div class="pv-browse"><button type="button" data-pv="prev"></button>' +
        '<button type="button" data-pv="overview" aria-controls="pv-board"></button><button type="button" data-pv="next"></button></div>' +
        '<button type="button" data-pv="retry" aria-describedby="pv-message" hidden></button>' +
        '<div class="pv-zoom"><button type="button" data-pv="minus"></button><button type="button" data-pv="reset"></button>' +
        '<button type="button" data-pv="plus"></button></div></div>' +
        '<div id="pv-board" class="pv-board" hidden><div class="pv-tiles"></div></div><p id="pv-instructions"></p>';
      const find = selector => dialog.querySelector(selector);
      const controls = Object.fromEntries([...dialog.querySelectorAll("button")].map(button => [button.dataset.pv, button]));
      for (const [action, path] of Object.entries(iconPaths)) {
        controls[action].innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';
      }
      const plane = find(".pv-plane"), picture = find(".pv-image"), details = find("#pv-details");
      const board = find("#pv-board"), tiles = find(".pv-tiles"), tools = find(".pv-tools");
      const message = find(".pv-message"), zoomTools = find(".pv-zoom"), count = document.createElement("span");
      const sample = new Image();
      sample.className = "pv-preview";
      sample.draggable = false;
      count.className = "pv-count";
      count.setAttribute("aria-live", "polite");
      count.setAttribute("aria-atomic", "true");
      controls.overview.append(count);
      const pointers = new Map();
      const session = new AbortController();
      const on = (node, name, fn, options = {}) => node.addEventListener(name, fn, {...options, signal:session.signal});

      const credits = [...main.querySelectorAll("[data-ref-file]")];
      function creditFor(image) {
        if (!credits.length) return "";
        const source = imageURL(image);
        return credits.find(n => source?.endsWith("/" + n.dataset.refFile))?.dataset.refAttribution || "";
      }
      function refresh() {
        const item = batch[index], data = content(item), copy = words();
        const [title, back, instructions] = overviewText[locale()];
        find("#pv-heading").textContent = board.hidden ? data.title : title;
        find("#pv-instructions").textContent = board.hidden ? copy[9] : instructions;
        find(".pv-caption").textContent = data.note;
        const attribution = find(".pv-attribution");
        attribution.textContent = creditFor(item.image);
        attribution.hidden = !attribution.textContent;
        sample.alt = picture.alt = item.image.alt || data.title;
        showStatus();
        controls.retry.textContent = retry[locale()];
        const position = (index + 1) + " / " + batch.length;
        if (count.textContent !== position) count.textContent = position;
        controls.overview.title = title;
        controls.overview.setAttribute("aria-label", title + " · " + position);
        controls.back.title = back;
        controls.back.setAttribute("aria-label", back);
        find(".pv-browse").hidden = batch.length < 2;
        const names = {close:1, prev:2, next:3, minus:4, plus:5, reset:6, info:7};
        for (const [action, label] of Object.entries(names)) {
          const button = controls[action];
          button.title = copy[label];
          button.setAttribute("aria-label", copy[label]);
        }
        controls.info.hidden = !board.hidden || (!data.note && attribution.hidden);
        details.hidden = controls.info.hidden || controls.info.getAttribute("aria-expanded") === "false";
        if (!board.hidden) {
          batch.forEach((entry, i) => {
            const tile = tiles.children[i];
            const name = content(entry).title;
            tile.querySelector(".pv-name").textContent = entry.slide ? name.replace(/^\d+\s*\/\s*/u, "") : name;
            tile.querySelector(".pv-credit").textContent = creditFor(entry.image);
          });
        }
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
      // Keep the requested crop separate from the offset that currently
      // fits. A narrow screen can temporarily force one axis to centre.
      let crop = null;
      function redraw({input = false, continuous = false} = {}) {
        if (closed || !board.hidden) return;
        const width = plane.clientWidth, height = plane.clientHeight;
        if (!width || !height) return;
        const w = picture.naturalWidth || width, h = picture.naturalHeight || height;
        const fit = Math.min(width / w, height / h);
        if (!input && crop) {
          const ratio = fit / crop.fit;
          x = crop.x * ratio;
          y = crop.y * ratio;
        }
        x = clamp(x, Math.max(0, (w * fit * scale - width) / 2));
        y = clamp(y, Math.max(0, (h * fit * scale - height) / 2));
        if (input) crop = scale > 1 ? {x, y, fit} : null;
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
        redraw({input:true, continuous});
      }
      const requested = new Set();
      function remember(thumb) {
        if (!thumb || (thumb.complete && !thumb.naturalWidth)) return;
        // Keep an in-flight thumbnail usable when the visitor selects its
        // tile before the network response arrives.
        const small = thumb.currentSrc || thumb.src;
        if (originals.has(small)) requested.add(small);
      }
      function showStatus() {
        const ready = sample.isConnected && sample.complete && sample.naturalWidth;
        const status = controls.retry.hidden ? "" : ready ? previewOnly[locale()] : words()[8];
        if (message.textContent !== status) message.textContent = status;
      }
      function showPreview(source) {
        const small = previewSources.get(source);
        if (requested.has(small)) {
          if (sample.src !== small) sample.src = small;
          if (!sample.parentNode) plane.prepend(sample);
        } else {
          // Clear the source while attached. Chromium can retain a detached
          // preview if its image request is reset after removal.
          sample.removeAttribute("src");
          sample.remove();
        }
      }
      on(sample, "load", showStatus);
      on(sample, "error", () => {
        if (!sample.hasAttribute("src") || !sample.complete || sample.naturalWidth) return;
        requested.delete(sample.src);
        showPreview(null);
        showStatus();
      });
      function finishImage(success) {
        if (success) showPreview(null);
        picture.hidden = !success;
        controls.retry.hidden = success;
        if (!success && zoomTools.contains(document.activeElement)) controls.retry.focus({preventScroll:true});
        zoomTools.hidden = !success;
        plane.removeAttribute("aria-busy");
        showStatus();
        redraw();
      }
      function display(i) {
        const next = (i + batch.length) % batch.length;
        const image = batch[next].image;
        index = next;
        pointers.clear(); gesture = null;
        x = y = 0; scale = 1; crop = null;
        const source = imageURL(image);
        if (references && previewSources.has(source)) {
          remember(image);
          if (batch[next].slide) remember(main.querySelector('[data-ref-photo-select="' + next + '"] img'));
        }
        details.scrollTop = 0;
        if (document.activeElement === controls.retry) controls.close.focus({preventScroll:true});
        controls.retry.hidden = true;
        zoomTools.hidden = false;
        picture.hidden = true;
        plane.setAttribute("aria-busy", "true");
        showPreview(source);
        refresh();
        // Use only the image already selected by this site. No third-party
        // viewer, content export, object URL or history entry is needed.
        if (source) {
          picture.src = source;
          if (picture.complete && picture.naturalWidth) finishImage(true);
          else redraw();
          return;
        }
        picture.removeAttribute("src");
        finishImage(false);
      }
      function showOverview() {
        if (!board.hidden || batch.length < 2 || blocked()) return;
        if (pending !== null) redraw();
        pointers.clear(); gesture = null;
        const list = document.createDocumentFragment();
        batch.forEach(({image}, i) => {
          const tile = document.createElement("button");
          tile.type = "button";
          tile.className = "pv-tile";
          tile.dataset.index = i;
          if (i === index) tile.setAttribute("aria-current", "true");
          tile.innerHTML = '<span class="pv-thumb"></span><span class="pv-summary">' +
            '<span class="pv-number"></span><span class="pv-name"></span><span class="pv-credit"></span></span>';
          const number = String(i + 1).padStart(2, "0");
          const thumb = tile.querySelector(".pv-thumb");
          thumb.setAttribute("aria-hidden", "true");
          thumb.dataset.number = number;
          tile.querySelector(".pv-number").textContent = number;
          // An index must work without fetching the rest of a chapter.
          // Keep a numbered entry even for a deferred or unavailable image.
          const ready = i === index && !picture.hidden ? picture : image;
          const source = ready.complete && ready.naturalWidth ?
            (originals.has(ready.currentSrc) ? ready.currentSrc : imageURL(ready)) :
            references && previewSources.get(imageURL(image));
          if (source) {
            const thumbnail = new Image();
            thumbnail.alt = "";
            thumbnail.draggable = false;
            thumbnail.decoding = "async";
            thumbnail.fetchPriority = "low";
            if (batch.length > 4) thumbnail.loading = "lazy";
            thumbnail.src = source;
            thumb.append(thumbnail);
          }
          list.append(tile);
        });
        tiles.style.setProperty("--pv-columns", Math.min(batch.length, 4));
        tiles.replaceChildren(list);
        controls.back.hidden = board.hidden = false;
        plane.hidden = tools.hidden = true;
        dialog.setAttribute("data-overview", "");
        refresh();
        board.scrollTop = 0;
        tiles.children[index].focus();
      }
      function leaveOverview(next = index) {
        if (board.hidden) return;
        controls.back.hidden = board.hidden = true;
        plane.hidden = tools.hidden = false;
        dialog.removeAttribute("data-overview");
        tiles.querySelectorAll("img").forEach(remember);
        // Browsing the index or selecting the current plate keeps its crop.
        if (next === index) { refresh(); redraw(); }
        else display(next);
        tiles.replaceChildren();
        controls.overview.focus({preventScroll:true});
      }
      function escape() {
        if (!board.hidden) leaveOverview();
        else dismiss();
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
          // On WebKit a newly revealed slide can still have no layout
          // when its button first receives focus. Check that it is visible.
          const button = (origin.slide ? chosen : origin).button;
          if (button.getClientRects().length) button.focus({preventScroll:true});
        }
      }
      // A row of thumbnails can turn into a long list on rotation. Keep
      // keyboard focus in view without moving the page or changing the photo.
      let followTile = true;
      function revealTile() {
        const tile = document.activeElement;
        if (!followTile || tile?.parentElement !== tiles) return;
        const box = board.getBoundingClientRect(), row = tile.getBoundingClientRect();
        const inset = parseFloat(getComputedStyle(board).paddingTop) || 0;
        const top = box.top + inset, bottom = box.bottom - inset;
        const delta = row.height > bottom - top || row.top < top ? row.top - top :
          Math.max(0, row.bottom - bottom);
        if (Math.abs(delta) > .5) board.scrollTop += delta;
      }
      function fitView() {
        if (closed) return;
        if (board.hidden) redraw();
        else revealTile();
      }
      const size = typeof ResizeObserver === "function" ? new ResizeObserver(fitView) : null;
      on(tiles, "focusin", () => { followTile = true; });
      // A reader may be scrolling away from the focused item deliberately.
      on(board, "wheel", () => { followTile = false; }, {passive:true});
      on(board, "pointerdown", () => { followTile = false; });
      on(picture, "load", () => finishImage(true));
      on(picture, "error", () => finishImage(false));
      on(controls.retry, "click", () => display(index));
      on(dialog, "cancel", event => { event.preventDefault(); escape(); });
      on(dialog, "close", () => dismiss());
      on(controls.close, "click", () => dismiss());
      on(controls.info, "click", () => {
        controls.info.setAttribute("aria-expanded", String(details.hidden));
        details.hidden = !details.hidden;
        redraw();
      });
      on(controls.prev, "click", () => display(index - 1));
      on(controls.next, "click", () => display(index + 1));
      on(controls.overview, "click", showOverview);
      on(controls.back, "click", () => leaveOverview());
      on(tiles, "click", event => {
        const tile = event.target.closest(".pv-tile");
        if (tile) leaveOverview(Number(tile.dataset.index));
      });
      on(tiles, "error", event => {
        if (event.target.matches("img")) event.target.remove();
      }, {capture:true});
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
        if (key === "Escape") escape();
        else if (!board.hidden) {
          if (key === "PageUp" || key === "PageDown") { followTile = false; return; }
          const tile = event.target.closest(".pv-tile");
          if (!tile || !["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End"].includes(key)) return;
          const current = Number(tile.dataset.index), last = batch.length - 1;
          const first = tiles.firstElementChild;
          const columns = [...tiles.children].findIndex(n => n.offsetTop !== first.offsetTop);
          const step = columns < 0 ? batch.length : columns;
          const target = {Home:0, End:last, ArrowLeft:current - 1, ArrowRight:current + 1,
            ArrowUp:current - step, ArrowDown:current + step};
          followTile = true;
          tiles.children[Math.max(0, Math.min(last, target[key]))].focus({preventScroll:true});
          revealTile();
        }
        else if (key === "+" || key === "=") zoom(scale + .5);
        else if (key === "-" || key === "_") zoom(scale - .5);
        else if (key === "0") zoom(1);
        else if (key === "Home" || key === "End") display(key === "Home" ? 0 : batch.length - 1);
        else if (scale > 1 && key.startsWith("Arrow")) {
          if (key === "ArrowLeft") x += 60;
          if (key === "ArrowRight") x -= 60;
          if (key === "ArrowUp") y += 60;
          if (key === "ArrowDown") y -= 60;
          redraw({input:true});
        } else if (batch.length > 1 && (key === "ArrowLeft" || key === "ArrowRight")) {
          display(index + (key === "ArrowRight" ? 1 : -1));
        } else return;
        event.preventDefault();
        event.stopPropagation();
      });

      // All offsets are measured from the centre of the visible image plane.
      // Preserve the point under the fingers while their midpoint also moves.
      function point(event, box = plane.getBoundingClientRect()) {
        return {x:event.clientX - box.left - box.width / 2, y:event.clientY - box.top - box.height / 2};
      }
      // Rotation can leave a drag or pinch captured in the old coordinate
      // system. Ignore its tail, including a release that looks like a tap.
      let dragBox;
      function pointerPoint(event) {
        const box = plane.getBoundingClientRect();
        if (!pointers.size) dragBox = box;
        else if (box.width !== dragBox.width || box.height !== dragBox.height ||
                 box.left !== dragBox.left || box.top !== dragBox.top) {
          pointers.clear();
          gesture = null;
          return null;
        }
        return point(event, box);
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
        const at = pointerPoint(event);
        if (!at) return;
        plane.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, at);
        gesture = {...fingers(), x, y, scale, moved:false};
      });
      on(plane, "pointermove", event => {
        if (!pointers.has(event.pointerId) || !gesture) return;
        const at = pointerPoint(event);
        if (!at) return;
        pointers.set(event.pointerId, at);
        const {focus, distance} = fingers();
        if (distance && gesture.distance) {
          gesture.moved = true;
          zoom(gesture.scale * distance / gesture.distance, focus, gesture, true);
        } else {
          const dx = focus.x - gesture.focus.x, dy = focus.y - gesture.focus.y;
          if (Math.hypot(dx, dy) > 6) gesture.moved = true;
          if (gesture.moved && scale > 1) { x = gesture.x + dx; y = gesture.y + dy; redraw({input:true, continuous:true}); }
        }
      });
      function finish(event) {
        if (!pointers.has(event.pointerId) || !gesture) return;
        const focus = pointerPoint(event);
        if (!focus) return;
        pointers.delete(event.pointerId);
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
        const dx = focus.x - start.focus.x, dy = focus.y - start.focus.y;
        if (!start.moved && Math.hypot(dx, dy) < 8) zoom(scale === 1 ? 2 : 1, focus);
        else if (scale === 1 && batch.length > 1 && Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          display(index + (dx < 0 ? 1 : -1));
        }
      }
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) on(plane, type, finish);
      // Page zoom and the viewer's own image zoom are independent. Position
      // the modal before autofocus can pan to a control outside the screen.
      const viewport = window.visualViewport;
      function fitViewport() {
        const magnified = viewport.scale > 1.01;
        dialog.toggleAttribute("data-zoomed", magnified);
        if (!magnified) return;
        dialog.style.setProperty("--pv-left", viewport.offsetLeft + "px");
        dialog.style.setProperty("--pv-top", viewport.offsetTop + "px");
        dialog.style.setProperty("--pv-width", viewport.width + "px");
        dialog.style.setProperty("--pv-height", viewport.height + "px");
        dialog.style.setProperty("--pv-scale", viewport.scale);
      }
      if (viewport) {
        fitViewport();
        on(viewport, "resize", fitViewport);
        on(viewport, "scroll", fitViewport);
      }
      on(window, "resize", fitView);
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
        size?.observe(board);
        size?.observe(tiles);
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
