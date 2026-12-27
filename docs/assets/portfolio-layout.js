"use strict";

// The existing router owns page changes and the lifetime of each chapter.
// Reading sections share one continuous chapter. A small set of dedicated
// tools and project details use the same bookmarkable fragments as before.
(() => {
  const script = document.currentScript?.src;
  if (!script || !window.PORTFOLIO_PAGES?.register) return;

  const languages = ["zh-HK", "en", "zh-CN", "ja", "ko", "th", "ru"];
  const labels = {
    expand: ["展開導覽", "Expand sidebar", "展开导航", "メニューを開く", "메뉴 펼치기", "ขยายเมนู", "Развернуть меню"],
    collapse: ["收起導覽", "Collapse sidebar", "收起导航", "メニューを閉じる", "메뉴 접기", "ย่อเมนู", "Свернуть меню"],
    picks: ["精選作品", "Featured work", "精选作品", "主な作品", "주요 작품", "ผลงานเด่น", "Избранное"],
    preview: ["逐件睇", "Slideshow", "逐个看", "スライド", "슬라이드", "สไลด์", "Слайды"],
    learning: ["學習與工作", "Study & work", "学习与工作", "学びと仕事", "학업과 일", "การเรียนและงาน", "Учёба и работа"],
    overview: ["概覽", "Overview", "概览", "概要", "개요", "ภาพรวม", "Обзор"],
    links: ["網站導覽", "Site directory", "网站导航", "サイト案内", "사이트 안내", "เมนูเว็บไซต์", "Разделы сайта"],
    bio: ["自我介紹", "My story", "自我介绍", "自己紹介", "자기소개", "เกี่ยวกับฉัน", "Обо мне"],
    study: ["近況", "Now", "近况", "近況", "근황", "ช่วงนี้", "Сейчас"],
    games: ["遊戲庫", "Game library", "游戏库", "ゲームライブラリ", "게임 라이브러리", "คลังเกม", "Игры"],
    approach: ["做事方式", "Approach", "做事方式", "取り組み方", "작업 방식", "วิธีทำงาน", "Мой подход"],
    shift: ["兼職工作", "Part-time work", "兼职工作", "アルバイト", "아르바이트", "งานพาร์ตไทม์", "Подработка"],
    practice: ["個人實作", "Personal work", "个人实践", "個人制作", "개인 작업", "งานส่วนตัว", "Личная практика"],
    campus: ["校園", "Campus", "校园", "キャンパス", "캠퍼스", "วิทยาเขต", "Кампус"],
    program: ["課程", "Programme", "课程", "専攻", "전공", "หลักสูตร", "Программа"],
    courses: ["科目", "Courses", "科目", "科目", "과목", "วิชา", "Предметы"],
    methods: ["學習方法", "How I learn", "学习方法", "学び方", "학습 방법", "วิธีเรียน", "Как я учусь"],
    all: ["作品一覽", "Collection", "作品一览", "作品一覧", "작품 목록", "รายการผลงาน", "Каталог"],
    web: ["網頁設計", "Web design", "网页设计", "ウェブ制作", "웹 디자인", "ออกแบบเว็บ", "Веб-дизайн"],
    photo: ["攝影", "Photography", "摄影", "写真", "사진", "ภาพถ่าย", "Фотография"],
    gallery: ["相簿", "Gallery", "相册", "ギャラリー", "갤러리", "แกลเลอรี", "Галерея"],
    compare: ["比較", "Compare", "对比", "比較", "비교", "เปรียบเทียบ", "Сравнение"],
    details: ["細節", "Details", "细节", "細部", "디테일", "รายละเอียด", "Детали"],
    process: ["拍攝流程", "Workflow", "拍摄流程", "撮影の流れ", "촬영 과정", "ขั้นตอนการถ่าย", "Процесс"],
    gear: ["器材導覽", "Gear tour", "器材导览", "機材ガイド", "장비 소개", "ดูอุปกรณ์", "Оборудование"],
    camera: ["相機規格", "Camera specs", "相机规格", "カメラ仕様", "카메라 사양", "ข้อมูลกล้อง", "Камера"],
    flash: ["閃光燈", "Flash", "闪光灯", "ストロボ", "플래시", "แฟลช", "Вспышка"],
    lighting: ["燈光實習", "Lighting", "灯光实践", "照明", "조명", "แสง", "Свет"],
    fly: ["編程試飛", "Flight lab", "编程试飞", "飛行実験", "비행 실습", "ทดลองบิน", "Полёты"],
    route: ["航線", "Flight path", "航线", "飛行ルート", "비행 경로", "เส้นทางบิน", "Маршрут"],
    commands: ["編輯指令", "Edit commands", "编辑指令", "命令の編集", "명령 편집", "แก้ไขคำสั่ง", "Команды"],
    hardware: ["機身結構", "Hardware", "机身结构", "機体構造", "기체 구조", "โครงสร้าง", "Устройство"],
    lessons: ["學習任務", "Activities", "学习任务", "学習課題", "학습 과제", "กิจกรรม", "Задания"],
    film: ["試飛影片", "Flight video", "试飞视频", "飛行映像", "비행 영상", "วิดีโอการบิน", "Видео"],
    next: ["下一節", "Next", "下一节", "次へ", "다음", "ถัดไป", "Далее"],
    previous: ["上一節", "Previous", "上一节", "前へ", "이전", "ก่อนหน้า", "Назад"],
  };
  function word(key) {
    const index = languages.indexOf(document.documentElement.lang);
    return labels[key]?.[index] ?? labels[key]?.[1] ?? key;
  }
  // Only the narrow view strip needs abbreviated destination names. Keep
  // search results, the sitemap and page titles descriptive in every language.
  const compactLabels = {
    links: ["網站導覽", "Directory", "网站导航", "目次", "목차", "เมนู", "Разделы"],
    games: ["遊戲庫", "Games", "游戏库", "ゲーム", "게임", "เกม", "Игры"],
    methods: ["學習方法", "Methods", "学习方法", "学び方", "학습법", "วิธีเรียน", "Методы"],
    all: ["一覽", "Browse", "一览", "一覧", "목록", "รายการ", "Каталог"],
    web: ["網頁設計", "Web", "网页设计", "ウェブ", "웹", "เว็บ", "Сайты"],
    fly: ["編程試飛", "Flight lab", "编程试飞", "試験飛行", "비행", "ทดลองบิน", "Полёты"],
    hardware: ["機身", "Drone", "机身", "機体", "기체", "ตัวเครื่อง", "Дрон"],
    lessons: ["任務", "Tasks", "任务", "課題", "과제", "ภารกิจ", "Задания"],
    film: ["影片", "Video", "视频", "映像", "영상", "วิดีโอ", "Видео"],
  };

  // Single-stroke icons share one viewBox. Link names stay in the document
  // when only the icons fit in the collapsed sidebar.
  const paths = {
    panel: "M4 3.5h16a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 19V5A1.5 1.5 0 0 1 4 3.5Z M9 4v16 M14 9l3 3-3 3",
    index: "M3 10 12 3l9 7v10H3Z M9 20v-7h6v7",
    projects: "M3 4h7v7H3z M14 4h7v5h-7z M3 15h7v5H3z M14 13h7v7h-7z",
    photography: "M3 7h4l2-3h6l2 3h4v13H3Z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    equipment: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 4l5 8-4 8 M3 12h10l4-7 M17 19l-4-7h8",
    stem: "M7 4H4v3 M17 4h3v3 M7 20H4v-3 M17 20h3v-3 M6 6l12 12 M18 6 6 18 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    about: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4.5 20v-1c0-6 15-6 15 0v1",
    education: "M2 9l10-5 10 5-10 5Z M6 11v6q6 5 12 0v-6 M22 9v7",
    experience: "M3 7h18v13H3Z M8 7V4h8v3 M3 11q9 5 18 0 M12 13v2",
    skills: "M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16",
    games: "M5 6h14q2 0 3 11-1 4-6-2H8q-5 6-6 2Q3 6 5 6Z M6 11h4 M8 9v4 M16 12h.2 M18 10h.2",
    contact: "M3 5h18v14H3Z M3 6l9 7 9-7",
    sitemap: "M12 4v10 M5 14v-4h14v4 M3 15h4v4H3z M10 15h4v4h-4z M17 15h4v4h-4z",
    globe: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M3 12h18 M12 3q8 9 0 18-8-9 0-18Z",
    down: "m6 9 6 6 6-6",
    right: "M4 12h16m-6-6 6 6-6 6",
    left: "M20 12H4m6-6-6 6 6 6",
    arrow: "M5 19 19 5 M6 5h13v13",
  };
  function icon(name) {
    const ns = "http://www.w3.org/2000/svg";
    const image = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
    image.setAttribute("class", "folio-icon");
    image.setAttribute("viewBox", "0 0 24 24");
    image.setAttribute("aria-hidden", "true");
    image.setAttribute("focusable", "false");
    path.setAttribute("d", paths[name]);
    image.append(path);
    return image;
  }
  function create(tag, className, label) {
    const el = document.createElement(tag);
    el.className = className;
    if (label) el.textContent = label;
    if (tag === "button") el.type = "button";
    return el;
  }
  function internal(page, hash = "") {
    const link = create("a", "folio-link");
    link.dataset.internal = "";
    link.dataset.baseHref = page + ".html" + hash;
    link.href = page + ".html?lang=" + encodeURIComponent(document.documentElement.lang) + hash;
    return link;
  }
  function setText(node, value) {
    if (node && node.textContent !== value) node.textContent = value;
  }
  function rename(source, tag) {
    const element = document.createElement(tag);
    for (const {name, value} of source.attributes) element.setAttribute(name, value);
    element.append(...source.childNodes);
    source.replaceWith(element);
    return element;
  }
  const route = link => new URL(link.href).pathname.split("/").pop().replace(/\.html$/, "") || "index";
  const nameOf = link => (link?.querySelector("[data-i18n]") || link)?.textContent.trim();
  // These destinations are also used by the sitemap and site-wide search.
  // Keep the ids stable for shared links, regardless of the current locale.
  const sections = {
    index: { "selected-work":"picks", explore:"learning", chapters:"links" },
    about: { "my-story":"bio", now:"study", "game-library":"games", "about-approach-title":"approach" },
    experience: { overview:"overview", shift:"shift", practice:"practice" },
    education: { campus:"campus", programme:"program", courses:"courses", methods:"methods" },
    projects: { collection:"all", "selected-work":"preview", lunar:"web", aerovate:"STEM", photography:"photo" },
    photography: { "ref-photo-title":"gallery", "ref-photo-compare-title":"compare", "ref-photo-details-title":"details", "ref-photo-workflow-title":"process" },
    equipment: { overview:"gear", "camera-specs":"camera", flash:"flash", lighting:"lighting" },
    stem: { overview:"overview", "flight-lab":"fly", "drone-reference":"hardware", activities:"lessons", "ref-stem-flight-title":"film" },
  };
  // Anything not listed here stays in the reading order. In particular, a
  // link to a course, photo comparison or work record never hides its peers.
  const separate = {
    about: ["game-library"],
    projects: ["selected-work", "lunar", "aerovate", "photography"],
    equipment: ["camera-specs", "flash"],
    stem: ["flight-lab"],
  };

  function sectionLink(page, id, refresh) {
    const link = internal(page, "#" + id);
    link.dataset.folioDestination = id;
    refresh.push(() => setText(link, page === "projects" && id === "aerovate" ? "Aerovate" : word(sections[page][id])));
    return link;
  }

  function siteMap(main, refresh) {
    const grid = main.querySelector(".sitemap-grid");
    if (!grid) return;
    const items = new Map([...grid.querySelectorAll("a.sitemap-entry[data-internal]")].map(link => [route(link), link]));
    if (items.size !== 11) return;
    const groups = [
      [2, ["projects", "photography", "equipment", "stem"]],
      [0, ["about", "experience", "education", "skills"]],
      [4, ["index", "contact", "sitemap"]],
    ];
    for (const [heading, pages] of groups) {
      const group = create("section", "folio-map-group");
      const title = create("h2", "folio-map-title");
      const original = document.getElementById("footer-group-" + heading);
      refresh.push(() => setText(title, original?.textContent || word("links")));
      group.append(title);
      for (const page of pages) {
        const item = items.get(page);
        if (!item) continue;
        const path = create("div", "folio-path");
        item.prepend(icon(page));
        path.append(item);
        const targets = Object.keys(sections[page] || {}).slice(1);
        if (targets.length) {
          const list = create("ul", "folio-destinations");
          for (const id of targets) {
            const li = create("li", "folio-destination");
            li.append(sectionLink(page, id, refresh));
            list.append(li);
          }
          path.append(list);
        }
        group.append(path);
      }
      grid.append(group);
    }
  }

  function shortcuts(directory, refresh) {
    const groupByPage = {about:0, education:1, experience:1, projects:2, photography:2, equipment:3, stem:3, index:4};
    const groups = directory.querySelectorAll(".footer-directory-group ul");
    for (const [page, index] of Object.entries(groupByPage)) {
      const list = groups[index];
      if (!list) continue;
      for (const [id, key] of Object.entries(sections[page]).slice(1)) {
        let link = directory.querySelector('[data-base-href="' + page + '.html#' + id + '"]');
        if (!link) {
          link = sectionLink(page, id, refresh);
          const li = document.createElement("li");
          li.append(link);
          list.append(li);
        }
        // Keep the boundaries of translated menu labels for exact searches.
        link.dataset.folioTerms = [...new Set([...(labels[key] || [key]), ...(compactLabels[key] || [])])].join("\n");
      }
    }
  }
  // WebKit may send a stationary mouse move at the last tap point when the
  // next chapter scrolls its current link into view. Keep it across mounts.
  let lastNavPress;
  // The phone menu is owned by the original page. On a wide screen the
  // same links remain available as icons even when their labels are folded.
  function foldingNavigation(scope, header, nav, menu, narrow, refresh) {
    const toggle = create("button", "folio-toggle");
    const label = create("span", "folio-label");
    toggle.append(icon("panel"), label);
    toggle.setAttribute("aria-controls", nav.id);
    const brand = header.querySelector(".brand");
    if (brand) brand.after(toggle);
    else header.prepend(toggle);
    const wideOpen = () => header.hasAttribute("data-rail-open");
    const open = () => wideOpen() || nav.dataset.open === "true";
    function nameToggle() {
      const text = word(wideOpen() ? "collapse" : "expand");
      setText(label, text);
      toggle.setAttribute("aria-label", text);
      toggle.setAttribute("aria-expanded", String(wideOpen()));
    }
    refresh.push(nameToggle);
    nameToggle();

    let timer, touch = false, holding = false, touching = false, openedAt = 0;
    function close() {
      clearTimeout(timer);
      if (wideOpen()) {
        header.removeAttribute("data-rail-open");
        nameToggle();
      }
      if (nav.dataset.open === "true") {
        menu.setAttribute("aria-expanded", "false");
        nav.dataset.open = "false";
      }
    }
    // Only time an idle touch opening. A keyboard or assistive click can
    // take as long as needed, and scrolling the links is still interaction.
    function idle() {
      clearTimeout(timer);
      if (open() && touch && !holding && !touching) timer = setTimeout(close, 8000);
    }
    function expand(input) {
      if (narrow.matches || wideOpen()) return;
      openedAt = window.innerWidth;
      header.dataset.railOpen = input;
      nameToggle();
      idle();
    }
    const watch = new scope.MutationObserver(() => {
      if (nav.dataset.open === "true") openedAt = window.innerWidth;
      idle();
    });
    watch.observe(menu, {attributes:true, attributeFilter:["aria-expanded"]});
    scope.cleanup(() => { clearTimeout(timer); watch.disconnect(); });
    scope.on(header, "pointerdown", event => {
      lastNavPress = {x:event.clientX, y:event.clientY};
      touch = event.pointerType === "touch" || event.pointerType === "pen";
      holding = true;
      clearTimeout(timer);
    }, true);
    scope.on(header, "click", event => {
      if (!event.detail) {
        touch = false;
        clearTimeout(timer);
      }
    }, true);
    function release() {
      if (!holding) return;
      holding = false;
      idle();
    }
    scope.on(window, "pointerup", release, {capture:true, passive:true});
    scope.on(window, "pointercancel", release, {capture:true, passive:true});
    // Native scrolling cancels the pointer before the finger lifts.
    // Keep the idle timer paused for the rest of the touch gesture.
    scope.on(header, "touchstart", () => { touching = true; }, {capture:true, passive:true});
    function endTouch(event) {
      if (!touching || event.touches.length) return;
      touching = false;
      idle();
    }
    scope.on(window, "touchend", endTouch, {capture:true, passive:true});
    scope.on(window, "touchcancel", endTouch, {capture:true, passive:true});
    scope.on(nav, "scroll", idle, {passive:true});
    scope.on(toggle, "click", event => {
      if (wideOpen()) close();
      else if (!event.detail) expand("keyboard");
      else expand(touch ? "touch" : "button");
    });
    // Listen for real mouse movement, including an iPad trackpad. A touch
    // tap can synthesize :hover, and a new page can mount under a still cursor.
    scope.on(header, "pointermove", event => {
      if (narrow.matches || event.pointerType !== "mouse" || event.buttons || toggle.contains(event.target) ||
          header.querySelector('.languages[data-visible="true"]')) return;
      if (lastNavPress && Math.abs(lastNavPress.x - event.clientX) <= 1 &&
          Math.abs(lastNavPress.y - event.clientY) <= 1) return;
      lastNavPress = null;
      touch = false;
      clearTimeout(timer);
      if (!wideOpen()) expand("mouse");
      else if (header.dataset.railOpen !== "mouse") header.dataset.railOpen = "mouse";
    }, {passive:true});
    scope.on(header, "pointerleave", event => {
      // A delayed leave from a previous mouse interaction must not dismiss
      // a panel that was just opened with the keyboard or a finger.
      const mode = header.dataset.railOpen;
      if (event.pointerType === "mouse" && (mode === "mouse" || mode === "button") &&
          !nav.querySelector("a:focus-visible")) close();
    });
    scope.on(nav, "focusin", event => {
      if (event.target.matches("a:focus-visible")) expand("keyboard");
    });
    scope.on(document, "keydown", event => {
      touch = false;
      clearTimeout(timer);
      if (event.key !== "Escape" || !open()) return;
      const control = wideOpen() ? toggle : menu;
      close();
      control.focus({preventScroll:true});
    }, true);
    scope.on(window, "scroll", () => {
      if (open() && !(window.visualViewport?.scale > 1.01) && !nav.querySelector("a:focus-visible")) close();
    }, {passive:true});
    // A queued resize can arrive after a menu has already opened at its
    // new width. Ignore it and browser chrome changing only the height.
    scope.on(window, "resize", () => {
      if (open() && openedAt !== window.innerWidth) close();
    }, {passive:true});
    scope.on(window, "blur", close);
    scope.on(window, "pagehide", close);
    scope.on(document, "portfolio:navigation-start", close);
    return close;
  }

  function navigation(scope, header, nav, page, refresh) {
    const menu = header.querySelector(".menu-toggle"), footer = document.querySelector(".footer");
    const links = new Map();
    for (const link of nav.querySelectorAll(":scope > a[data-internal]")) links.set(route(link), link);
    if (!links.has("projects") || !links.has("about") || !footer || !menu) return;
    header.id = "folio-header";
    footer.id = "folio-footer";
    for (const key of ["index", "contact", "sitemap", "games"]) {
      const original = footer.querySelector('.footer-link[href*="' + key + '.html"]');
      if (key !== "games" && !original) continue;
      const link = key === "games" ? internal("about", "#game-library") : internal(key);
      const label = create("span", "folio-label");
      link.append(label);
      links.set(key, link);
      refresh.push(() => setText(label, original ? nameOf(original) : word("games")));
    }
    for (const key of ["index", "projects", "photography", "equipment", "stem", "skills", "about", "experience", "education", "games", "contact", "sitemap"]) {
      const link = links.get(key);
      if (!link) continue;
      link.dataset.destination = key;
      link.prepend(icon(key));
      nav.append(link);
    }
    const narrow = window.matchMedia("(max-width: 1000px)");
    function revealDestination() {
      if (narrow.matches || nav.scrollHeight <= nav.clientHeight) return;
      const link = nav.querySelector("a:focus-visible") || nav.querySelector("a[aria-current]");
      if (!link) return;
      // Only scroll the sidebar. Rotating a tablet or moving keyboard focus
      // must leave the reader's place in the article alone.
      const box = nav.getBoundingClientRect(), item = link.getBoundingClientRect();
      if (item.top < box.top) nav.scrollTop += item.top - box.top - 2;
      else if (item.bottom > box.bottom) nav.scrollTop += item.bottom - box.bottom + 2;
    }
    function updateCurrent() {
      const current = page === "about" && location.hash === "#game-library" ? "games" : page;
      for (const [key, link] of links) {
        if (key === current) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      }
      revealDestination();
    }
    // Touch and mouse focus can land on the nav itself between press and
    // release. Moving the links then would cancel the intended click.
    scope.on(nav, "focusin", event => {
      if (event.target.matches("a:focus-visible")) revealDestination();
    });
    scope.on(window, "resize", revealDestination, {passive:true});
    // On iPad the sidebar can finish laying out after the window switches
    // from the open portrait menu. Measure the final scroll area as well.
    if (typeof ResizeObserver === "function") {
      let height = nav.clientHeight;
      const resize = new ResizeObserver(() => {
        // Expanding labels only changes the width. Leave a manually
        // scrolled list alone throughout that transition.
        if (height === nav.clientHeight) return;
        height = nav.clientHeight;
        revealDestination();
      });
      resize.observe(nav);
      scope.cleanup(() => resize.disconnect());
    }
    scope.on(window, "hashchange", updateCurrent);
    refresh.push(updateCurrent);
    const closeMenu = foldingNavigation(scope, header, nav, menu, narrow, refresh);
    scope.on(nav, "click", e => { if (e.target.closest("a")) closeMenu(); });
    // The mobile backdrop belongs to the header. Leave it in place until
    // click so the tap cannot reach a link underneath it on touch screens.
    scope.on(document, "pointerdown", e => {
      if (narrow.matches ? e.target !== header && !nav.contains(e.target) && !menu.contains(e.target) :
        !header.contains(e.target)) closeMenu();
    });
    scope.on(header, "click", e => { if (e.target === header) closeMenu(); });
    scope.on(document, "focusin", e => { if (!header.contains(e.target)) closeMenu(); });
    scope.on(window, "hashchange", closeMenu);
    const tools = header.querySelector(".header-tools"), group = header.querySelector(".languages");
    if (tools && group) {
      const toggle = create("button", "folio-language");
      const current = create("span", "folio-locale");
      group.id = group.id || "folio-languages";
      toggle.setAttribute("aria-controls", group.id);
      toggle.append(icon("globe"), current, icon("down"));
      tools.prepend(toggle);
      for (const button of group.querySelectorAll("button[data-language]")) {
        const short = (button.querySelector(".language-label") || button).textContent.trim();
        const name = button.getAttribute("aria-label");
        if (short && name && !name.includes(short)) button.setAttribute("aria-label", short + " · " + name);
      }
      const viewport = window.visualViewport;
      function fitLanguages() {
        const zoomed = group.dataset.visible === "true" && viewport?.scale > 1.01;
        group.toggleAttribute("data-zoomed", zoomed);
        if (!zoomed) return;
        // Pinch zoom changes the visible area independently of media queries.
        const rect = {width:viewport.width, height:viewport.height, left:viewport.offsetLeft, top:viewport.offsetTop};
        for (const [key, value] of Object.entries(rect)) group.style.setProperty("--language-" + key, value + "px");
      }
      if (viewport) {
        scope.on(viewport, "resize", fitLanguages, {passive:true});
        scope.on(viewport, "scroll", fitLanguages, {passive:true});
      }
      function languageMenu(open) {
        group.dataset.visible = String(open);
        toggle.setAttribute("aria-expanded", String(open));
        if (open) closeMenu();
        fitLanguages();
      }
      languageMenu(false);
      // Keep tab order aligned with the top bar and the desktop sidebar.
      const theme = tools.querySelector(".theme-toggle");
      // WebKit may retarget the compatibility click to a nearby button,
      // even when both ends of the touch landed on the backdrop.
      scope.on(header, "touchend", event => {
        if (event.target !== header || !event.cancelable || event.touches.length) return;
        if (header.dataset.railOpen !== "touch" && (!narrow.matches ||
            (nav.dataset.open !== "true" && group.dataset.visible !== "true"))) return;
        event.preventDefault();
        closeMenu();
        languageMenu(false);
      }, {passive:false});
      const arrangeTools = () => {
        closeMenu();
        languageMenu(false);
        if (narrow.matches) {
          if (theme) tools.prepend(theme);
          menu.before(tools);
        } else {
          if (theme) tools.append(theme);
          nav.after(tools);
        }
      };
      arrangeTools();
      scope.on(narrow, "change", arrangeTools);
      scope.on(toggle, "click", () => languageMenu(group.dataset.visible !== "true"));
      scope.on(toggle, "keydown", event => {
        if (event.key !== "ArrowDown") return;
        event.preventDefault();
        languageMenu(true);
        group.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
      });
      // The original language picker uses programmatic clicks for arrow keys.
      // Keep it open while stepping, then return focus on a tap or Enter.
      let pointerSelection = false;
      scope.on(group, "pointerdown", () => { pointerSelection = true; });
      scope.on(group, "keydown", () => { pointerSelection = false; }, true);
      scope.on(group, "click", e => {
        if ((e.isTrusted || pointerSelection) && group.dataset.visible === "true" && e.target.closest("[data-language]")) {
          languageMenu(false);
          toggle.focus({preventScroll:true});
        }
        pointerSelection = false;
      });
      scope.on(document, "keydown", e => {
        if (e.key === "Escape" && group.dataset.visible === "true") {
          languageMenu(false);
          toggle.focus({preventScroll:true});
        }
      });
      const outside = e => {
        if (!group.contains(e.target) && !toggle.contains(e.target)) languageMenu(false);
      };
      scope.on(document, "pointerdown", e => { if (e.target !== header) outside(e); });
      scope.on(header, "click", e => { if (e.target === header) languageMenu(false); });
      scope.on(document, "focusin", outside);
      refresh.push(() => {
        const selected = group.querySelector('[data-language][aria-pressed="true"]');
        setText(current, (selected?.querySelector(".language-label") || selected)?.textContent.trim() || document.documentElement.lang);
        const labels = [selected?.getAttribute("aria-label") || current.textContent, group.getAttribute("aria-label")];
        toggle.setAttribute("aria-label", [...new Set(labels.filter(Boolean))].join(" · "));
      });
    }
    const directory = footer.querySelector(".footer-directory");
    if (directory) {
      shortcuts(directory, refresh);
      const button = create("button", "folio-directory-toggle");
      const label = create("span", "folio-label");
      button.append(icon("sitemap"), label, icon("down"));
      directory.id ||= "footer-directory";
      button.setAttribute("aria-controls", directory.id);
      const show = open => {
        button.setAttribute("aria-expanded", String(open));
        directory.dataset.visible = String(open);
      };
      show(location.hash === "#" + directory.id);
      directory.before(button);
      scope.on(button, "click", () => show(directory.dataset.visible !== "true"));
      scope.on(window, "hashchange", () => { if (location.hash === "#" + directory.id) show(true); });
      refresh.push(() => setText(label, word("links")));
    }
  }

  function home(scope, main) {
    const name = main.querySelector("[data-identity-name]"), hero = main.querySelector("[data-carousel]");
    const title = hero?.querySelector("h1.home-hero-title");
    if (!name || !title) return;
    // Preserve the original translated title and carousel hooks. The main
    // heading should be the author's name, stable as the carousel rotates.
    const heading = rename(name, "h1");
    const words = heading.textContent.trim().split(/\s+/);
    if (words.length === 2) {
      const line = create("span", "folio-surname", words[1].replace(/\.$/, ""));
      if (words[1].endsWith(".")) line.append(create("span", "folio-stop", "."));
      heading.replaceChildren(create("span", "folio-first", words[0]), " ", line);
    }
    rename(title, "h2");
    // The phone shows the number, while larger screens show the topic.
    // Include both in the accessible name as translations change.
    for (const button of hero.querySelectorAll("[data-slide-to]")) {
      const number = button.querySelector("span:first-child"), topic = button.querySelector("[data-feature-copy]");
      if (!number || !topic) continue;
      const id = "folio-slide-" + button.dataset.slideTo;
      number.id ||= id + "-number";
      topic.id ||= id + "-topic";
      button.setAttribute("aria-labelledby", number.id + " " + topic.id);
    }
    const cover = hero.querySelector('[data-slide-to="1"]');
    if (cover && !scope.memory.slide) cover.click();
    else if (scope.memory.slide) hero.querySelector('[data-slide-to="' + scope.memory.slide + '"]')?.click();
    scope.cleanup(() => { scope.memory.slide = hero.dataset.activeSlide; });
    // The carousel opens on the archive artwork. Put the camera and flight
    // projects between it and the archive story, including in reading order.
    const web = main.querySelector(":scope > .home-lunar#selected-work");
    const features = main.querySelector(":scope > .home-feature-grid");
    if (web && features?.querySelector(".home-photo")) {
      const work = create("div", "folio-featured");
      work.id = web.id;
      web.removeAttribute("id");
      features.before(work);
      work.append(features, web);
    }
    const index = main.querySelector(".home-directory-links");
    for (const a of index?.querySelectorAll("a[data-internal]") || []) {
      const key = route(a);
      if (paths[key]) a.prepend(icon(key));
    }
  }

  function projectIndex(scope, main, refresh) {
    const zone = main.querySelector("[data-filter-zone]");
    const entries = [...main.querySelectorAll(".project-list > .project-entry[id]")];
    if (!zone || entries.length !== 3) return;
    const index = create("nav", "folio-projects");
    index.id = "collection";
    const rows = entries.map(entry => {
      const card = create("article", "folio-project");
      const name = create("a", "folio-project-name"), category = create("span", "folio-category");
      const description = create("p", "folio-summary"), credit = create("small", "folio-source");
      const notes = create("p", "folio-notes"), tools = create("p", "folio-tools");
      const action = create("span", "folio-read");
      action.setAttribute("aria-hidden", "true");
      const label = create("span", "folio-label");
      action.append(label, icon("right"));
      const head = create("h2", "folio-project-top");
      const art = create("span", "folio-project-art");
      const copyBlock = create("div", "folio-project-copy");
      card.dataset.project = entry.id;
      const source = entry.querySelector(".project-image img");
      if (source) {
        const img = create("img", "folio-preview");
        img.src = source.src;
        img.alt = "";
        img.decoding = "async";
        art.append(img);
      }
      name.href = "#" + entry.id;
      description.id = "folio-summary-" + entry.id;
      name.setAttribute("aria-describedby", description.id);
      head.append(name);
      copyBlock.append(category, head, description, notes, tools, action);
      card.append(art, copyBlock, credit);
      index.append(card);
      const copy = entry.querySelector(".project-copy");
      const dialog = main.querySelector("#dialog-" + entry.id);
      const destination = entry.id === "aerovate" ? "stem" : "photography";
      if (copy && entry.id !== "lunar") {
        const open = internal(destination, destination === "stem" ? "#flight-lab" : "");
        open.classList.add("folio-related");
        const label = create("span", "folio-label");
        open.append(label, icon("right"));
        copy.querySelector("[data-dialog]")?.after(open);
        refresh.push(() => setText(label, destination === "stem" ? word("fly") :
          nameOf(document.querySelector('#main-nav [data-destination="photography"]')) || word("gallery")));
      }
      for (const spec of entry.querySelectorAll(":scope > .gear-panel, :scope > .gear-flash")) {
        const disclosure = create("details", "folio-spec");
        const summary = create("summary", "folio-spec-name");
        const text = create("span", "folio-label");
        summary.append(text, icon("down"));
        spec.before(disclosure);
        disclosure.append(summary, spec);
        refresh.push(() => setText(text, spec.querySelector("h3")?.textContent.trim() || word("details")));
      }
      refresh.push(() => {
        setText(name, entry.querySelector("h2")?.textContent.trim());
        setText(category, word({lunar:"web", aerovate:"STEM", photography:"photo"}[entry.id]));
        setText(description, copy?.querySelector(".lead")?.textContent.trim() || "");
        setText(notes, dialog?.querySelector(":scope > p")?.textContent.trim() || "");
        setText(tools, copy?.querySelector(".muted")?.textContent.trim() || "");
        setText(label, main.querySelector(".showcase-link-label")?.textContent.trim() || word("details"));
        setText(credit, copy?.querySelector(".credit")?.textContent.trim() || "");
      });
      return {entry, card};
    });
    const list = zone.querySelector(".project-list");
    list.before(index);
    const sync = () => {
      for (const {entry, card} of rows) card.hidden = entry.hidden;
      index.hidden = rows.every(({entry}) => entry.hidden);
    };
    scope.on(document, "portfolio:filter", sync);
    refresh.push(() => { index.setAttribute("aria-label", word("all")); sync(); });
  }

  // A small link into the full player, made from covers already present in
  // this session. Leave the original text lists and retry UI intact on error.
  function libraryPreview(scope, main, refresh) {
    const profile = main.querySelector(".about-now");
    const shelf = main.querySelector("#game-library .gl-grid");
    if (!profile || !shelf) return;
    const link = create("a", "folio-library-preview");
    link.href = "#game-library";
    const label = create("span", "folio-label");
    const covers = create("span", "folio-covers");
    covers.setAttribute("aria-hidden", "true");
    link.append(icon("games"), label, icon("right"), covers);
    profile.after(link);
    function show() {
      const sources = [...shelf.querySelectorAll("img.gl-cover:not([hidden])")].slice(0, 5);
      link.hidden = profile.dataset.library !== "ready" || !sources.length;
      covers.replaceChildren(...sources.map(source => {
        const img = create("img", "folio-cover");
        img.alt = "";
        img.src = source.src;
        img.decoding = "async";
        return img;
      }));
    }
    const observer = new scope.MutationObserver(show);
    observer.observe(shelf, {childList:true, subtree:true, attributes:true, attributeFilter:["hidden", "src"]});
    observer.observe(profile, {attributes:true, attributeFilter:["data-library"]});
    scope.cleanup(() => observer.disconnect());
    refresh.push(() => setText(label, word("games")));
    show();
  }

  function flightDeck(scope, main, refresh) {
    const lab = main.querySelector(".ref-stem .flight-lab");
    const deck = lab?.querySelector(".flight-lab-deck");
    const stage = deck?.querySelector(".flight-lab-stage");
    const editor = deck?.querySelector(".flight-lab-workbench");
    if (!stage || !editor) return;
    const controls = create("div", "folio-flight-switch");
    controls.setAttribute("role", "group");
    editor.id ||= "folio-flight-editor";
    const showRoute = create("button", "folio-map");
    const edit = create("button", "folio-edit");
    controls.append(showRoute, edit);
    showRoute.setAttribute("aria-controls", stage.id);
    edit.setAttribute("aria-controls", editor.id);
    deck.before(controls);
    refresh.push(() => {
      controls.setAttribute("aria-label", word("fly"));
      setText(showRoute, word("route"));
      setText(edit, word("commands"));
    });
    function showEditor(editing) {
      if (editing && lab.dataset.flightState === "playing") {
        lab.querySelector('[data-flight-action="run"]')?.click();
      }
      deck.dataset.panel = editing ? "editor" : "map";
      edit.setAttribute("aria-pressed", String(editing));
      showRoute.setAttribute("aria-pressed", String(!editing));
    }
    scope.on(edit, "click", () => showEditor(true));
    scope.on(showRoute, "click", () => showEditor(false));
    // The original editor moves focus to the first error. Make the target
    // panel visible before its click listener measures that field.
    scope.on(deck, "click", event => {
      const command = event.target.closest("[data-flight-action]")?.dataset.flightAction;
      if (command === "view" || command === "edit") showEditor(command === "edit");
    }, true);
    showEditor(false);
  }

  function describe(main, page) {
    const one = selector => main.querySelector(selector);
    const views = [];
    const add = (id, ...nodes) => {
      const parts = nodes.map(node => typeof node === "string" ? one(node) : node).filter(Boolean);
      if (!parts.length) return;
      const target = document.getElementById(id);
      if (!target && !parts[0].id) parts[0].id = id;
      views.push({id, label:sections[page][id], parts});
    };
    if (page === "index") {
      add("selected-work", "#selected-work", ":scope > .home-feature-grid");
      add("explore", "#explore");
      add("chapters", "#chapters");
    } else if (page === "about") {
      // Keep the biography together in the reading and print order. If the
      // gallery cannot mount, the archive still contains the full text lists.
      const hero = one(".about-apple-hero"), story = one(".about-apple-story"), approach = one(".about-apple-approach");
      if (hero && story) {
        // The story uses display:contents to put the portrait beside the
        // introduction. Its fragment needs a real box for native navigation.
        if (story.id === "my-story" && !hero.id) {
          story.removeAttribute("id");
          hero.id = "my-story";
        }
        hero.after(story);
      }
      const next = one(".about-apple-next");
      if (approach && next) next.before(approach);
      if (!one("#game-library") && one(".about-now .now-leisure")) {
        const anchor = create("div", "folio-library-anchor");
        anchor.id = "game-library";
        one(".about-now").before(anchor);
      }
      add("my-story", ".about-apple-hero", ".about-apple-story");
      add("now", ".about-now", ".folio-library-preview");
      add("game-library", "#game-library", ".gl-notice");
      add("about-approach-title", ".about-apple-approach", ".about-apple-next");
    } else if (page === "experience") {
      add("overview", ".work-hero");
      add("shift", "#shift");
      add("practice", "#practice", ".work-next");
    } else if (page === "education") {
      add("campus", ".edu-study-section", ".edu-campus");
      add("programme", ".edu-program");
      add("courses", ".edu-course-section");
      add("methods", ".edu-cycle-section");
    } else if (page === "projects") {
      add("collection", ".folio-projects", ".directory-controls", ".chapter-results", ".empty-state");
      add("selected-work", "#selected-work");
      add("lunar", "#lunar");
      add("aerovate", "#aerovate");
      add("photography", "#photography");
    } else if (page === "photography") {
      for (const id of Object.keys(sections.photography)) {
        add(id, one("#" + id)?.closest("section"));
      }
    } else if (page === "equipment") {
      add("overview", ".room-exhibition");
      add("camera-specs", "#camera-specs");
      add("flash", "#flash", ".room-next");
      // Keep #lighting-notes as a deep link to the notes below the film.
      add("lighting", ".ref-equipment");
    } else if (page === "stem") {
      add("overview", ".ref-stem > .ref-hero");
      add("flight-lab", ".ref-stem > #flight-lab");
      add("drone-reference", ".ref-stem > #drone-reference");
      add("activities", one(".ref-stem-lab-grid")?.parentElement);
      add("ref-stem-flight-title", one("#ref-stem-flight-title")?.closest("section"));
    }
    return views;
  }

  function configureViews(scope, main, page, refresh) {
    if (page === "index") home(scope, main);
    if (page === "about") libraryPreview(scope, main, refresh);
    if (page === "projects") projectIndex(scope, main, refresh);
    if (page === "stem") flightDeck(scope, main, refresh);
    if (page === "sitemap") siteMap(main, refresh);
    if (page === "contact") {
      const heading = main.querySelector(".contact-panel h2");
      const intro = main.querySelector(".page-heading");
      if (heading && intro && main.querySelector("#contact-form")) {
        const jump = create("a", "folio-write");
        const label = create("span", "folio-label");
        jump.href = "#contact-form";
        jump.append(label, icon("down"));
        intro.append(jump);
        refresh.push(() => setText(label, heading.textContent.trim()));
      }
    }
    const views = describe(main, page);
    if (views.length < 2) return;
    for (const view of views) view.separate = separate[page]?.includes(view.id) || false;
    const reading = views.filter(view => !view.separate);
    const menuOrder = page === "projects" ? views : [...reading, ...views.filter(view => view.separate)];
    if (page === "about") {
      const more = main.querySelector('.about-apple-hero a[href="#my-story"]');
      if (more && views.some(view => view.id === "now")) {
        const label = create("span", "folio-label");
        more.href = "#now";
        more.replaceChildren(label, icon("right"));
        refresh.push(() => setText(label, word("study")));
      }
    }
    if (page === "education") {
      const programme = main.querySelector(".edu-program h3#edu-program-title");
      if (programme) rename(programme, "h2");
      // A jump link stays useful on phones where the course list can be
      // several screens below the campus photo.
      const note = main.querySelector(".edu-program-note");
      if (note && views.some(view => view.id === "courses")) {
        const link = create("a", "folio-courses");
        const label = create("span", "folio-label");
        link.href = "#courses";
        link.append(label, icon("right"));
        note.after(link);
        refresh.push(() => {
          const summary = note.textContent.replace(/(。|\.\s).+$/, "$1").split(" ส่วนกิจกรรม")[0].trim();
          setText(note, summary);
          setText(label, main.querySelector(".edu-course-section h2")?.textContent.trim() || word("courses"));
        });
      }
    }

    const bar = create("div", "folio-views");
    const list = create("nav", "folio-view-list");
    let title = create("strong", "folio-section-name");
    const currentLabel = create("span", "folio-announcement");
    currentLabel.setAttribute("role", "status");
    currentLabel.setAttribute("aria-atomic", "true");
    const next = create("nav", "folio-next");
    const previousLink = create("a", "folio-previous");
    const nextLink = create("a", "folio-forward");
    const previousText = create("span", "folio-label"), nextText = create("span", "folio-label");
    previousLink.append(icon("left"), previousText);
    nextLink.append(nextText, icon("right"));
    next.append(previousLink, nextLink);
    for (const view of menuOrder) {
      const link = create("a", "folio-view");
      link.href = "#" + view.id;
      link.dataset.view = view.id;
      if (view.separate && page !== "projects") link.classList.add("folio-open");
      link.setAttribute("aria-controls", view.id);
      list.append(link);
      view.link = link;
      for (const part of view.parts) part.dataset.folioPart = view.id;
    }
    bar.append(title, list, currentLabel);
    if (page === "index") {
      main.querySelector(".home-hero")?.after(bar);
      const work = main.querySelector(":scope > #selected-work");
      if (work && bar.parentElement === main) bar.after(work);
    }
    else { main.prepend(bar); main.append(next); }
    const heading = main.querySelector(":scope > .page-heading:not([data-reference-original]) > h1");
    if (heading) {
      // Keep the original translatable heading and all its id references.
      bar.replaceChild(heading, title);
      heading.classList.add("folio-section-name");
    }
    const chapter = document.querySelector('#main-nav [data-destination="' + page + '"]');
    const alias = {
      photography: {practice:"ref-photo-details-title", "photo-exhibit":"ref-photo-title", "photo-process-title":"ref-photo-workflow-title", "photo-ex-compare-title":"ref-photo-compare-title"},
      stem: {mission:"flight-lab", "stem-assembly-title":"drone-reference", "stem-workflow-title":"activities"},
    };
    function fragment() {
      let hash;
      try { hash = decodeURIComponent(location.hash.slice(1)); } catch { return ""; }
      return alias[page]?.[hash] || hash;
    }
    function viewFor(hash) {
      const node = document.getElementById(hash);
      return views.find(view => view.id === hash || (node && view.parts.some(root => root.contains(node)))) || views[0];
    }
    const compact = window.matchMedia("(max-width: 480px)");
    // When a different chapter mounts, its media controller restores the
    // same entry after the router's final focus pass and image layout.
    const offsets = window.PORTFOLIO_REFERENCE_MEDIA?.viewOffsets ?? (scope.memory.viewOffsets ??= new Map());
    let entry, readingY = 0, selected, chapterTitle = document.title, viewTitle = chapterTitle;
    let marked, frame = 0, inset = 0;
    const header = document.querySelector("#folio-header");
    function mark(view) {
      if (marked === view) return;
      marked?.link.removeAttribute("aria-current");
      view.link.setAttribute("aria-current", "location");
      marked = view;
    }
    // Moving down the document only updates the underline. Do not push
    // history, change the title or interrupt assistive speech while reading.
    function trackSection() {
      frame = 0;
      if (scope.disposed || !main.isConnected || !selected || selected.separate || reading.length < 2) return;
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
        // Several links may share the same maximum scroll position on a
        // tall screen. Prefer the one the reader chose while its start is
        // still visible. A passive scroll to the bottom selects the end.
        const target = selected.parts[0];
        if (target.hasAttribute("data-folio-landing") && target.getBoundingClientRect().top >= inset - 2) {
          return mark(selected);
        }
        if (scrollY > 1) return mark(reading[reading.length - 1]);
      }
      const threshold = inset + Math.min(130, (innerHeight - inset) * .24);
      let current = reading[0];
      for (let i = 1; i < reading.length; i++) {
        if (reading[i].parts[0].getBoundingClientRect().top <= threshold) current = reading[i];
      }
      mark(current);
    }
    function scheduleTracking() {
      if (!frame && reading.length > 1 && !selected?.separate) frame = requestAnimationFrame(trackSection);
    }
    // In portrait mode the chapter title scrolls away with the article.
    // Keep just the links below the masthead. Never pin a multi-line bar
    // when the keyboard, zoom or landscape orientation leaves little room.
    function measure() {
      if (scope.disposed || !main.isConnected) return;
      const narrowHeader = header && header.offsetWidth >= document.documentElement.clientWidth - 2;
      const top = narrowHeader ? header.offsetHeight : 0;
      const small = window.matchMedia("(max-width: 760px)").matches;
      const trim = small ? list.offsetTop : 0;
      const height = bar.offsetHeight - trim;
      const available = Math.min(innerHeight, window.visualViewport?.height ?? innerHeight);
      const pinned = !selected?.separate && reading.length > 1 && height > 0 &&
        available >= 520 && top + height < available * .26;
      inset = top + (pinned ? height : 0);
      bar.toggleAttribute("data-pinned", pinned);
      bar.style.setProperty("--folio-sticky-top", (top - trim) + "px");
      // The root already reserves the masthead in scroll-padding-top.
      main.style.setProperty("--folio-strip", (pinned ? height : 0) + "px");
      scheduleTracking();
    }
    if (typeof ResizeObserver === "function") {
      const resize = new ResizeObserver(measure);
      resize.observe(bar);
      if (header) resize.observe(header);
      scope.cleanup(() => resize.disconnect());
    }
    scope.on(window, "resize", measure, {passive:true});
    if (window.visualViewport) scope.on(window.visualViewport, "resize", measure, {passive:true});
    scope.cleanup(() => cancelAnimationFrame(frame));
    // WebKit can move the viewport to the destination before hashchange.
    // Keep the last offset observed while the outgoing entry was current.
    scope.on(window, "scroll", () => {
      if (entry === history.state?.portfolioRoute) readingY = scrollY;
      scheduleTracking();
    }, {passive:true});
    function rememberOffset() {
      if (!entry) return;
      offsets.delete(entry);
      offsets.set(entry, readingY);
      if (offsets.size > 32) offsets.delete(offsets.keys().next().value);
    }
    scope.on(document, "portfolio:navigation-start", rememberOffset);
    const setLabels = () => {
      const text = nameOf(chapter) || page;
      setText(title, text);
      list.setAttribute("aria-label", text);
      next.setAttribute("aria-label", text + " · " + word("links"));
      const locale = languages.indexOf(document.documentElement.lang);
      for (const view of views) {
        const short = compact.matches && compactLabels[view.label]?.[locale];
        setText(view.link, short || word(view.label));
      }
      if (!selected) return;
      const sequence = page === "projects" ? views.filter(v => v.id !== "selected-work") : views;
      const i = sequence.indexOf(selected);
      const previous = sequence[(i - 1 + sequence.length) % sequence.length], following = sequence[(i + 1) % sequence.length];
      previousLink.href = "#" + previous.id;
      nextLink.href = "#" + following.id;
      setText(previousText, word(previous.label));
      setText(nextText, word(following.label));
      previousLink.setAttribute("aria-label", word("previous") + " · " + previousText.textContent);
      nextLink.setAttribute("aria-label", word("next") + " · " + nextText.textContent);
      setText(currentLabel, text + " · " + word(selected.label));
      // The language switch replaces the title with the translated chapter.
      if (document.title !== viewTitle) chapterTitle = document.title;
      const projectName = selected.parts[0].matches(".project-entry") && selected.parts[0].querySelector("h2")?.textContent.trim();
      viewTitle = selected === views[0] ? chapterTitle : (projectName || word(selected.label)) + " · " + chapterTitle;
      if (document.title !== viewTitle) document.title = viewTitle;
      measure();
    };
    function update() {
      if (scope.disposed || !main.isConnected || route(location) !== page) return;
      // The session guard can relay popstate after hashchange. Record the
      // outgoing offset before hiding the old view changes the page height.
      const nextEntry = history.state?.portfolioRoute;
      if (entry !== nextEntry) rememberOffset();
      entry = nextEntry;
      const hash = fragment(), newView = viewFor(hash);
      main.toggleAttribute("data-view-entry", hash === newView.id);
      if (page === "projects" && newView.parts[0].matches("[data-filter-item][hidden]")) {
        main.querySelector("[data-filter-zone] [data-reset]")?.click();
      }
      if (selected === newView) return;
      selected = newView;
      const visible = selected.separate ? [selected] : reading;
      main.toggleAttribute("data-flow", visible.length > 1);
      next.hidden = !selected.separate;
      if (page === "projects") {
        const browsing = selected === views[0] || selected === views[1];
        next.hidden = browsing;
        main.querySelector(".project-list").hidden = browsing;
        for (const view of views) view.link.hidden = browsing ? ![views[0], views[1]].includes(view) : view === views[1];
      }
      if (!heading && page !== "index") {
        const tag = visible.some(view => view.parts.some(part => part.querySelector("h1"))) ? "strong" : "h1";
        if (title.localName !== tag) {
          const node = create(tag, "folio-section-name");
          title.replaceWith(node);
          title = node;
        }
      }
      mark(selected);
      for (const view of views) {
        const active = visible.includes(view);
        // Use the section start even when its historical id belongs to a
        // heading in the second column, below the photograph on a phone.
        view.parts[0].toggleAttribute("data-folio-landing", view === selected && !selected.separate &&
          (page === "index" || view !== views[0]));
        for (const part of view.parts) {
          part.toggleAttribute("data-folio-off", !active);
          if (!active && part.dataset.flightState === "playing") part.querySelector('[data-flight-action="run"]')?.click();
          if (!active) for (const video of part.querySelectorAll("video")) {
            if (!video.paused) video.pause();
          }
        }
      }
      main.dataset.view = selected.id;
      setLabels();
    }
    // Hash navigation is native. Restore the visible chapter before the
    // router positions it, including Back/Forward after a soft navigation.
    let clicked;
    function position() {
      const section = main.querySelector("[data-folio-landing]");
      if (clicked?.keyboard) {
        const focus = section || selected.link;
        if (section && !section.hasAttribute("tabindex")) section.tabIndex = -1;
        focus.focus({preventScroll:true});
      }
      if (section) section.scrollIntoView({block:"start", behavior:"instant"});
      else window.scrollTo({top:0, behavior:"instant"});
      scheduleTracking();
    }
    function afterRoute(event) {
      if (scope.disposed || route(location) !== page) return;
      update();
      const hash = fragment();
      if (hash) document.getElementById(hash)?.closest(".folio-spec")?.setAttribute("open", "");
      if (clicked?.id !== hash) clicked = null;
      // The same view may appear several times in history. Restore only
      // this entry after the router has positioned the visible chapter.
      const traversal = event?.type === "popstate", target = event?.state?.portfolioRoute;
      if (traversal && target === entry && offsets.has(entry)) {
        window.scrollTo({top:offsets.get(entry), behavior:"instant"});
      } else if (traversal && !target && !hash) {
        // A native Back to an unmarked chapter has no fragment to position.
        window.scrollTo({top:0, behavior:"instant"});
      } else if (hash === selected?.id && (clicked || (traversal && !target))) position();
      readingY = scrollY;
    }
    scope.on(window, "popstate", update, true);
    scope.on(window, "popstate", afterRoute);
    scope.on(window, "hashchange", afterRoute);
    scope.on(document, "portfolio:navigated", afterRoute);
    scope.on(window, "pageshow", update);
    scope.on(compact, "change", setLabels);
    for (const type of ["pointerdown", "wheel", "touchstart", "keydown"]) {
      scope.on(window, type, () => { clicked = null; }, {passive:true, capture:true});
    }
    scope.on(document, "click", event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link.target || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return;
      // The older page router treats a link to the current document as
      // "scroll up". On a detail view the chapter link also means Overview.
      if (!url.hash && link.hasAttribute("data-internal") && selected !== views[0]) {
        event.preventDefault();
        clicked = {id:views[0].id, keyboard:!event.detail};
        location.hash = clicked.id;
        return;
      }
      if (!url.hash) return;
      const view = views.find(item => url.hash === "#" + item.id);
      if (!view) return;
      clicked = {id:view.id, keyboard:!event.detail};
      if (view === selected && url.hash === location.hash) {
        event.preventDefault();
        position();
      }
    }, true);
    refresh.push(setLabels);
    afterRoute();
  }

  function mount(scope) {
    const body = document.body, page = body?.dataset.page;
    const main = document.querySelector("main#main"), nav = document.querySelector("#main-nav");
    const header = document.querySelector("header.masthead");
    if (!main || !nav || !header || !nav.querySelector('a[href*="projects.html"]') || !body.hasAttribute("data-portfolio-clarity")) return;
    const refresh = [];
    const localize = () => { if (!scope.disposed) for (const apply of refresh) apply(); };
    const init = () => {
      configureViews(scope, main, page, refresh);
      localize();
    };
    navigation(scope, header, nav, page, refresh);
    body.setAttribute("data-folio", "");
    scope.cleanup(() => body.removeAttribute("data-folio"));
    scope.on(document, "portfolio:language", () => queueMicrotask(localize));
    scope.on(document, "portfolio:navigated", localize);
    // A direct visit can install the illustrated chapter asynchronously.
    // Observe the single ready flag instead of every camera or model frame.
    if (["photography", "equipment", "stem"].includes(page) && body.dataset.portfolioMedia !== page) {
      localize();
      const observer = new scope.MutationObserver(() => {
        if (body.dataset.portfolioMedia !== page) return;
        observer.disconnect();
        init();
      });
      observer.observe(body, {attributes:true, attributeFilter:["data-portfolio-media"]});
    } else init();
  }
  window.PORTFOLIO_PAGES.register("portfolio-layout", script, mount);
})();
