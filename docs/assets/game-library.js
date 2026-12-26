"use strict";
(() => {
  const script = document.currentScript?.src;
  if (!script || window.PORTFOLIO_GAME_LIBRARY) return;
  window.PORTFOLIO_GAME_LIBRARY = true;
  const base = new URL("library/", script);
  const pageSize = 6;
  const translations = {
    "zh-HK": [
      "遊戲庫","遊戲","最近玩","Steam","工具及測試","上一頁","下一頁","上一款","下一款",
      "上一張圖","下一張圖","關閉","遊玩時數","使用時數","小時","查看 Steam 商店","遊戲官網",
      "圖庫暫時載入唔到，仍可瀏覽下方清單。","再試","載入緊圖片","圖片暫時載入唔到","插畫及截圖","封面","未有紀錄",
      "篩選遊戲","頁數","插畫","展開全部","收起"
    ],
    en: [
      "Game library","Games","Playing now","Steam","Tools & tests","Previous page","Next page","Previous title","Next title",
      "Previous image","Next image","Close","Time played","Time used","hours","View on Steam","Official website",
      "The gallery is unavailable. The list is still available below.","Retry","Loading image","Image unavailable","Artwork and screenshots","Cover","No record",
      "Filter library","Pages","Artwork","Show all","Collapse"
    ],
    "zh-CN": [
      "游戏库","游戏","最近玩","Steam","工具和测试","上一页","下一页","上一款","下一款",
      "上一张图","下一张图","关闭","游戏时长","使用时长","小时","查看 Steam 商店","游戏官网",
      "图库暂时无法加载，仍可浏览下方列表。","重试","正在加载图片","图片暂时无法加载","插画和截图","封面","暂无记录",
      "筛选游戏","页数","插画","展开全部","收起"
    ],
    ja: [
      "ゲームライブラリ","ゲーム","プレイ中","Steam","ツール・テスト","前のページ","次のページ","前の作品","次の作品",
      "前の画像","次の画像","閉じる","プレイ時間","使用時間","時間","Steam で見る","公式サイト",
      "ギャラリーを読み込めません。下の一覧は引き続きご覧いただけます。","再試行","画像を読み込み中","画像を読み込めません","イラストとスクリーンショット","表紙","記録なし",
      "表示を絞り込む","ページ","イラスト","すべて表示","折りたたむ"
    ],
    ko: [
      "게임 라이브러리","게임","최근 플레이","Steam","도구 및 테스트","이전 페이지","다음 페이지","이전 항목","다음 항목",
      "이전 이미지","다음 이미지","닫기","플레이 시간","사용 시간","시간","Steam에서 보기","공식 사이트",
      "이미지를 불러올 수 없습니다. 아래 목록을 확인해 주세요.","다시 시도","이미지 불러오는 중","이미지를 불러올 수 없습니다","일러스트 및 스크린샷","표지","기록 없음",
      "라이브러리 필터","페이지","일러스트","모두 보기","접기"
    ],
    th: [
      "คลังเกม","เกม","กำลังเล่น","Steam","เครื่องมือและทดสอบ","หน้าก่อนหน้า","หน้าถัดไป","รายการก่อนหน้า","รายการถัดไป",
      "ภาพก่อนหน้า","ภาพถัดไป","ปิด","เวลาเล่น","เวลาใช้งาน","ชั่วโมง","ดูบน Steam","เว็บไซต์ทางการ",
      "โหลดแกลเลอรีไม่ได้ ดูรายชื่อด้านล่างได้ตามปกติ","ลองอีกครั้ง","กำลังโหลดภาพ","โหลดภาพไม่ได้","ภาพประกอบและภาพหน้าจอ","ปก","ไม่มีข้อมูล",
      "กรองคลังเกม","หน้า","ภาพประกอบ","แสดงทั้งหมด","ย่อ"
    ],
    ru: [
      "Библиотека игр","Игры","Сейчас играю","Steam","Утилиты и тесты","Предыдущая страница","Следующая страница","Предыдущая игра","Следующая игра",
      "Предыдущее изображение","Следующее изображение","Закрыть","Время в игре","Время использования","ч","Открыть в Steam","Официальный сайт",
      "Не удалось открыть галерею. Список доступен ниже.","Повторить","Загрузка изображения","Изображение недоступно","Иллюстрации и снимки экрана","Обложка","Нет данных",
      "Фильтры библиотеки","Страницы","Иллюстрация","Показать все","Свернуть"
    ]
  };
  const shapes = {
    pad:"M8.3 5h7.4c2.6 0 3.8 2.3 4.5 4.7l1.6 6.1c.7 2.9-2.6 4.5-4.6 2.4L14.8 16H9.2l-2.4 2.2c-2 2.1-5.3.5-4.6-2.4l1.6-6.1C4.5 7.3 5.7 5 8.3 5ZM6.5 10.7h4m-2-2v4m7-1.1h.1m1.7-2h.1",
    prev:"m14.5 5-7 7 7 7", next:"m9.5 5 7 7-7 7", close:"M5.5 5.5l13 13m0-13-13 13",
    clock:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
    link:"M7 17 18 6M7 6h11v11",
    grid:"M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    collapse:"m5 15 7-7 7 7", retry:"M4 5v6h6M4 11a8.2 8.2 0 1 1 .8 5"
  };
  const wrap = (n, total) => (n % total + total) % total;
  const items = id => new URL(id + ".bin", base).href;
  function el(tag, name, text) {
    const node = document.createElement(tag);
    if (name) node.className = "gl-" + name;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function icon(kind) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", shapes[kind]);
    svg.append(path);
    return svg;
  }
  function button(name, label, action, glyph) {
    const b = el("button", name);
    b.type = "button";
    b.setAttribute("aria-label", label);
    if (glyph) b.append(icon(glyph));
    b.addEventListener("click", action);
    return b;
  }
  function picture(id, name, alt = "", retry = false) {
    const img = el("img", name);
    img.decoding = "async";
    img.draggable = false;
    img.alt = alt;
    img.src = items(id) + (retry ? "?retry=1" : "");
    return img;
  }
  function validate(data, profile) {
    if (data?.version !== 1 || !Array.isArray(data.entries) || !data.entries.length || data.entries.length > 300) return false;
    const safe = id => typeof id === "string" && /^[0-9a-f]{24}$/.test(id);
    if (!data.entries.every(game => safe(game.cover) && Array.isArray(game.art) && game.art.length >= 2 &&
      game.art.length <= 6 && game.art.every(safe) && ["games","apps","servers"].includes(game.kind) &&
      ["names","genre","summary","studio"].every(field => Object.keys(translations).every(code =>
        typeof game[field]?.[code] === "string" && game[field][code].trim())))) return false;
    // Preserve the original lists if a different publication has added, renamed
    // or removed an entry. The encrypted catalogue may arrive on another CDN edge.
    const original = profile.querySelector('[data-now-lang="zh-HK"]');
    if (!original) return false;
    const matches = (selector, values) => {
      const titles = Array.from(original.querySelectorAll(selector), item => item.textContent.trim()).sort();
      values.sort();
      return titles.length === values.length && titles.every((title,i) => title === values[i]);
    };
    return matches(".now-shelf li bdi", data.entries.map(game => game.steam).filter(Boolean)) &&
      matches(".now-play li bdi", data.entries.filter(game => game.playing).map(game => game.names["zh-HK"]));
  }

  // Let vertical scrolling and pinch zoom remain native. Capture only after a
  // horizontal drag is established, so a tap still belongs to the actual cover.
  function swipe(node, move, enabled, still) {
    let drag, suppress = 0;
    node.addEventListener("pointerdown", e => {
      if (!enabled() || !e.isPrimary || e.button !== 0 || e.target.closest(".gl-arrow,.gl-retry")) return;
      suppress = 0;
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, time:e.timeStamp, active:false};
    });
    node.addEventListener("pointermove", e => {
      if (e.pointerId !== drag?.id) return;
      const x = e.clientX - drag.x, y = e.clientY - drag.y;
      if (!drag.active) {
        if (Math.abs(y) > 9 && Math.abs(y) > Math.abs(x)) { drag = null; return; }
        if (Math.abs(x) < 9 || Math.abs(x) < 1.35 * Math.abs(y)) return;
        drag.active = true;
        try { node.setPointerCapture(e.pointerId); } catch {}
      }
      if (!still()) node.style.setProperty("--drag", Math.max(-52, Math.min(52, x * .45)) + "px");
    });
    function end(e) {
      // Touch starts with implicit capture on the child under the finger.
      // Its loss bubbles when the drag transfers to this container.
      if (drag?.id !== e.pointerId || (e.type === "lostpointercapture" && e.target !== node)) return;
      const start = drag;
      drag = null;
      node.style.removeProperty("--drag");
      if (!start.active || e.type !== "pointerup") return;
      suppress = performance.now() + 400;
      const dx = e.clientX - start.x;
      if (Math.abs(dx) >= Math.min(55, node.clientWidth * .14) ||
          (Math.abs(dx) > 22 && e.timeStamp - start.time < 310)) move(dx < 0 ? 1 : -1);
    }
    for (const type of ["pointerup","pointercancel","lostpointercapture"]) node.addEventListener(type, end);
    node.addEventListener("click", e => {
      if (e.detail && performance.now() < suppress) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
  }

  function mount(scope) {
    const {body, documentElement:html} = document;
    const main = document.querySelector("main#main");
    const profile = main?.querySelector("[data-profile-now]");
    if (!profile || body.dataset.page !== "about" || profile.hasAttribute("data-library") ||
        body.hasAttribute("data-protected-gate") || !window.HTMLDialogElement?.prototype.showModal) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const still = () => reduced.matches || body.classList.contains("motion-paused");
    const language = () => Object.hasOwn(translations, html.lang) ? html.lang : "zh-HK";
    let lang = language(), t = translations[lang], groups, list, page = 0, filter = 0, expanded = false;
    let disposed = false, request, modal;
    const controller = new AbortController();
    const on = (node, type, fn) => node.addEventListener(type, fn, {signal:controller.signal});
    const section = el("section", "library"), inner = el("div", "inner");
    section.id = "game-library";
    section.setAttribute("aria-labelledby", "gl-title");
    const heading = el("h2", "heading");
    heading.id = "gl-title";
    const head = el("div", "head"), tabs = el("div", "tabs");
    tabs.setAttribute("role","group");
    const grid = el("div", "grid"), pages = el("div", "pages"), footer = el("div", "footer");
    const more = button("more", "", event => {
      const from = page * pageSize;
      expanded = !expanded;
      page = 0;
      draw();
      if (!expanded) section.scrollIntoView({block:"start", behavior:"instant"});
      if (expanded && (from || !event.detail)) stepCard(from || pageSize, true);
      else more.focus({preventScroll:true});
    });
    const count = el("span", "count");
    count.setAttribute("role","status");
    count.setAttribute("aria-live","polite");
    count.setAttribute("aria-atomic","true");
    const back = button("arrow", "", () => turn(-1), "prev");
    const next = button("arrow", "", () => turn(1), "next");
    pages.append(back, count, next);
    footer.append(more, pages);
    head.append(heading, tabs);
    inner.append(head, grid, footer);
    section.append(inner);
    const notice = el("div","notice");
    notice.setAttribute("role","status");
    profile.before(notice);
    notice.hidden = true;
    profile.after(section);
    function loading() {
      profile.dataset.library = "loading";
      section.hidden = false;
      section.setAttribute("aria-busy","true");
      heading.replaceChildren(icon("pad"), t[0]);
      grid.replaceChildren(...Array.from({length:pageSize}, () => el("span","poster")));
      footer.hidden = true;
    }
    loading();

    function stepCard(i, focus) {
      const cards = grid.querySelectorAll(".gl-card");
      const place = expanded ? i : i - page * pageSize;
      if (!cards[place]) return;
      for (const b of cards) b.toggleAttribute("data-selected", b === cards[place]);
      if (focus) cards[place].focus();
    }
    function card(game, i) {
      const title = game.names[lang];
      const tile = button("card", title, () => {
        if (modal || main.inert || !main.isConnected || document.querySelector("dialog[open]")) return;
        stepCard(i);
        openGame(i);
      });
      tile.setAttribute("aria-haspopup","dialog");
      tile.addEventListener("focus", () => stepCard(i));
      tile.addEventListener("pointerenter", e => { if (e.pointerType === "mouse" && !modal) stepCard(i); });
      const holder = el("span","poster"), img = picture(game.cover, "cover");
      img.loading = expanded && i >= pageSize ? "lazy" : "eager";
      img.addEventListener("error", () => {
        img.hidden = true;
        holder.dataset.missing = "";
        if (!game.label) holder.append(el("span","nameplate",title));
      }, {once:true});
      holder.append(img);
      if (game.label) holder.append(el("span","nameplate", game.label));
      const caption = el("bdi", "name", title);
      if (title.includes("：")) {
        const split = title.indexOf("：") + 1;
        caption.replaceChildren(el("span","part",title.slice(0,split)),document.createElement("wbr"),title.slice(split));
      }
      caption.title = title;
      tile.append(holder, caption);
      return tile;
    }
    function draw(direction = 0) {
      const first = expanded ? 0 : page * pageSize;
      const visible = list.slice(first, expanded ? list.length : first + pageSize);
      grid.replaceChildren(...visible.map((game,i) => card(game, i + first)));
      stepCard(first);
      const total = Math.ceil(list.length / pageSize);
      more.hidden = total <= 1;
      pages.hidden = expanded || total <= 1;
      footer.hidden = total <= 1;
      more.setAttribute("aria-expanded",String(expanded));
      more.setAttribute("aria-label",t[expanded ? 28 : 27]);
      more.replaceChildren(icon(expanded ? "collapse" : "grid"), t[expanded ? 28 : 27]);
      count.textContent = (page + 1) + " / " + total;
      count.setAttribute("aria-label", t[25] + " " + count.textContent);
      if (!still() && direction) grid.animate([
        {opacity:.6, transform:"translateX(" + direction * 18 + "px)"}, {opacity:1,transform:"none"}
      ], {duration:190,easing:"ease-out"});
    }
    function turn(direction) {
      if (expanded || list.length <= pageSize) return;
      page = wrap(page + direction, Math.ceil(list.length / pageSize));
      draw(direction);
    }
    function choose(index, keep = false) {
      filter = index;
      if (!keep) { expanded = false; page = 0; }
      list = groups[index];
      [...tabs.children].forEach((tab,k) => tab.setAttribute("aria-pressed", String(k === filter)));
      draw();
    }
    function render() {
      section.removeAttribute("aria-busy");
      section.lang = lang;
      heading.replaceChildren(icon("pad"), t[0]);
      tabs.setAttribute("aria-label", t[24]);
      tabs.replaceChildren(...groups.map((bucket,k) => {
        const label = t[k+1];
        const tab = button("tab", label + " " + bucket.length, () => { if (filter !== k) choose(k); });
        tab.append(label, el("span","total",bucket.length));
        tab.hidden = !bucket.length;
        return tab;
      }));
      back.setAttribute("aria-label", t[5]);
      next.setAttribute("aria-label", t[6]);
      choose(filter, true);
      profile.dataset.library = "ready";
      section.hidden = false;
      notice.hidden = true;
    }
    swipe(grid, turn, () => !modal && !expanded && list?.length > pageSize, still);
    on(grid,"keydown", e => {
      if (modal || e.altKey || e.ctrlKey || e.metaKey) return;
      const index = [...grid.children].indexOf(e.target);
      if (index < 0) return;
      const cols = [...grid.children].filter(node => node.offsetTop === grid.firstChild.offsetTop).length;
      const start = expanded ? 0 : page * pageSize;
      const delta = {ArrowRight:1, ArrowLeft:-1, ArrowUp:-cols, ArrowDown:cols, PageUp:-pageSize, PageDown:pageSize};
      const dest = e.key === "Home" ? 0 : e.key === "End" ? list.length-1 : start + index + delta[e.key];
      if (!Number.isFinite(dest)) return;
      e.preventDefault();
      const target = Math.max(0, Math.min(list.length - 1, dest));
      if (!expanded && Math.floor(target / pageSize) !== page) {
        page = Math.floor(target / pageSize);
        draw(target > start ? 1 : -1);
      }
      stepCard(target, true);
    });

    function openGame(index) {
      let game, imageIndex = 0, closing = false, flip, motion = [], turnId = 0;
      const dialog = el("dialog", "dialog"), sheet = el("div", "sheet");
      dialog.id = "gl-detail";
      dialog.lang = lang;
      dialog.setAttribute("aria-labelledby", "gl-name");
      const top = el("div", "top");
      const label = el("span","label", t[0]);
      label.prepend(icon("pad"));
      const x = button("close", t[11], () => dismiss(true), "close");
      x.autofocus = true;
      const number = el("span","number");
      const prior = button("switch", t[7], () => change(-1), "prev");
      const after = button("switch", t[8], () => change(1), "next");
      const pager = el("div","pager");
      pager.append(prior,number,after);
      pager.hidden = list.length < 2;
      top.append(label,pager,x);

      const content = el("div", "content"), media = el("div", "media");
      const stage = el("div", "stage"), art = el("div","art"), thumbs = el("div", "thumbs");
      media.setAttribute("role","group");
      media.setAttribute("aria-label", t[21]);
      const prevArt = button("arrow", t[9], () => slide(-1), "prev");
      const nextArt = button("arrow", t[10], () => slide(1), "next");
      prior.setAttribute("aria-keyshortcuts","PageUp");
      after.setAttribute("aria-keyshortcuts","PageDown");
      prevArt.setAttribute("aria-keyshortcuts","ArrowLeft");
      nextArt.setAttribute("aria-keyshortcuts","ArrowRight");
      const status = el("div", "image-status"), info = el("span","image-count");
      info.setAttribute("aria-live","polite");
      info.setAttribute("aria-atomic","true");
      const credit = el("span","credit");
      stage.append(art, status, prevArt, nextArt, info);
      status.setAttribute("role","status");
      media.append(stage,thumbs,credit);
      const text = el("div","copy"), genre = el("p","genre"), title = el("h2","title"), studio = el("p","studio");
      title.id = "gl-name";
      title.setAttribute("aria-live","polite");
      const summary = el("p","summary"), time = el("div","time"), link = el("a","store");
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.referrerPolicy = "no-referrer";
      text.append(genre,title,studio,summary,time,link);
      content.append(media,text);
      sheet.append(top,content);
      dialog.append(sheet);

      function showImage(k, direction = 0, retrying = false) {
        const id = ++turnId;
        imageIndex = wrap(k, game.art.length);
        const caption = game.names[lang] + " · " + t[21] + " " + (imageIndex+1);
        const img = picture(game.art[imageIndex], "image", caption, retrying);
        status.hidden = true;
        status.textContent = t[19];
        info.textContent = (imageIndex + 1) + " / " + game.art.length;
        credit.textContent = game.credits?.[imageIndex] ? t[26] + " · " + game.credits[imageIndex] : "";
        credit.hidden = !credit.textContent;
        [...thumbs.children].forEach((thumb,j) => thumb.setAttribute("aria-pressed", String(j===imageIndex)));
        const old = art.lastElementChild;
        img.onload = () => {
          if (id !== turnId) return;
          status.hidden = true;
          art.replaceChildren(img);
          if (retrying) thumbs.children[imageIndex].replaceChildren(img.cloneNode());
          if (direction && !still()) img.animate([
            {opacity:.62, transform:"translateX(" + direction * 12 + "%)"}, {opacity:1, transform:"none"}
          ], {duration:235, easing:"cubic-bezier(.2,.76,.25,1)"});
        };
        img.onerror = () => {
          if (id !== turnId) return;
          const retry = button("retry", t[18], () => {
            nextArt.focus({preventScroll:true});
            showImage(imageIndex, 0, true);
          }, "retry");
          retry.append(t[18]);
          art.replaceChildren();
          status.replaceChildren(el("span", "error", t[20]), retry);
          status.hidden = false;
        };
        if (!old || !direction) art.replaceChildren();
        setTimeout(() => {
          if (id === turnId && !img.complete) status.hidden = false;
        }, 210);
      }
      function slide(direction) {
        if (!closing) { finishMotion(); showImage(imageIndex + direction, direction); }
      }
      function populate() {
        game = list[index];
        number.textContent = (index+1) + " / " + list.length;
        title.textContent = game.names[lang];
        genre.textContent = game.genre[lang];
        const secondary = game.steam && game.steam.includes("[") ? game.steam :
          game.names.en !== title.textContent ? game.names.en : "";
        studio.textContent = [secondary, game.studio[lang]].filter(Boolean).join("  ·  ");
        summary.textContent = game.summary[lang];
        const duration = el("strong","duration");
        if (Number.isFinite(game.minutes) && game.minutes >= 0) {
          const n = new Intl.NumberFormat(lang, {maximumFractionDigits:1}).format(game.minutes / 60);
          duration.textContent = n + " " + t[14];
        } else {
          duration.textContent = "-";
          duration.title = t[23];
          duration.setAttribute("aria-hidden","true");
        }
        time.replaceChildren(icon("clock"),el("span","time-label",game.kind === "apps" ? t[13] : t[12]),duration);
        if (duration.hasAttribute("aria-hidden")) time.append(el("span","sr", t[23]));
        link.hidden = true;
        try {
          const url = new URL(game.store);
          if (url.protocol === "https:" && !url.username && !url.password) {
            link.href = url.href;
            link.replaceChildren(url.hostname === "store.steampowered.com" ? t[15] : t[16], icon("link"));
            link.hidden = false;
          }
        } catch {}
        thumbs.replaceChildren(...game.art.map((id,k) => {
          const thumb = button("thumb", t[21] + " " + (k+1), () => {
            if (k !== imageIndex && !closing) { finishMotion(); showImage(k, Math.sign(k-imageIndex)); }
          });
          const preview = picture(id, "preview");
          preview.onerror = () => { thumb.replaceChildren(String(k+1)); };
          thumb.append(preview);
          return thumb;
        }));
        showImage(0);
        dialog.scrollTop = 0;
      }
      function change(direction) {
        if (closing || list.length < 2) return;
        finishMotion();
        index = wrap(index+direction, list.length);
        if (!expanded && page !== Math.floor(index / pageSize)) {
          page = Math.floor(index / pageSize);
          draw();
        }
        stepCard(index);
        populate();
        if (!still()) content.animate([
          {opacity:.45,transform:"translateX(" + direction * 14 + "px)"}, {opacity:1,transform:"none"}
        ], {duration:210,easing:"ease-out"});
      }

      function finishMotion() {
        for (const animation of motion) animation.cancel();
        motion = [];
        flip?.remove();
        flip = null;
        stage.style.visibility = "";
      }
      // The two real faces travel between the selected cover and the artwork.
      // Match each aspect ratio while the card is edge-on, avoiding a stretched
      // cover during flight. Only transform and opacity are animated.
      function fly(out, done) {
        finishMotion();
        const card = grid.querySelector("[data-selected] .gl-poster");
        if (!card || still() || !dialog.animate || dialog.scrollTop > 5) return done();
        const from = card.getBoundingClientRect(), to = stage.getBoundingClientRect();
        if (!from.width || !to.width || from.bottom < 0 || from.top > innerHeight) return done();
        const dx = from.left + from.width / 2 - to.left - to.width / 2;
        const dy = from.top + from.height / 2 - to.top - to.height / 2;
        const sx = from.width / to.width, sy = from.height / to.height;
        const ghost = flip = el("div","flight"), rotor = el("div","rotor");
        ghost.setAttribute("aria-hidden","true");
        Object.assign(ghost.style, {left:to.left + "px",top:to.top + "px",width:to.width + "px",height:to.height + "px"});
        const front = card.cloneNode(true), reverse = el("div","reverse");
        reverse.append(picture(game.art[imageIndex],"back-image"));
        rotor.append(front,reverse);
        ghost.append(rotor);
        dialog.append(ghost);
        stage.style.visibility = "hidden";
        const duration = out ? 300 : 465;
        const opts = {duration,fill:"both",direction:out ? "reverse" : "normal"};
        const transform = (f,w,h) => "translate3d(" + dx*f + "px," + dy*f + "px,0) scale(" + w + "," + h + ")";
        const move = ghost.animate([
          {transform:transform(1,sx,sy),easing:"ease-in"},
          {transform:transform(.55,sx*1.14,sy*1.14),offset:.42},
          {transform:transform(.46,.77,.77),offset:.48,easing:"cubic-bezier(.13,.74,.12,1)"},
          {transform:transform(0,1,1)}
        ],opts);
        const spin = rotor.animate([
          {transform:"rotateY(0deg)",easing:"cubic-bezier(.4,.04,.54,.64)"},
          {transform:"rotateY(-90deg)",offset:.45,easing:"cubic-bezier(.19,.68,.2,1)"},
          {transform:"rotateY(-180deg)"}
        ],opts);
        const fade = sheet.animate([{opacity:0},{opacity:0,offset:.18},{opacity:1,offset:.84},{opacity:1}],opts);
        motion = [move,spin,fade];
        spin.onfinish = () => { if (flip === ghost) { finishMotion(); done(); } };
      }

      function close(restore) {
        if (modal?.dialog !== dialog) return;
        ++turnId;
        finishMotion();
        modal = null;
        html.classList.remove("gl-viewing");
        if (dialog.open) dialog.close();
        dialog.remove();
        if (restore && section.isConnected && !main.inert) {
          // Native dialog close focuses the original launcher first. The reader
          // may have browsed to another title while the dialog was open.
          stepCard(index);
          const target = grid.querySelector("[data-selected]");
          target?.focus({preventScroll:true});
          const rect = target?.getBoundingClientRect();
          if (rect && (rect.top < 85 || rect.bottom > innerHeight)) {
            target.scrollIntoView({behavior:"instant",block:"center"});
          }
        }
      }
      function dismiss(animate) {
        if (!animate) return close(false);
        if (closing) return;
        closing = true;
        fly(true, () => close(true));
      }
      modal = {dialog, dismiss, settle:() => closing ? close(true) : finishMotion()};
      swipe(stage, slide, () => !closing, still);
      dialog.addEventListener("keydown", e => {
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        const dir = {ArrowLeft:-1,ArrowRight:1,PageUp:-1,PageDown:1}[e.key];
        if (!dir) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key.startsWith("Page")) change(dir);
        else {
          const follow = thumbs.contains(document.activeElement);
          slide(dir);
          if (follow) thumbs.children[imageIndex].focus({preventScroll:true});
        }
      });
      dialog.addEventListener("click", e => { if (e.target === dialog) dismiss(true); });
      dialog.addEventListener("cancel", e => { e.preventDefault(); dismiss(true); });
      dialog.addEventListener("close", () => close(false));
      populate();
      body.append(dialog);
      html.classList.add("gl-viewing");
      dialog.showModal();
      fly(false, () => {});
    }

    function fallback() {
      notice.hidden = false;
      notice.lang = lang;
      const retry = button("retry", t[18], () => load(true), "retry");
      retry.append(t[18]);
      notice.replaceChildren(el("span","error", t[17]), retry);
    }
    async function load(retrying = false) {
      const attempt = request = new AbortController();
      const stop = setTimeout(() => attempt.abort(), 18000);
      if (retrying) {
        notice.querySelector("button").disabled = true;
        loading();
      }
      try {
        const res = await fetch(items("catalog"), {cache:"no-store",signal:attempt.signal,credentials:"omit"});
        if (!res.ok || !res.headers.get("content-type")?.startsWith("application/json")) throw new Error();
        const data = await res.json();
        if (disposed || !profile.isConnected || request !== attempt) return;
        if (!validate(data,profile)) throw new Error();
        const all = data.entries;
        groups = [
          all.filter(game => game.kind === "games"), all.filter(game => game.playing),
          all.filter(game => game.steam), all.filter(game => game.kind !== "games")
        ];
        if (!groups[0].length) throw new Error();
        render();
        if (retrying) tabs.firstChild.focus();
      } catch {
        if (!disposed && profile.isConnected && request === attempt) {
          profile.dataset.library = "error";
          section.hidden = true;
          groups = null;
          fallback();
          if (retrying) notice.querySelector("button").focus();
        }
      } finally { clearTimeout(stop); }
    }
    const locale = new MutationObserver(() => {
      if (lang === language()) return;
      modal?.dismiss(false);
      lang = language();
      t = translations[lang];
      if (groups) render();
      else if (!notice.hidden) fallback();
      else loading();
    });
    locale.observe(html,{attributes:true,attributeFilter:["lang"]});
    on(document,"portfolio:navigation-start", () => modal?.dismiss(false));
    on(window,"pagehide", () => modal?.dismiss(false));
    on(window,"resize", () => modal?.settle());
    on(document,"portfolio:motion", () => { if (still()) modal?.settle(); });
    on(reduced,"change", () => { if (still()) modal?.settle(); });
    scope.cleanup(() => {
      disposed = true;
      request?.abort();
      controller.abort();
      locale.disconnect();
      modal?.dismiss(false);
      section.remove();
      notice.remove();
      delete profile.dataset.library;
    });
    load();
  }
  if (window.PORTFOLIO_PAGES?.register) {
    window.PORTFOLIO_PAGES.register("game-library", script, mount);
  } else {
    // Direct documents from older site builds may have no chapter router.
    let dispose;
    const connect = () => {
      dispose?.();
      dispose = null;
      mount({cleanup(fn) { dispose = fn; }});
    };
    connect();
    document.addEventListener("portfolio:navigated", connect);
  }
})();
