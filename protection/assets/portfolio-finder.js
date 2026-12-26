"use strict";
(() => {
  const src = document.currentScript?.src;
  if (!src || window.PORTFOLIO_FINDER || !window.HTMLDialogElement?.prototype.showModal) return;
  window.PORTFOLIO_FINDER = true;
  const base = new URL("../", src);
  const languageNames = {
    "zh-HK":"香港繁體中文", en:"English", "zh-CN":"简体中文", ja:"日本語",
    ko:"한국어", th:"ไทย", ru:"Русский",
  };
  const texts = {
    "zh-HK": {
      filters: ["全部", "章節", "本頁"], group: "搜尋範圍", menu: "導覽選單", theme: "切換外觀",
      open: "搜尋", title: "搜尋作品集", placeholder: "搜尋章節或本頁標題", clear: "清除搜尋", close: "關閉搜尋",
      here: "本頁段落", current: "目前頁面", none: "搵唔到相符項目", hint: "試吓其他關鍵字，或者清除搜尋睇返所有章節。",
      count: "共 # 項", move: "選擇", go: "前往", exit: "關閉", home: "首頁", contact: "聯絡", sitemap: "網站地圖",
    },
    en: {
      filters: ["All", "Pages", "This page"], group: "Search in", menu: "Menu", theme: "Switch appearance",
      open: "Search", title: "Search the portfolio", placeholder: "Find a page or heading", clear: "Clear search", close: "Close search",
      here: "On this page", current: "Current page", none: "No matches", hint: "Try another keyword or clear the search to browse all pages.",
      count: "# results", one: "1 result", move: "Select", go: "Open", exit: "Close", home: "Home", contact: "Contact", sitemap: "Site map",
    },
    "zh-CN": {
      filters: ["全部", "章节", "本页"], group: "搜索范围", menu: "导航菜单", theme: "切换外观",
      open: "搜索", title: "搜索作品集", placeholder: "搜索章节或本页标题", clear: "清除搜索", close: "关闭搜索",
      here: "本页内容", current: "当前页面", none: "没有匹配的结果", hint: "换个关键词，或清除搜索查看所有章节。",
      count: "共 # 项", move: "选择", go: "前往", exit: "关闭", home: "首页", contact: "联系", sitemap: "网站地图",
    },
    ja: {
      filters: ["すべて", "ページ", "このページ"], group: "検索範囲", menu: "メニュー", theme: "外観を切り替える",
      open: "検索", title: "ポートフォリオを検索", placeholder: "ページや見出しを検索", clear: "検索をクリア", close: "検索を閉じる",
      here: "このページの見出し", current: "現在のページ", none: "一致する項目がありません", hint: "別のキーワードを試すか、検索をクリアしてページ一覧をご覧ください。",
      count: "# 件", move: "選択", go: "開く", exit: "閉じる", home: "ホーム", contact: "お問い合わせ", sitemap: "サイトマップ",
    },
    ko: {
      filters: ["전체", "페이지", "현재 페이지"], group: "검색 범위", menu: "메뉴", theme: "테마 전환",
      open: "검색", title: "포트폴리오 검색", placeholder: "페이지 또는 제목 검색", clear: "검색어 지우기", close: "검색 닫기",
      here: "이 페이지의 제목", current: "현재 페이지", none: "검색 결과가 없습니다", hint: "다른 검색어를 입력하거나 검색어를 지워 전체 페이지를 확인하세요.",
      count: "검색 결과 #개", move: "선택", go: "열기", exit: "닫기", home: "홈", contact: "연락처", sitemap: "사이트맵",
    },
    th: {
      filters: ["ทั้งหมด", "หน้าเว็บ", "หน้านี้"], group: "ขอบเขตการค้นหา", menu: "เมนู", theme: "สลับธีม",
      open: "ค้นหา", title: "ค้นหาในแฟ้มผลงาน", placeholder: "ค้นหาหน้าหรือหัวข้อ", clear: "ล้างคำค้นหา", close: "ปิดการค้นหา",
      here: "หัวข้อในหน้านี้", current: "หน้าปัจจุบัน", none: "ไม่พบผลลัพธ์", hint: "ลองใช้คำอื่น หรือล้างการค้นหาเพื่อดูทุกหน้า",
      count: "# รายการ", move: "เลือก", go: "เปิด", exit: "ปิด", home: "หน้าแรก", contact: "ติดต่อ", sitemap: "แผนผังเว็บไซต์",
    },
    ru: {
      filters: ["Всё", "Страницы", "Здесь"], group: "Где искать", menu: "Меню", theme: "Сменить тему",
      open: "Поиск", title: "Поиск по портфолио", placeholder: "Страница или заголовок", clear: "Очистить поиск", close: "Закрыть поиск",
      here: "На этой странице", current: "Текущая страница", none: "Ничего не найдено", hint: "Попробуйте другое слово или очистите поиск, чтобы увидеть все страницы.",
      count: "Найдено совпадений — #", one: "1 совпадение", move: "Выбрать", go: "Открыть", exit: "Закрыть", home: "Главная", contact: "Контакты", sitemap: "Карта сайта",
    },
  };

  // These are search terms, never destinations. A result must have a real
  // same-site link in the current header or footer, or a visible local target.
  const keywords = {
    index: "home 首頁 首页 主页 ホーム 홈 หน้าแรก главная",
    about: "about profile bio 個人資料 个人资料 關於 关于 自己紹介 소개 ประวัติ обо мне",
    experience: "experience work career job 工作經驗 工作经验 職歷 职历 経歴 경력 ประสบการณ์ опыт",
    education: "education study school courses 學歷 学历 教育 學校 学校 課程 课程 学歴 학력 การศึกษา образование",
    skills: "skills technical 3d model particles endfield 技能 技巧 專業 专业 3d模型 粒子 終末地 终末地 スキル 기술 ทักษะ навыки",
    projects: "projects portfolio web website design 作品集 項目 项目 網頁 网页 網站 网站 作品 プロジェクト 프로젝트 ผลงาน проекты",
    photography: "photography photos portrait studio gallery cosplay 攝影 摄影 影相 相片 照片 人像 影樓 影楼 相簿 相册 角色扮演 写真 사진 ภาพถ่าย фотография",
    equipment: "equipment gear camera lens lighting nikon d5300 godox 相機器材 相机器材 鏡頭 镜头 燈光 灯光 機材 カメラ 장비 카메라 อุปกรณ์ กล้อง оборудование камера",
    stem: "stem lab flight aviation drone simulator coding programming tello edu aerovate 無人機編程 无人机编程 飛行實驗室 飞行实验室 模擬 模拟 ドローン 드론 โดรน дрон полёт",
    contact: "contact email 聯絡 联系 聯繫 電郵 电子邮件 電子郵件 邮箱 連絡 メール 연락 이메일 ติดต่อ อีเมล контакты почта",
    sitemap: "site map directory 網站地圖 网站地图 目錄 目录 サイトマップ 사이트맵 แผนผัง карта сайта",
  };
  const icons = {
    search: "M20.5 20.5l-5-5M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0Z",
    close: "M6 6l12 12M18 6 6 18",
    clear: "M9 9l6 6m0-6-6 6M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z",
    contact: "M3 5h18v14H3zM4 6l8 7 8-7",
    sitemap: "M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zm-3-8v4m-6 4v-4h12v4",
    page: "M6 3h8l4 4v14H6zM13 3v5h5M9 12h6M9 16h4",
    section: "M4 9h16M3 15h16M10 4 7 20M17 4l-3 16",
    home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
    enter: "M20 5v10H4m5-5-5 5 5 5",
  };
  const language = () => Object.hasOwn(texts, document.documentElement.lang) ? document.documentElement.lang : "en";
  const compact = value => String(value || "").replace(/\s+/gu, " ").trim();
  const fold = value => value.normalize("NFKC").toLowerCase();
  const normalize = value => fold(compact(value)).replace(/[\p{P}\p{Z}]/gu, " ").replace(/\s+/gu, " ").trim();
  // Match entire menu labels in any of the site's languages. They only
  // identify links we found on this page, never a URL to create.
  const chapterPhrases = new Map();
  const phraseKey = phrase => phrase.replaceAll(" ", "");
  for (const [chapter, phrases] of Object.entries({
    about: ["個人資料", "About", "个人资料", "プロフィール", "소개", "เกี่ยวกับฉัน", "Обо мне"],
    experience: ["工作經驗", "Experience", "工作经验", "職務経験", "업무 경험", "ประสบการณ์ทำงาน", "Опыт работы"],
    education: ["教育背景", "Education", "교육 배경", "การศึกษา", "Образование"],
    skills: ["專業技能", "Skills", "专业技能", "専門スキル", "전문 기술", "ทักษะเฉพาะทาง", "Профессиональные навыки"],
    projects: ["作品集", "Projects", "프로젝트", "ผลงาน", "Проекты",
      "網頁設計", "web design", "网页设计", "ウェブデザイン", "웹 디자인", "การออกแบบเว็บ", "веб-дизайн",
      "網站設計", "网站设计", "website design"],
    photography: ["攝影作品", "Photography", "摄影作品", "写真作品", "사진 작품", "ผลงานภาพถ่าย", "Фотографические работы",
      "攝影", "摄影", "写真", "사진", "ภาพถ่าย", "Фотография"],
    equipment: ["器材室", "Equipment", "機材室", "장비실", "ห้องอุปกรณ์", "Оборудование", "攝影器材", "摄影器材"],
    stem: ["STEM", "STEM 實驗室", "STEM laboratory", "STEM 实验室", "STEM ラボ", "STEM 실험실", "ห้องปฏิบัติการ STEM", "Лаборатория STEM",
      "STEM 創作", "STEM projects", "STEM 创作", "STEM 作品", "STEM 프로젝트", "โครงการ STEM", "проекты STEM"],
    contact: ["聯絡我", "联系我", "聯繫我", "contact me"],
  })) {
    for (const phrase of phrases) chapterPhrases.set(phraseKey(normalize(phrase)), chapter);
  }
  for (const copy of Object.values(texts)) {
    for (const name of ["contact", "sitemap", "home"]) {
      chapterPhrases.set(phraseKey(normalize(copy[name])), name === "home" ? "index" : name);
    }
  }

  function chapterMatch(phrase) {
    const key = phraseKey(phrase);
    const title = chapterPhrases.get(key);
    if (title) return entry => entry.name === title;
    const numbered = /^(\d{1,2})(\D.*)$/u.exec(key);
    if (numbered) {
      const expected = chapterPhrases.get(numbered[2]);
      if (expected) return entry => entry.name === expected && Number(entry.number) === Number(numbered[1]);
    }
    const ordinal = /^(?:(?:chapter|глава|บทที่)(\d{1,2})|第(\d{1,2}|[一二三四五六七八九十])章|제?(\d{1,2})장)$/u.exec(key);
    if (!ordinal) return null;
    const value = ordinal[1] || ordinal[2] || ordinal[3];
    const number = /^\d/u.test(value) ? Number(value) : "一二三四五六七八九十".indexOf(value) + 1;
    return entry => number > 0 && Number(entry.number) === number;
  }

  const node = (tag, className, attrs = {}, text = "") => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    return el;
  };
  function icon(key) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "pf-icon");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    path.setAttribute("d", icons[key]);
    svg.append(path);
    return svg;
  }
  function route(value) {
    try {
      const url = new URL(value, document.baseURI);
      if (url.origin !== base.origin || url.username || url.password || !url.pathname.startsWith(base.pathname)) return;
      const path = url.pathname.slice(base.pathname.length) || "index.html";
      const name = path.endsWith(".html") ? path.slice(0, -5) : "";
      return Object.hasOwn(keywords, name) ? name : null;
    } catch { return null; }
  }
  function allowed(link) {
    return link && !link.hasAttribute("download") && link.getAttribute("aria-disabled") !== "true" &&
      (!link.target || link.target === "_self") && route(link.getAttribute("href"));
  }

  const mediaButtons = [
    '[data-reference-media="photography"] .ref-photo-thumbs button[type="button"][data-ref-photo-select]',
    '[data-reference-media="stem"] button.ref-stem-part[type="button"][data-stem-part]',
  ].join(",");

  const tabSelectors = {
    skills:'.skills-console .skill-roster[role="tablist"] > button.skill-index-entry',
    projects:'[data-project-showcase] .showcase-tabs[role="tablist"] > button.showcase-tab'
  };
  function tabPanel(main, tab, page) {
    if (!Object.hasOwn(tabSelectors, page) || page !== document.body.dataset.page ||
        !main.contains(tab) || !tab.matches(tabSelectors[page] + '[type="button"][role="tab"]') ||
        !tab.id || tab.matches(':disabled,[aria-disabled="true"]') ||
        tab.closest('[inert],[hidden],[aria-hidden="true"],dialog') || !tab.getClientRects().length ||
        getComputedStyle(tab).visibility !== "visible") return null;
    const host = tab.closest(".skills-console, [data-project-showcase]");
    const panel = document.getElementById(tab.getAttribute("aria-controls") || "");
    return panel?.matches('[role="tabpanel"]') && panel.getAttribute("aria-labelledby") === tab.id &&
      host?.contains(panel) ? panel : null;
  }

  function readEntries(header, main, copy) {
    const pages = new Map(), sections = [], seen = new Set(), shortcuts = new Map();
    const current = route(location.href);
    const addPage = link => {
      const name = allowed(link);
      if (!name) return;
      const {hash, href} = new URL(link.href);
      if (hash && (link.closest(".footer-directory") || link.matches("a.folio-project-name"))) {
        // A directory can link to more than one section of the same chapter.
        // Never let its first fragment replace a top-level page destination.
        const label = compact(link.querySelector("[data-i18n]")?.textContent || link.textContent);
        if (label && !["#main", "#top"].includes(hash)) {
          const existing = shortcuts.get(name + hash);
          const aliases = (link.dataset.folioTerms || "").split("\n").map(normalize).filter(Boolean);
          const terms = aliases.join(" ");
          if (existing) {
            existing.aliases.push(...aliases);
            if (terms) existing.tokens += " " + terms;
          } else {
            const tokens = normalize(hash + " " + terms);
            shortcuts.set(name + hash, {name, label, link, href, hash, text:normalize(label), tokens, aliases});
          }
        }
        return;
      }
      if (pages.has(name)) return;
      const number = compact(link.querySelector(".nav-index")?.textContent) ||
        (name === "contact" ? "09" : name === "sitemap" ? "10" : "");
      const label = name === "index" ? copy.home : compact(link.querySelector("span[data-i18n]")?.textContent) ||
        (name === "contact" || name === "sitemap" ? copy[name] : compact(link.textContent));
      if (!label) return;
      pages.set(name, {
        name, number, label, link, href, active: name === current,
        text: normalize(label), tokens: normalize([name, keywords[name], number, number ? Number(number) : ""].join(" ")),
      });
    };
    header.querySelectorAll("#main-nav a[data-internal][href]").forEach(addPage);
    header.querySelectorAll("a.brand[href]").forEach(addPage);
    for (const link of main.querySelectorAll(".folio-projects a.folio-project-name[href]")) {
      if (link.getClientRects().length && !link.closest("[hidden], [inert], [aria-hidden=true]")) addPage(link);
    }
    document.querySelectorAll("footer a[data-internal][href]").forEach(addPage);

    // Read only the available tab controls. An inactive panel can hold a
    // long article and links that should not become independent results.
    const panels = new Set();
    if (Object.hasOwn(tabSelectors, current)) {
      for (const tab of main.querySelectorAll(tabSelectors[current])) {
        const target = tabPanel(main, tab, current);
        if (!target || panels.has(target)) continue;
        const name = compact(tab.getAttribute("aria-label") || tab.title || tab.textContent);
        if (!name) continue;
        const model = current === "skills" ? compact(tab.getAttribute("aria-description")) : "";
        const label = model && normalize(model) !== normalize(name) ? name + " · " + model : name;
        const alias = normalize(name.replace(/^\d{2}\s+/u, ""));
        const context = compact(tab.closest('[role="tablist"]').getAttribute("aria-label")) || pages.get(current)?.label;
        sections.push({tab, target, label, context, alias, text:normalize(label), tokens:alias});
        panels.add(target);
      }
    }
    for (const heading of main.querySelectorAll("h1, h2, h3, .edu-course-ledger details > summary")) {
      if (heading.closest("[hidden], [inert], [aria-hidden=true], dialog, [data-carousel], .folio-projects") ||
          !heading.getClientRects().length || getComputedStyle(heading).visibility !== "visible") continue;
      if (heading.matches(".showcase-title, .skill-item h2") && panels.has(heading.closest('[role="tabpanel"]'))) continue;
      const course = heading.matches("summary") ? heading.parentElement : null;
      const target = course || heading.closest("section[id], article[id]") || heading;
      if (seen.has(target) || (target.id && document.getElementById(target.id) !== target)) continue;
      const label = compact(course ? [...heading.childNodes].map(child => child.textContent).join(" ") :
        heading.textContent).slice(0, 140);
      if (!label) continue;
      seen.add(target);
      sections.push({label, target, heading, text: normalize(label), tokens: normalize(target.id)});
    }
    // Only index a photograph or diagram selection when its own translated
    // control is present. Never index hidden chapters, form fields or drafts.
    if (current === document.body.dataset.portfolioMedia) {
      for (const button of main.querySelectorAll(mediaButtons)) {
        if (button.disabled || !button.getClientRects().length || button.closest('[hidden], [inert], [aria-hidden="true"]')) continue;
        const gallery = button.closest(".ref-photo-gallery");
        const slide = gallery && [...gallery.querySelectorAll("[data-ref-photo-slide]")].find(
          item => item.dataset.refPhotoSlide === button.dataset.refPhotoSelect);
        const title = slide?.querySelector("figcaption strong") || button.querySelector(".ref-stem-part-heading [data-ref-copy]");
        const label = compact(title?.textContent);
        if (!label) continue;
        const alias = gallery ? normalize(button.textContent) : "";
        sections.push({label, target:gallery || button, button, text:normalize(label), tokens:alias,
          alias, context:pages.get(current)?.label});
      }
    }
    const extra = [];
    for (const item of shortcuts.values()) {
      if (item.name === current) {
        const section = document.getElementById(item.hash.slice(1));
        // In a split chapter the destination can be in an inactive view.
        // Follow its existing directory link without indexing hidden text.
        const inactive = section?.closest("[data-folio-off]");
        if ((!section?.getClientRects().length && !inactive) ||
            sections.some(entry => entry.target === section || entry.heading === section)) continue;
      }
      item.context = pages.get(item.name)?.label;
      extra.push(item);
    }
    return [...pages.values(), ...sections, ...extra];
  }

  function matches(entries, phrase) {
    if (!phrase) return entries;
    const words = phrase.split(" ");
    const chapter = chapterMatch(phrase);
    const ranked = [];
    for (const entry of entries) {
      const direct = chapter && entry.link && !entry.hash && chapter(entry);
      const combined = entry.text + " " + entry.tokens;
      if (!direct && !words.every(word => combined.includes(word))) continue;
      // An exact translated label such as "Flight lab" ranks ahead of
      // the general STEM page that happens to contain both keywords.
      const exact = direct || entry.text === phrase || entry.number === phrase || entry.alias === phrase || entry.aliases?.includes(phrase);
      const score = exact ? 0 : entry.text.startsWith(phrase) ? 1 :
        entry.text.includes(phrase) ? 2 : entry.name === phrase ? 3 : 4;
      ranked.push({entry, score});
    }
    return ranked.sort((a, b) => a.score - b.score).map(item => item.entry);
  }

  let graphemes;
  function highlight(el, label, phrase) {
    if (!phrase) return;
    const text = fold(label), ranges = [];
    for (const term of text.includes(phrase) ? [phrase] : phrase.split(" ")) {
      const start = text.indexOf(term);
      if (start >= 0) ranges.push([start, start + term.length]);
    }
    if (!ranges.length) return;
    // Match full-width input and separate words without changing the label
    // or splitting a letter from its combining marks (e.g. Thai vowels).
    if (typeof Intl.Segmenter === "function") graphemes ??= new Intl.Segmenter();
    const parts = [];
    let offset = 0;
    for (const part of graphemes?.segment(label) || label) {
      const value = part.segment ?? part, end = offset + fold(value).length;
      const hit = ranges.some(([a,b]) => a < end && b > offset);
      const previous = parts.at(-1);
      if (previous?.hit === hit) previous.value += value;
      else parts.push({hit, value});
      offset = end;
    }
    el.replaceChildren(...parts.map(part => part.hit ? node("mark", "", {}, part.value) : part.value));
  }

  function mount(scope) {
    const header = document.querySelector(".masthead");
    const nav = header?.querySelector("#main-nav.main-nav");
    const main = document.querySelector("main#main");
    if (!route(location.href) || !document.body.matches("[data-page]:not([data-protected-gate])") ||
        !nav?.querySelector("a[data-internal] .nav-index") || !main || header.hasAttribute("data-portfolio-find")) return;
    const brand = header.querySelector(":scope > a.brand");
    const menu = header.querySelector(":scope > .menu-toggle");
    const tools = header.querySelector(":scope > .header-tools");
    const theme = tools?.querySelector(".theme-toggle");
    const fits = brand && menu && theme && tools.querySelector(".languages") && nav.parentNode === header;
    const addMenuName = fits && !menu.hasAttribute("aria-label");
    const addThemeName = fits && !theme.hasAttribute("aria-label");
    const abort = new AbortController();
    const on = (target, type, callback, options = {}) =>
      target?.addEventListener(type, callback, { ...options, signal: abort.signal });
    // Engines may consider a sliver of a focused link visible. Keep the
    // entire label in view without moving the toolbar or the page behind it.
    function revealChapter(link) {
      if (!link?.matches("a:focus-visible") || !nav.contains(link) || menu.getAttribute("aria-expanded") !== "true" ||
          !menu.offsetWidth || nav.scrollHeight <= nav.clientHeight) return;
      const box = nav.getBoundingClientRect(), item = link.getBoundingClientRect();
      const bottom = box.bottom - (parseFloat(getComputedStyle(nav).scrollPaddingBottom) || 3);
      const distance = item.top < box.top + 3 ? item.top - box.top - 3 : Math.max(0, item.bottom - bottom);
      if (distance) nav.scrollTop += distance;
    }
    if (fits) on(nav, "focusin", event => revealChapter(event.target.closest("a")));
    // Supply full spoken names for abbreviated labels. Existing names supplied
    // by the document or its language controls remain authoritative.
    const labels = [];
    function defaultAttribute(target, attr, value) {
      if (target.hasAttribute(attr)) return;
      target.setAttribute(attr, value);
      labels.push([target, attr, value]);
    }
    // Firefox can insert an extra stop on the scroll container before the
    // first link. The links already expose every item to keyboard users.
    if (fits && nav.querySelector("a[href]")) defaultAttribute(nav, "tabindex", "-1");
    const languages = header.querySelector(".languages");
    for (const button of languages?.querySelectorAll("button[data-language]") || []) {
      const code = button.dataset.language;
      if (!Object.hasOwn(languageNames, code)) continue;
      const name = languageNames[code], short = compact(button.textContent);
      defaultAttribute(button, "lang", code);
      defaultAttribute(button, "title", name);
      if (!button.hasAttribute("aria-labelledby")) {
        // Voice control needs a visible abbreviation as a separate word.
        // Avoid repeating a single character or an already complete name.
        const full = name.toLowerCase(), visible = short.toLowerCase();
        const included = short.length === 1 ? full.includes(visible) : full === visible;
        const spoken = short && !included ? short + " · " + name : name;
        defaultAttribute(button, "aria-label", spoken);
      }
    }
    on(languages, "keydown", event => {
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const buttons = [...languages.querySelectorAll("button[data-language]:enabled")].filter(b => b.getClientRects().length);
      const index = buttons.indexOf(event.target);
      if (index < 0 || buttons.length < 2) return;
      const next = {ArrowLeft:index - 1, ArrowRight:index + 1, Home:0, End:buttons.length - 1};
      if (!Object.hasOwn(next, event.key)) return;
      event.preventDefault();
      buttons[(next[event.key] + buttons.length) % buttons.length].focus();
    });
    let strings = texts[language()], entries = [], results = [], selected = -1, restoreFocus;
    let disposed = false, frame = 0, filter = 0, followKeys = false;
    const optionId = i => "pf-option-" + i;
    const trigger = node("button", "pf-trigger", {
      type: "button", "aria-haspopup": "dialog", "aria-controls": "portfolio-finder", "aria-expanded": "false",
      "aria-keyshortcuts": "Control+K Meta+K /",
    });
    const triggerLabel = node("span", "pf-trigger-label");
    trigger.append(icon("search"), triggerLabel, node("kbd", "pf-keys", {"aria-hidden":"true"}, "/"));
    header.dataset.portfolioFind = fits ? "full" : "inline";
    if (fits) brand.after(trigger);
    else nav.prepend(trigger);

    const dialog = node("dialog", "pf-dialog", { id:"portfolio-finder", "aria-modal":"true" });
    const top = node("div", "pf-search");
    const input = node("input", "pf-input", {
      type: "text", inputmode: "search", enterkeyhint: "go", role: "combobox", maxlength: "120",
      autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false",
      "aria-controls": "pf-list", "aria-expanded": "true", "aria-autocomplete": "list",
    });
    const clear = node("button", "pf-clear", {type:"button"});
    clear.hidden = true;
    clear.append(icon("clear"));
    const close = node("button", "pf-close", {type:"button"});
    close.append(icon("close"));
    top.append(icon("search"), input, clear, close);
    const filters = node("div", "pf-filters", {role:"group"});
    const choices = strings.filters.map((label, index) => {
      const button = node("button", "pf-filter", {
        type: "button", "aria-pressed": String(index === filter), "aria-controls": "pf-list",
      }, label);
      on(button, "click", event => {
        filter = index;
        render();
        if (event.detail === 0) button.focus({preventScroll:true});
      });
      filters.append(button);
      return button;
    });
    const list = node("div", "pf-list", {id:"pf-list",role:"listbox"});
    const empty = node("div", "pf-empty");
    const foot = node("div", "pf-foot");
    const count = node("span", "pf-count", {role:"status", "aria-atomic":"true"});
    const hints = node("span", "pf-hints", {"aria-hidden":"true"});
    foot.append(count, hints);
    dialog.append(top, filters, list, empty, foot);
    document.body.append(dialog);

    function refresh() {
      strings = texts[language()];
      triggerLabel.textContent = strings.open;
      fitMenu();
      if (addMenuName) menu.setAttribute("aria-label", strings.menu);
      if (addThemeName) theme.setAttribute("aria-label", strings.theme);
      filters.setAttribute("aria-label", strings.group);
      choices.forEach((choice, i) => { choice.textContent = strings.filters[i]; });
      trigger.setAttribute("aria-label", strings.title);
      trigger.title = strings.title + "  ( / )";
      for (const el of [dialog, input, list]) el.setAttribute("aria-label", strings.title);
      input.placeholder = strings.placeholder;
      for (const [button, label] of [[close, strings.close], [clear, strings.clear]]) {
        button.setAttribute("aria-label", label);
        button.title = label;
      }
      hints.replaceChildren();
      for (const [keys, hint] of [["↑ ↓", strings.move], ["↵", strings.go], ["Esc", strings.exit]]) {
        hints.append(node("kbd", "pf-keys", {}, keys), node("span", "", {}, hint));
      }
      empty.replaceChildren(node("strong", "", {}, strings.none), node("p", "", {}, strings.hint));
      if (dialog.open) {
        entries = readEntries(header, main, strings);
        render();
        fitViewport();
      }
    }

    // Keep keyboard selection visible when a rotation or virtual keyboard
    // changes the size of the list. Leave the page and search field in place.
    function revealSelection() {
      if (!followKeys || document.activeElement !== input) return;
      const option = list.children[selected];
      if (!option) return;
      const row = option.getBoundingClientRect(), box = list.getBoundingClientRect();
      const delta = row.height > box.height || row.top < box.top ? row.top - box.top :
        Math.max(0, row.bottom - box.bottom);
      if (Math.abs(delta) > 0.5) list.scrollTop += delta;
    }
    function select(index, scroll = false) {
      followKeys = scroll;
      if (index === selected) return revealSelection();
      const prev = dialog.querySelector('[aria-selected="true"]');
      if (prev) prev.setAttribute("aria-selected", "false");
      selected = index;
      if (index < 0) { input.removeAttribute("aria-activedescendant"); return; }
      const option = document.getElementById(optionId(index));
      if (!option) return;
      option.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", option.id);
      revealSelection();
    }

    function render() {
      filters.hidden = !entries.some(entry => entry.target);
      if (filters.hidden) filter = 0;
      choices.forEach((button, i) => button.setAttribute("aria-pressed", String(filter === i)));
      const source = filter ? entries.filter(entry => filter === 1 ? entry.link : entry.target) : entries;
      const phrase = normalize(input.value);
      results = matches(source, phrase);
      clear.hidden = !input.value;
      empty.hidden = !!results.length;
      count.textContent = results.length === 1 && strings.one || strings.count.replace("#", results.length);
      selected = -1;
      input.removeAttribute("aria-activedescendant");
      list.replaceChildren();
      const fragment = document.createDocumentFragment();
      for (const [index, item] of results.entries()) {
        const option = node("div", "pf-option", {role:"option", id:optionId(index), "data-finder-index":index, "aria-selected":"false"});
        const key = node("span", "pf-symbol", {"aria-hidden":"true"});
        if (item.number) key.textContent = item.number;
        else {
          const symbol = item.name === "index" ? "home" : ["contact", "sitemap"].includes(item.name) ? item.name : "page";
          key.append(icon(item.link && !item.hash ? symbol : "section"));
        }
        const label = node("span", "pf-label", {}, item.label);
        highlight(label, item.label, phrase);
        option.append(key, label);
        if (item.context || (!item.link && filter !== 2) || item.active) {
          option.append(node("span", "pf-context", {}, item.context || (item.link ? strings.current : strings.here)));
        }
        option.append(icon("enter"));
        fragment.append(option);
      }
      list.append(fragment);
      list.scrollTop = 0;
      if (results.length) select(0);
    }

    // At pinch zoom, part of the normal toolbar can be outside the visual
    // viewport. Reposition the existing menu, keeping its links and tab order.
    function clearMenuFit() {
      if (!header.hasAttribute("data-pf-menu")) return;
      delete header.dataset.pfMenu;
      for (const key of ["width", "height", "left", "top", "scale"]) {
        header.style.removeProperty("--pf-menu-" + key);
      }
    }
    function fitMenu() {
      const viewport = window.visualViewport;
      if (disposed || !fits || menu.getAttribute("aria-expanded") !== "true") return clearMenuFit();
      if (!(viewport?.scale > 1.01) || !viewport.width || !viewport.height || !menu.offsetWidth) {
        clearMenuFit();
        revealChapter(document.activeElement);
        return;
      }
      if (header.dataset.pfMenu !== strings.menu) header.dataset.pfMenu = strings.menu;
      header.style.setProperty("--pf-menu-scale", viewport.scale);
      const sizes = {width:viewport.width, height:viewport.height, left:viewport.offsetLeft, top:viewport.offsetTop};
      for (const [key, value] of Object.entries(sizes)) header.style.setProperty("--pf-menu-" + key, value + "px");
      revealChapter(document.activeElement);
    }
    if (fits) on(document, "focusin", event => {
      const field = event.target;
      if (menu.getAttribute("aria-expanded") === "true" && menu.offsetWidth &&
          !menu.contains(field) && !nav.contains(field) &&
          (header.hasAttribute("data-pf-menu") || !header.contains(field))) menu.click();
      if (!(window.visualViewport?.scale > 1.01) || !menu.offsetWidth || !header.contains(field) ||
          !field.matches(":focus-visible") || nav.contains(field)) return;
      requestAnimationFrame(() => {
        if (disposed || document.activeElement !== field) return;
        const r = field.getBoundingClientRect(), v = window.visualViewport;
        if (r.left < v.offsetLeft || r.right > v.offsetLeft + v.width ||
            r.top < v.offsetTop || r.bottom > v.offsetTop + v.height) {
          field.scrollIntoView({block:"center", inline:"center", behavior:"instant"});
        }
      });
    });

    function fitViewport() {
      fitMenu();
      if (!dialog.open) return;
      const viewport = window.visualViewport;
      const height = viewport?.height || innerHeight;
      // Pinching the page also changes the visible width and horizontal
      // origin. Keep the input, results and Close inside that same area.
      const zoomed = viewport?.scale > 1.01;
      dialog.toggleAttribute("data-zoomed", zoomed);
      if (zoomed) {
        dialog.style.setProperty("--pf-width", viewport.width + "px");
        dialog.style.setProperty("--pf-left", viewport.offsetLeft + "px");
      }
      const unit = parseFloat(getComputedStyle(dialog).fontSize) || 16;
      const narrow = dialog.clientWidth < unit * 17.5;
      dialog.style.setProperty("--pf-height", height + "px");
      dialog.style.setProperty("--pf-offset", (viewport?.offsetTop || 0) + "px");
      dialog.toggleAttribute("data-compact", height <= Math.max(300, unit * 14));
      dialog.toggleAttribute("data-narrow", narrow);
      input.placeholder = narrow ? strings.open : strings.placeholder;
      revealSelection();
    }
    function scheduleFit() {
      if (!frame && (dialog.open || (fits && menu.getAttribute("aria-expanded") === "true"))) {
        frame = requestAnimationFrame(() => { frame = 0; fitViewport(); });
      }
    }
    function reset() {
      input.value = "";
      filter = 0;
      entries = results = [];
      list.replaceChildren();
      selected = -1;
      input.removeAttribute("aria-activedescendant");
      trigger.setAttribute("aria-expanded", "false");
      document.documentElement.classList.remove("portfolio-finder-open");
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }
    function dismiss(restore = true) {
      if (!dialog.open) return;
      dialog.close();
      reset();
      if (restore && restoreFocus?.isConnected) {
        // A film may fail or recover while the search dialog is open.
        // Follow the same replacement control as an unobscured player.
        let target = restoreFocus;
        if (!target.getClientRects().length) {
          const tools = target.closest("[data-ref-film-tools]");
          target = tools?.querySelector('[data-film="retry"]:not([hidden])') ||
            tools?.parentElement?.querySelector("video[data-ref-video]") || trigger;
        }
        target.focus({preventScroll:true});
      }
      restoreFocus = null;
    }
    function open() {
      if (disposed || dialog.open || !main.isConnected || document.documentElement.classList.contains("portfolio-session-checking") ||
          document.querySelector("dialog[open]")) return;
      if (menu?.getAttribute("aria-expanded") === "true") menu.click();
      restoreFocus = document.activeElement === document.body ? trigger : document.activeElement;
      entries = readEntries(header, main, strings);
      render();
      trigger.setAttribute("aria-expanded", "true");
      document.documentElement.classList.add("portfolio-finder-open");
      dialog.showModal();
      fitViewport();
      // A hidden dialog can retain the previous scroll offset even after
      // the list was rebuilt. Start each new search at the selected item.
      dialog.scrollTop = 0;
      list.scrollTop = 0;
      filters.scrollLeft = 0;
      input.focus({preventScroll:true});
    }
    // At pinch zoom the layout viewport can contain a result that is still
    // entirely outside the visible area. Native scrolling can pan both axes.
    function revealMagnified(element) {
      const viewport = window.visualViewport;
      if (!element || !viewport || viewport.scale <= 1.01) return false;
      const wide = element.getBoundingClientRect().width > viewport.width;
      element.scrollIntoView({
        block:"center",
        inline:wide && !element.matches("img") ? "start" : "center",
        behavior:"instant"
      });
      // Scroll padding is based on the full layout. After panning, the
      // sticky header may already be outside the visual viewport.
      const box = element.getBoundingClientRect(), bar = header.getBoundingClientRect();
      const top = Math.max(viewport.offsetTop, bar.width >= document.documentElement.clientWidth - 2 ? bar.bottom : 0);
      const height = viewport.offsetTop + viewport.height - top;
      if (height > 0) {
        const middle = (height - box.height) / 2;
        const gap = box.top - top - (element.matches("img") ? middle : Math.max(0, middle));
        if (Math.abs(gap) > 1) window.scrollBy({top:gap, behavior:"instant"});
      }
      return true;
    }

    function revealHeading(heading, section) {
      if (revealMagnified(heading)) return;
      if (section) section.scrollIntoView({block:"start", behavior:"instant"});
      const box = heading.getBoundingClientRect(), bar = header.getBoundingClientRect();
      const top = bar.width >= document.documentElement.clientWidth - 2 ? bar.bottom : 0;
      if (box.top < top - 1 || box.bottom > innerHeight + 1) {
        heading.scrollIntoView({block:"start", behavior:"instant"});
      }
    }

    // A fragment links to a whole section. Its matched heading can be
    // several screens into it. After the router positions that fragment,
    // follow just this selection, unless the reader has already moved on.
    let fragment;
    const stopFollowing = () => { fragment = null; };
    for (const type of ["pointerdown", "touchstart", "wheel", "keydown"]) {
      on(window, type, stopFollowing, {capture:true, passive:true});
    }
    on(window, "popstate", () => {
      const pending = fragment;
      if (!pending) return;
      queueMicrotask(() => {
        if (pending !== fragment) return;
        stopFollowing();
        const {heading, hash} = pending;
        if (!disposed && !main.inert && !dialog.open && location.hash === hash &&
            document.activeElement === heading && main.contains(heading)) revealHeading(heading);
      });
    });

    function visit(index) {
      const item = results[index];
      if (!item || !dialog.open) return;
      dismiss(false);
      if (item.link) {
        // Let the original link pass through the session guard and the page
        // router. Never follow a stale, foreign or rewritten destination.
        if (item.link.isConnected && item.link.href === item.href && allowed(item.link) === item.name) item.link.click();
      } else if (item.button) {
        const {button, target} = item;
        if (!main.contains(target) || !target.contains(button) || !button.matches(mediaButtons) ||
            button.disabled || !button.getClientRects().length || button.closest('[inert], [hidden], [aria-hidden="true"]')) return;
        button.click();
        target.focus({preventScroll:true});
        if (revealMagnified(target.querySelector("[data-ref-photo-slide]:not([hidden]) img, .ref-stem-part-heading") || target)) return;
        const bar = header.getBoundingClientRect(), rect = target.getBoundingClientRect();
        const top = bar.width >= document.documentElement.clientWidth - 2 ? bar.bottom : 0;
        const offset = top + Math.max(12, (innerHeight - top - rect.height) / 2);
        window.scrollBy({top:rect.top - offset, behavior:"instant"});
      } else if (item.tab) {
        const {tab, target} = item;
        if (tabPanel(main, tab, route(location.href)) !== target) {
          trigger.focus({preventScroll:true});
          return;
        }
        tab.click();
        if (!tab.isConnected || tab.getAttribute("aria-selected") !== "true") return;
        tab.focus({preventScroll:true});
        // The console can translate a newly selected caption in a microtask.
        // Measure it after wrapping, and leave a subsequent focus change alone.
        requestAnimationFrame(() => {
          if (disposed || dialog.open || main.inert || document.activeElement !== tab ||
              tab.getAttribute("aria-selected") !== "true") return;
          if (revealMagnified(tab)) return;
          const preview = tab.closest(".skills-console")?.querySelector(".skill-model") || target;
          const rect = preview.getBoundingClientRect(), button = tab.getBoundingClientRect();
          const bar = header.getBoundingClientRect();
          const top = bar.width >= document.documentElement.clientWidth - 2 ? bar.bottom : 0;
          const start = Math.min(rect.top, button.top), end = Math.max(rect.bottom, button.bottom);
          const offset = top + Math.max(8, (innerHeight - top - (end - start)) / 2);
          window.scrollBy({top:Math.max(start - offset, button.bottom - innerHeight + 8), behavior:"instant"});
        });
      } else if (item.target.isConnected && item.heading.isConnected && item.heading.getClientRects().length) {
        if (item.heading.matches("summary") && item.target.matches("details")) item.target.open = true;
        const id = encodeURIComponent(item.target.id);
        if (id && location.hash !== "#" + id) {
          fragment = {heading:item.heading, hash:"#" + id};
          location.hash = id;
        }
        const temporary = !item.heading.hasAttribute("tabindex") && !item.heading.matches("summary");
        if (temporary) item.heading.tabIndex = -1;
        item.heading.focus({preventScroll:true});
        if (temporary) item.heading.addEventListener("blur", () => item.heading.removeAttribute("tabindex"), {once:true});
        revealHeading(item.heading, item.target);
      }
    }

    function shortcut(event) {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.repeat || event.altKey || event.shiftKey) return;
      const modifier = event.metaKey || event.ctrlKey;
      if (!(modifier && event.key.toLowerCase() === "k") && !(event.key === "/" && !modifier)) return;
      if (dialog.open || event.target?.isContentEditable || event.target?.closest?.(
        "input, textarea, select, [contenteditable], [role=textbox], [role=combobox], [role=slider], [role=application], dialog, [aria-modal=true]"
      )) return;
      const modal = '[aria-modal="true"]:not([hidden], [aria-hidden="true"])';
      if (document.querySelector("dialog[open]") || [...document.querySelectorAll(modal)].some(el =>
        el.getClientRects().length && getComputedStyle(el).visibility !== "hidden")) return;
      event.preventDefault();
      open();
    }
    // A pinch changes the visible rectangle without changing the page
    // layout. Tab may otherwise expose just a sliver of the next control.
    function panForTab(field, view, toolbar) {
      const box = field.getBoundingClientRect(), bar = header.getBoundingClientRect();
      const rail = bar.width < document.documentElement.clientWidth - 2;
      const left = Math.max(view.offsetLeft, !toolbar && rail ? bar.right : 0);
      const top = Math.max(view.offsetTop, !toolbar && !rail ? bar.bottom : 0);
      if (box.left >= left && box.right <= view.offsetLeft + view.width &&
          box.top >= top && box.bottom <= view.offsetTop + view.height) return;

      const align = toolbar ? "nearest" : "center";
      const inline = box.width > view.width ? "start" : align;
      // On a short phone the layout's sticky-header padding can exceed
      // the entire visible height. Ignore it for this instant pan only.
      const style = document.documentElement.style;
      const adjust = !rail && !style.scrollPaddingBlockStart;
      try {
        if (adjust) style.scrollPaddingBlockStart = "0px";
        field.scrollIntoView({block:align, inline, behavior:"instant"});
      } finally {
        if (adjust) style.removeProperty("scroll-padding-block-start");
      }
    }

    // Native Tab scrolling may show only the first line of a message field
    // or leave the video behind a sticky header. Adjust only the gap that
    // remains after focus settles. Pointer, modal and reader scrolls stay put.
    function keepFocusVisible(event) {
      if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.isComposing || event.defaultPrevented) return;
      requestAnimationFrame(() => {
        const field = document.activeElement, viewport = window.visualViewport;
        if (disposed || event.defaultPrevented || document.hidden || main.inert || !field) return;
        const magnified = viewport?.scale > 1.01;
        const toolbar = magnified && (field.matches("a.skip") || (header.contains(field) && !nav.contains(field)));
        if (!(toolbar || main.contains(field) || field.closest("footer.footer")) ||
            !field.matches("textarea, input, select, video[controls], button, summary, a[href], [role=tabpanel], .ref-photo-gallery") ||
            field.closest("dialog, [aria-modal=true], [inert]")) return;
        if (viewport && viewport.scale !== 1) {
          if (!magnified) return;
          panForTab(field, viewport, toolbar);
          if (toolbar) return;
        }
        const rect = field.getBoundingClientRect(), bar = header.getBoundingClientRect();
        const start = Math.max(viewport?.offsetTop || 0, bar.width >= document.documentElement.clientWidth - 2 ? bar.bottom : 0);
        const end = viewport ? viewport.offsetTop + viewport.height : innerHeight;
        const room = end - start - rect.height;
        const margin = magnified && room >= 0 ? Math.min(8, room / 2) : 8;
        const top = start + margin, bottom = end - margin;
        if (bottom <= top || !rect.height) return;
        // A tall group starts at its heading. Native playback controls live
        // at the opposite edge, including on short landscape screens.
        const tall = rect.height > bottom - top;
        const gap = tall && !field.matches("video[controls]") ? rect.top - top :
          rect.bottom > bottom || tall ? rect.bottom - bottom : Math.min(0, rect.top - top);
        if (Math.abs(gap) > 1) window.scrollBy({top:gap, behavior:"instant"});
      });
    }
    function dialogKeys(event) {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape") { event.preventDefault(); dismiss(); return; }
      if (event.key === "Tab") {
        const last = filters.hidden ? close : choices.at(-1);
        if (event.shiftKey && document.activeElement === input) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); input.focus(); }
        return;
      }
      if (choices.includes(event.target) && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        input.focus({preventScroll:true});
        if (results.length) select(event.key === "ArrowUp" ? results.length - 1 : 0, true);
        return;
      }
      if (event.target !== input || !results.length || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.key === "Enter") {
        event.preventDefault();
        visit(selected);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        select((selected + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length, true);
      }
    }
    on(trigger, "click", open);
    on(close, "click", () => dismiss());
    on(clear, "click", () => { input.value = ""; filter = 0; render(); input.focus(); });
    on(input, "input", render);
    on(filters, "pointerdown", event => {
      if (event.pointerType === "mouse" && document.activeElement === input) event.preventDefault();
    });
    // A manual scroll takes precedence until the next arrow key.
    on(list, "wheel", () => { followKeys = false; }, {passive:true});
    on(list, "pointerdown", event => {
      followKeys = false;
      if (event.pointerType === "mouse" && event.target.closest("[data-finder-index]")) event.preventDefault();
    });
    on(list, "pointermove", event => {
      const option = event.target.closest("[data-finder-index]");
      if (option && event.pointerType === "mouse" && (event.movementX || event.movementY)) {
        select(Number(option.dataset.finderIndex));
      }
    });
    on(list, "click", event => {
      const option = event.target.closest("[data-finder-index]");
      if (option) visit(Number(option.dataset.finderIndex));
    });
    on(dialog, "keydown", dialogKeys);
    on(dialog, "cancel", event => { event.preventDefault(); dismiss(); });
    on(dialog, "close", () => { if (!dialog.open) reset(); });
    on(dialog, "click", event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dismiss();
    });
    on(window, "keydown", shortcut);
    on(window, "keydown", keepFocusVisible);
    on(window, "resize", scheduleFit);
    on(window.visualViewport, "resize", scheduleFit);
    on(window.visualViewport, "scroll", scheduleFit);
    on(window, "pagehide", () => dismiss(false));
    // Allow the current chapter to finish replacing its translated labels.
    on(document, "portfolio:language", () => queueMicrotask(() => { if (!disposed) refresh(); }));
    on(document, "portfolio:navigated", () => { dismiss(false); refresh(); });
    const observer = new MutationObserver(changes => {
      if (changes.some(change => change.target === menu)) fitMenu();
      if (document.documentElement.classList.contains("portfolio-session-checking")) dismiss(false);
      if (strings !== texts[language()] || (dialog.open && changes.some(change => change.attributeName === "data-portfolio-media"))) refresh();
    });
    observer.observe(document.documentElement, {attributes:true, attributeFilter:["class", "lang"]});
    if (fits) observer.observe(menu, {attributes:true, attributeFilter:["aria-expanded"]});
    observer.observe(document.body, {attributes:true, attributeFilter:["data-portfolio-media"]});
    refresh();

    function dispose() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      clearMenuFit();
      if (frame) cancelAnimationFrame(frame);
      abort.abort();
      dismiss(false);
      dialog.remove();
      trigger.remove();
      for (const [target, attr, value] of labels) {
        if (target.getAttribute(attr) === value) target.removeAttribute(attr);
      }
      if (addMenuName && menu.getAttribute("aria-label") === strings.menu) menu.removeAttribute("aria-label");
      if (addThemeName && theme.getAttribute("aria-label") === strings.theme) theme.removeAttribute("aria-label");
      delete header.dataset.portfolioFind;
    }
    scope?.cleanup(dispose);
    return dispose;
  }

  if (window.PORTFOLIO_PAGES?.register) {
    window.PORTFOLIO_PAGES.register("portfolio-finder", src, mount);
  } else {
    let dispose = mount();
    document.addEventListener("portfolio:navigated", () => {
      dispose?.();
      dispose = mount();
    });
  }
})();
