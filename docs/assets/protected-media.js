"use strict";
(() => {
  if (window.PORTFOLIO_REFERENCE_MEDIA) return;
  const script = document.currentScript?.src;
  if (!script) return;
  const base = new URL("../", script);
  const chapters = new Set(["photography", "equipment", "stem"]);
  const factories = new Map(), waiting = new Set(), requested = new Map();
  const sources = {"photo-gaze": {"file": "cosplay-sword-portrait.webp", "title": "Cosplayer with sword", "author": "taymtaym", "source": "https://commons.wikimedia.org/wiki/File:Cosplayer_with_sword.jpg", "license": "CC BY 2.0", "license_url": "https://creativecommons.org/licenses/by/2.0/", "changes": "Resized and converted from JPEG to WebP; original watermark retained."}, "photo-prop": {"file": "cosplay-keqing-prop.webp", "title": "Cosplay of Keqing with sword (ICIC, 2022)", "author": "Leiem", "source": "https://commons.wikimedia.org/wiki/File:Cosplay_of_Keqing_with_sword_(ICIC,_2022).jpg", "license": "CC BY-SA 4.0", "license_url": "https://creativecommons.org/licenses/by-sa/4.0/", "changes": "Resized and converted from JPEG to WebP. Image adaptation remains CC BY-SA 4.0."}, "photo-costume": {"file": "cosplay-raiden-costume.webp", "title": "Comikaze 2015 - Raiden (22467977698)", "author": "RyC - Behind The Lens", "source": "https://commons.wikimedia.org/wiki/File:Comikaze_2015_-_Raiden_(22467977698).jpg", "license": "CC BY 2.0", "license_url": "https://creativecommons.org/licenses/by/2.0/", "changes": "Resized and converted from JPEG to WebP."}, "studio-photo": {"file": "studio-lighting.webp", "title": "Behind the Scene Production of a Video Content", "author": "MART PRODUCTION", "source": "https://www.pexels.com/photo/behind-the-scene-production-of-a-video-content-7335420/", "license": "Pexels License", "license_url": "https://www.pexels.com/license/", "changes": "Resized and converted from JPEG to WebP."}, "studio-video": {"file": "studio-lighting-demo.mp4", "title": "Professional Portrait Photoshoot Behind the Scenes", "author": "Airam Dato-on", "source": "https://www.pexels.com/video/professional-portrait-photoshoot-behind-the-scenes-31512161/", "license": "Pexels License", "license_url": "https://www.pexels.com/license/", "changes": "Resized to 960x540, encoded H.264, audio omitted, entire 8.51 second footage retained. Poster extracted at 3 seconds."}, "tello": {"file": "tello-reference.jpg", "title": "Ryze Tello", "author": "SimonWaldherr", "source": "https://commons.wikimedia.org/wiki/File:Ryze_Tello.jpg", "license": "CC BY-SA 4.0", "changes": "Resized to 1280px via Wikimedia thumbnail; otherwise unaltered.", "license_url": "https://creativecommons.org/licenses/by-sa/4.0/"}, "classroom": {"file": "tello-classroom.jpg", "title": "Ryze Tello and Tello EDUs (1-19-2026)", "author": "ZLEA", "source": "https://commons.wikimedia.org/wiki/File:Ryze_Tello_and_Tello_EDUs_(1-19-2026).jpg", "license": "CC BY-SA 4.0", "changes": "Resized to 1280px via Wikimedia thumbnail; otherwise unaltered.", "license_url": "https://creativecommons.org/licenses/by-sa/4.0/"}, "components": {"file": "drone-components.jpg", "title": "S5go topview", "author": "SKsiddhartthan", "source": "https://commons.wikimedia.org/wiki/File:S5go_topview.jpg", "license": "CC BY-SA 4.0", "changes": "Resized to 1280px via Wikimedia thumbnail; otherwise unaltered.", "license_url": "https://creativecommons.org/licenses/by-sa/4.0/"}, "programming": {"file": "drone-programming.jpg", "title": "Autonomous Quadcopter Project 01", "author": "Mais Jamal, Youshaa Murhij, Zain Alabiden Ali", "source": "https://commons.wikimedia.org/wiki/File:Autonomous_Quadcopter_Project_01.jpg", "license": "CC BY-SA 4.0", "changes": "Resized to 1280px via Wikimedia thumbnail; otherwise unaltered.", "license_url": "https://creativecommons.org/licenses/by-sa/4.0/"}, "hover": {"file": "drone-hover.mp4", "title": "Quadcopter 20200202", "author": "Project Kei (Keita.Honda)", "source": "https://commons.wikimedia.org/wiki/File:Quadcopter_20200202.webm", "license": "CC BY-SA 4.0", "changes": "Converted WebM to H.264 MP4 at 960x540; original 10.243s retained; audio removed; no frame synthesis.", "license_url": "https://creativecommons.org/licenses/by-sa/4.0/"}, "hover-poster": {"file": "drone-hover-poster.jpg", "title": "Quadcopter 20200202 — poster frame", "author": "Project Kei (Keita.Honda)", "source": "https://commons.wikimedia.org/wiki/File:Quadcopter_20200202.webm", "license": "CC BY-SA 4.0", "changes": "Still frame extracted at 3s; resized 1280x720.", "license_url": "https://creativecommons.org/licenses/by-sa/4.0/"}};
  const labels = {
    "zh-HK": ["素材來源與授權", "以下為網上參考素材。按作品名稱或授權連結，可在新分頁查看原作或授權條款。", "原圖／原片", "授權", "影片暫時未能播放，可由來源連結查看。"],
    en: ["Media sources & licences", "Select a title or licence to view the original reference or its terms in a new tab.", "Original media", "Licence", "Video is unavailable. Open the source link to view it."],
    "zh-CN": ["素材来源与授权", "以下是网络参考素材。点击作品名称或许可链接，可在新标签页查看原作或许可条款。", "原图／原视频", "许可", "视频暂时无法播放，可通过来源链接查看。"],
    ja: ["素材の出典とライセンス", "タイトルまたはライセンスを選ぶと、参考素材の原本または利用条件が新しいタブで開きます。", "元の素材", "ライセンス", "動画を再生できません。出典のリンクからご覧ください。"],
    ko: ["미디어 출처 및 라이선스", "제목이나 라이선스를 선택하면 참고 자료의 원본이나 이용 조건이 새 탭에서 열립니다.", "원본 자료", "라이선스", "영상을 재생할 수 없습니다. 출처 링크에서 확인하세요."],
    th: ["แหล่งที่มาและสัญญาอนุญาต", "เลือกชื่อผลงานหรือสัญญาอนุญาตเพื่อเปิดสื่อต้นฉบับหรือเงื่อนไขการใช้ในแท็บใหม่", "สื่อต้นฉบับ", "สัญญาอนุญาต", "เล่นวิดีโอไม่ได้ โปรดเปิดลิงก์แหล่งที่มา"],
    ru: ["Источники и лицензии", "Выберите название работы или лицензию, чтобы открыть оригинал или условия использования в новой вкладке.", "Оригинал", "Лицензия", "Видео недоступно. Откройте ссылку на источник."]
  };
  const language = () => Object.hasOwn(labels, document.documentElement.lang) ? document.documentElement.lang : "en";
  // Artwork titles, creator names, licence names and URLs always come from
  // the original records. Only describe the edits in the reader's language.
  const adaptations = {
    "zh-HK": {
      webp: "調整尺寸後由 JPEG 轉為 WebP。",
      watermark: "保留原有浮水印。",
      share: "修改後的圖片沿用 CC BY-SA 4.0 授權。",
      studio: "調整至 960 × 540，以 H.264 編碼並移除聲音。保留完整 8.51 秒畫面，封面取自第 3 秒。",
      thumbnail: "採用維基共享資源的 1,280 像素縮圖，未作其他修改。",
      hover: "由 WebM 轉為 960 × 540 的 H.264 MP4。保留完整 10.243 秒畫面，移除聲音，沒有合成影格。",
      poster: "封面取自第 3 秒，調整至 1,280 × 720。"
    },
    "zh-CN": {
      webp: "调整尺寸后将 JPEG 转换为 WebP。",
      watermark: "保留原有水印。",
      share: "修改后的图片沿用 CC BY-SA 4.0 许可。",
      studio: "调整至 960 × 540，采用 H.264 编码并移除音频。保留完整的 8.51 秒画面，封面取自第 3 秒。",
      thumbnail: "使用维基共享资源提供的 1,280 像素缩略图，未作其他修改。",
      hover: "从 WebM 转换为 960 × 540 的 H.264 MP4。保留完整的 10.243 秒画面，移除音频，未合成视频帧。",
      poster: "封面取自第 3 秒，调整至 1,280 × 720。"
    },
    ja: {
      webp: "サイズを変更し、JPEG から WebP に変換しました。",
      watermark: "元の透かしを残しています。",
      share: "変更後の画像にも CC BY-SA 4.0 が適用されます。",
      studio: "960 × 540 に縮小し、H.264 でエンコードして音声を除きました。映像は全 8.51 秒を収録し、3 秒時点のフレームを表紙に使用しています。",
      thumbnail: "ウィキメディアの 1,280 ピクセルのサムネイルを使用し、その他の変更は加えていません。",
      hover: "WebM から 960 × 540 の H.264 MP4 に変換し、音声を除きました。全 10.243 秒の映像を残し、フレームの合成は行っていません。",
      poster: "表紙は 3 秒時点のフレームを 1,280 × 720 にリサイズしたものです。"
    },
    ko: {
      webp: "크기를 조정하고 JPEG를 WebP로 변환했습니다.",
      watermark: "원본 워터마크를 유지했습니다.",
      share: "수정한 이미지에도 CC BY-SA 4.0 라이선스가 적용됩니다.",
      studio: "960 × 540으로 조정하고 H.264로 인코딩한 뒤 소리를 제거했습니다. 8.51초의 전체 영상을 유지하고 3초 지점의 프레임을 표지로 사용했습니다.",
      thumbnail: "위키미디어의 1,280픽셀 미리보기 이미지를 사용했으며 다른 수정은 하지 않았습니다.",
      hover: "WebM을 960 × 540 H.264 MP4로 변환하고 소리를 제거했습니다. 10.243초의 전체 영상을 유지했으며 프레임을 합성하지 않았습니다.",
      poster: "표지는 3초 지점에서 추출한 프레임을 1,280 × 720으로 조정한 이미지입니다."
    },
    th: {
      webp: "ปรับขนาดและแปลงจาก JPEG เป็น WebP",
      watermark: "คงลายน้ำเดิมไว้",
      share: "ภาพที่ปรับแก้ยังคงใช้สัญญาอนุญาต CC BY-SA 4.0",
      studio: "ปรับขนาดเป็น 960 × 540 เข้ารหัสด้วย H.264 และตัดเสียงออก คงภาพทั้งหมดไว้ครบ 8.51 วินาที ใช้เฟรมที่วินาทีที่ 3 เป็นภาพปก",
      thumbnail: "ใช้ภาพย่อขนาด 1,280 พิกเซลจากวิกิมีเดียโดยไม่ได้ปรับแก้ส่วนอื่น",
      hover: "แปลง WebM เป็น MP4 แบบ H.264 ขนาด 960 × 540 และตัดเสียงออก คงภาพทั้งหมดไว้ครบ 10.243 วินาทีโดยไม่สร้างเฟรมเพิ่ม",
      poster: "ดึงเฟรมที่วินาทีที่ 3 มาปรับขนาดเป็น 1,280 × 720 เพื่อใช้เป็นภาพปก"
    },
    ru: {
      webp: "Размер изменён, формат преобразован из JPEG в WebP.",
      watermark: "Сохранён исходный водяной знак.",
      share: "Изменённое изображение сохраняет лицензию CC BY-SA 4.0.",
      studio: "Видео уменьшено до 960 × 540 и закодировано в H.264 без звука. Сохранены все 8,51 секунды. Для обложки взят кадр на отметке 3 секунды.",
      thumbnail: "Использована миниатюра Викимедиа размером 1 280 пикселей без других изменений.",
      hover: "WebM преобразован в MP4 с кодеком H.264 и разрешением 960 × 540. Сохранены все 10,243 секунды. Звук удалён, новые кадры не создавались.",
      poster: "Кадр для обложки взят на отметке 3 секунды и приведён к размеру 1 280 × 720."
    }
  };
  const previewNote = {
    "zh-HK":"預覽圖縮至 352 像素闊，並轉為 WebP 格式。",
    "zh-CN":"预览图缩至 352 像素宽，并转换为 WebP 格式。",
    en:"The preview is a 352-pixel-wide WebP.",
    ja:"プレビューは幅 352 ピクセルの WebP 形式です。",
    ko:"미리보기는 너비 352픽셀의 WebP 형식입니다.",
    th:"ภาพตัวอย่างมีความกว้าง 352 พิกเซลในรูปแบบ WebP",
    ru:"Миниатюра шириной 352 пикселя сохранена в формате WebP."
  };
  function changesFor(id, locale) {
    const text = changes(id, locale);
    return ["photo-costume","photo-prop","classroom","components"].includes(id) ?
      text + " " + (previewNote[locale] || previewNote.en) : text;
  }
  function changes(id, locale) {
    const notes = adaptations[locale];
    if (notes) switch (id) {
      case "photo-gaze": return notes.webp + " " + notes.watermark;
      case "photo-prop": return notes.webp + " " + notes.share;
      case "photo-costume": case "studio-photo": return notes.webp;
      case "studio-video": return notes.studio;
      case "tello": case "classroom": case "components": case "programming": return notes.thumbnail;
      case "hover": return notes.hover + " " + notes.poster;
    }
    const original = sources[id].changes;
    return id === "hover" ? original + " " + sources["hover-poster"].changes : original;
  }
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function link(title, href) {
    const node = el("a", "", title);
    node.href = href; node.target = "_blank"; node.rel = "noopener noreferrer";
    return node;
  }
  let cssPromise, chapterStyle;
  const attempts = new Map(), retired = new WeakSet();
  // WebKit may retain a failed preload for the life of a document. A slow
  // request can also remain in flight after its element is removed.
  function referenceURL(name) {
    const url = new URL("assets/reference-" + name + "?v=references-1", base);
    if (attempts.has(name)) url.searchParams.set("retry", String(attempts.get(name)));
    return url.href;
  }
  // Bound only these optional chapter resources. Keep the original page
  // usable and leave the decision to retry to the reader.
  function watchResource(node, name, loaded, failed) {
    function fail() {
      if (retired.has(node)) return;
      clearTimeout(timer);
      node.onload = node.onerror = null;
      retired.add(node);
      node.remove();
      attempts.set(name, (attempts.get(name) || 0) + 1);
      failed();
    }
    const timer = setTimeout(fail, 12000);
    node.onload = () => {
      clearTimeout(timer);
      node.onload = null;
      loaded(fail);
    };
    node.onerror = fail;
    document.head.append(node);
  }
  // An active stylesheet can block the outgoing page's router in Firefox.
  // Start the transfer now and attach its rules only on the chosen page.
  let styleHint;
  function releaseHint() {
    styleHint?.remove();
    styleHint = null;
  }
  function prepareStyle() {
    if (cssPromise || styleHint) return;
    const node = styleHint = document.createElement("link");
    node.rel = "preload";
    node.as = "style";
    node.href = referenceURL("media.css");
    node.onerror = () => {
      if (styleHint !== node) return;
      releaseHint();
      if (!cssPromise) attempts.set("media.css", (attempts.get("media.css") || 0) + 1);
    };
    document.head.append(node);
  }
  function stylesheet() {
    if (cssPromise) return cssPromise;
    cssPromise = new Promise((resolve, reject) => {
      const node = document.createElement("link");
      node.rel = "stylesheet";
      node.href = referenceURL("media.css");
      node.setAttribute("data-reference-styles", "");
      watchResource(node, "media.css", () => {
        releaseHint();
        chapterStyle = node;
        resolve(node);
      }, () => {
        releaseHint();
        if (chapterStyle === node) chapterStyle = null;
        cssPromise = null;
        reject(new Error("Reference styles unavailable"));
      });
    });
    return cssPromise;
  }
  function load(page) {
    if (factories.has(page)) return Promise.resolve();
    if (requested.has(page)) return requested.get(page);
    const promise = new Promise((resolve, reject) => {
      const node = document.createElement("script");
      node.src = referenceURL(page + ".js");
      node.async = true;
      watchResource(node, page + ".js", fail => {
        if (factories.has(page)) resolve();
        else fail();
      }, () => {
        requested.delete(page);
        reject(new Error("Reference module unavailable"));
      });
    });
    requested.set(page, promise);
    return promise;
  }
  const api = {
    // One short, document-local history shared with the chapter layout.
    // Only router entry IDs and vertical offsets are retained.
    viewOffsets: new Map(),
    register(page, factory) {
      // A late script can still run after removal. Ignore its registration.
      if (retired.has(document.currentScript) || !chapters.has(page) || typeof factory !== "function") return;
      factories.set(page, factory);
      for (const install of waiting) install();
    }
  };
  window.PORTFOLIO_REFERENCE_MEDIA = api;

  // Start only when a user has chosen a route. Preloads do not execute the
  // controllers. The router still loads them in order after the stylesheets.
  const pictures = ["portfolio-viewer"];
  const illustrated = ["chapter-tools", ...pictures];
  const films = [...pictures, "reference-film"];
  const controllers = {
    index: pictures, photography: films, equipment: films,
    stem: [...films, "flight-engine", "flight-lab"], skills: ["skill-view"],
    projects: illustrated, education: illustrated, experience: illustrated,
    contact: ["chapter-tools"]
  };
  const hinted = new Set();
  function prepareController(name) {
    const href = new URL("assets/" + name + ".js", base).href;
    if (hinted.has(href) || Array.from(document.scripts).some(node => node.src === href)) return;
    const link = document.createElement("link");
    link.rel = "preload"; link.as = "script"; link.href = href;
    link.onerror = () => { link.remove(); hinted.delete(href); };
    hinted.add(href);
    document.head.append(link);
  }
  document.addEventListener("portfolio:navigation-start", event => {
    if (!event.detail?.to) return;
    let url;
    try { url = new URL(event.detail.to, base); } catch { return; }
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
    const path = url.pathname.slice(base.pathname.length);
    if (path && !path.endsWith(".html")) return;
    const name = path ? path.slice(0, -5) : "index";
    if (!Object.hasOwn(controllers, name)) return;
    // The original router must retry its exact controller URLs. On WebKit
    // leave those requests to the router so a failed preload cannot block it.
    if (window.navigator?.vendor !== "Apple Computer, Inc.") {
      for (const controller of controllers[name]) prepareController(controller);
    }
    if (chapters.has(name)) {
      // Each module only registers a factory. Mount owns all DOM changes,
      // including on a cancelled navigation or a retry after a load failure.
      prepareStyle();
      load(name).catch(() => {});
    }
  });

  const recoveryCopy = {
    "zh-HK": ["暫時未能開啟下一頁。", "暫時未能載入互動內容。", "再試一次", "正在重試…", "關閉提示"],
    en: ["Couldn’t load the next page.", "Interactive content couldn’t load.", "Try again", "Trying again…", "Dismiss message"],
    "zh-CN": ["暂时无法打开下一页。", "暂时无法加载互动内容。", "重试", "正在重试…", "关闭提示"],
    ja: ["次のページを開けませんでした。", "インタラクティブな要素を読み込めませんでした。", "再試行", "再試行中…", "メッセージを閉じる"],
    ko: ["다음 페이지를 열 수 없습니다.", "대화형 콘텐츠를 불러올 수 없습니다.", "다시 시도", "다시 시도 중…", "메시지 닫기"],
    th: ["เปิดหน้าถัดไปไม่ได้", "โหลดเนื้อหาแบบโต้ตอบไม่ได้", "ลองอีกครั้ง", "กำลังลองอีกครั้ง…", "ปิดข้อความ"],
    ru: ["Не удалось открыть страницу.", "Не удалось загрузить интерактивные материалы.", "Повторить", "Повторяем…", "Закрыть сообщение"]
  };
  function recoveryControls(panel, message, retry, kind) {
    const close = el("button", "pr-close");
    close.type = "button";
    panel.dataset.portfolioRecovery = kind;
    retry.classList.add("pr-again");
    panel.append(close);
    function releaseFocus() {
      if (panel.contains(document.activeElement)) document.querySelector("main#main")?.focus({preventScroll:true});
    }
    function dismiss() { releaseFocus(); panel.hidden = true; }
    close.addEventListener("click", dismiss);
    panel.addEventListener("keydown", event => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault(); event.stopPropagation(); dismiss();
      }
    });
    function refresh() {
      const [route, media, again, pending, label] = recoveryCopy[language()];
      message.textContent = kind === "route" ? route : media;
      retry.textContent = retry.getAttribute("aria-disabled") === "true" ? pending : again;
      close.setAttribute("aria-label", label);
    }
    return { panel, retry, refresh, releaseFocus };
  }

  // The router retains its notice and its own retry listener across swaps.
  // It writes its defaults just after dispatching the error, in the same task.
  const notices = new WeakMap();
  function routeNotice() {
    const panel = document.querySelector('body[data-page] > .route-notice[role="status"]:not([hidden])');
    if (!panel || location.pathname.slice(base.pathname.length).includes("/")) return;
    if (!notices.has(panel)) {
      const message = panel.querySelector("span"), button = panel.querySelector("button");
      if (!message || !button) return;
      notices.set(panel, recoveryControls(panel, message, button, "route"));
    }
    notices.get(panel).refresh();
  }
  document.addEventListener("portfolio:navigation-error", () => queueMicrotask(routeNotice));
  document.addEventListener("portfolio:language", () => queueMicrotask(routeNotice));

  function lightingArea(main) {
    const handle = main.querySelector("[data-light-handle]");
    if (!handle) return null;
    const section = handle.closest("section");
    if (section && section !== main && section.querySelector("[data-light-angle]") && !section.querySelector("[data-eq-stage]")) return section;
    for (let node = handle.parentElement; node && node !== main; node = node.parentElement) {
      if (node.querySelector("[data-light-angle]") && node.querySelector("[data-light-power]") && !node.querySelector("[data-eq-stage]")) return node;
    }
    return null;
  }

  // Reloading after the check can restore the entrance's scroll offset *after*
  // the chapter has mounted. Wait for both layout and load. Never snap back to
  // a link after the visitor starts reading, or on a history restoration.
  function followSection(main, page, savedY, nestedReload) {
    const hash = location.hash, soft = document.body.dataset.navigation === "soft";
    const returning = soft && Number.isFinite(savedY);
    const topLevel = /^(?:index|about|experience|education|skills|projects|photography|equipment|stem|contact|sitemap)$/.test(page) &&
      (location.pathname === new URL(page + ".html", base).pathname ||
        (page === "index" && location.pathname === base.pathname));
    if ((!hash && !returning) || !(topLevel || nestedReload) ||
        (!soft && performance.getEntriesByType?.("navigation")[0]?.type === "back_forward") ||
        (soft && !returning && history.state?.scroll?.[1] > 0)) return null;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return null; }
    const controller = new AbortController(), signal = controller.signal;
    let frame = 0;
    // Do not let automatic scroll anchoring double the explicit jump while
    // the original section is replaced. Resume normal anchoring immediately.
    const scroller = document.documentElement;
    scroller.classList.add("portfolio-positioning");
    const cancel = () => {
      controller.abort();
      cancelAnimationFrame(frame);
      scroller.classList.remove("portfolio-positioning");
    };
    for (const event of ["pointerdown", "keydown", "wheel", "touchstart", "pagehide", "hashchange"]) {
      window.addEventListener(event, cancel, {signal, capture:true, passive:true});
    }
    function headerHeight() {
      const header = document.querySelector(".masthead")?.getBoundingClientRect();
      return header?.width >= document.documentElement.clientWidth - 2 ? header.bottom : 0;
    }
    function releasePosition() {
      // A product photo above the studio may still be a short placeholder at
      // the second frame. Re-enabling anchoring then adds its height twice.
      // Do not delay navigation, fetch any extra images or fight user input.
      if (page !== "equipment" || !savedY) return cancel();
      const pending = [...main.querySelectorAll("[data-eq-stage] img[src]")].filter(image => {
        if (image.complete || !image.getClientRects().length) return false;
        const rect = image.getBoundingClientRect();
        return rect.top < innerHeight && (rect.height < 1 ||
          !image.hasAttribute("width") || !image.hasAttribute("height"));
      });
      let count = pending.length;
      // Image load and error can fire just before the placeholder is laid out.
      function afterLayout() {
        frame = requestAnimationFrame(() => { frame = requestAnimationFrame(cancel); });
      }
      if (!count) return afterLayout();
      const timeout = setTimeout(cancel, 1000);
      signal.addEventListener("abort", () => clearTimeout(timeout), {once:true});
      const settled = () => {
        if (--count === 0) afterLayout();
      };
      for (const image of pending) {
        image.addEventListener("load", settled, {signal, once:true});
        image.addEventListener("error", settled, {signal, once:true});
      }
    }
    function reveal() {
      if (signal.aborted || !main.isConnected || location.hash !== hash) return cancel();
      if (returning) {
        if (Math.abs(scrollY - savedY) > 2) window.scrollTo({top:savedY, behavior:"instant"});
        return releasePosition();
      }
      // A section may now be a whole view. Land at its navigation strip, even
      // when the original fragment names a heading halfway down the view.
      // Keep the original behaviour for links into the body of that view.
      if (topLevel && main.hasAttribute("data-view-entry")) {
        if (page === "index") main.querySelector(".folio-views")?.scrollIntoView({block:"start", behavior:"instant"});
        else window.scrollTo({top:0, behavior:"instant"});
        return cancel();
      }
      const node = document.getElementById(id);
      if (node && main.contains(node) && node.getClientRects().length) {
        const target = node.matches(".sr-only") ? node.parentElement : node;
        const bounds = target.getBoundingClientRect();
        // A single visible line at the lower edge is not a useful landing
        // position, especially on a landscape phone after verification.
        const header = Math.max(0, headerHeight());
        const halfway = header + Math.max(0, window.innerHeight - header) / 2;
        if (bounds.top < header - 1 || bounds.top > halfway || scrollY < 1) {
          target.scrollIntoView({block:target.matches("input, button") ? "center" : "start", behavior:"instant"});
        }
        // WebKit can miss the sticky header's scroll padding on a route swap.
        // Check the painted position, after any text above it has reflowed.
        frame = requestAnimationFrame(() => {
          if (target.isConnected && location.hash === hash) {
            const offset = target.getBoundingClientRect().top - headerHeight();
            if (offset < -1) window.scrollBy({top:offset - 12, behavior:"instant"});
          }
          cancel();
        });
        return;
      }
      cancel();
    }
    function schedule() {
      if (!signal.aborted) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(reveal); });
    }
    function ready() {
      if (document.readyState === "complete") schedule();
      else window.addEventListener("load", schedule, {once:true, signal});
    }
    return {ready, cancel};
  }

  function mount(scope) {
    // A reload can skip native fragment navigation on the nested pages too.
    // Limit that fallback to their own main element, with no portfolio tools.
    const nestedReload = location.hash && location.pathname.startsWith(new URL("lunarvow/", base).pathname) &&
      performance.getEntriesByType?.("navigation")[0]?.type === "reload";
    const body = document.body, main = document.querySelector(nestedReload ? "main" : "main#main");
    const page = body?.getAttribute("data-page");
    if (!main || body.hasAttribute("data-protected-gate") || location.origin !== base.origin) return () => {};
    // An already prepared chapter mounts synchronously below. The site's
    // router can then position it itself, including a saved reading position.
    const prepared = chapterStyle?.isConnected && factories.has(page);
    const entry = history.state?.portfolioRoute;
    // Back/Forward visits to the same chapter can be at different points.
    // Keep a small number of offsets and control settings in this document.
    const visits = typeof entry === "string" && entry && scope?.memory ? (scope.memory.visits ??= new Map()) : null;
    const saved = visits?.get(entry), visit = {};
    const fragment = followSection(main, page, api.viewOffsets.get(entry) ?? saved?.top, nestedReload);
    const plain = () => {
      fragment?.ready();
      const dispose = () => fragment?.cancel();
      scope?.cleanup(dispose);
      return dispose;
    };
    if (!chapters.has(page) ||
        location.pathname !== new URL(page + ".html", base).pathname) return plain();
    const region = page === "equipment" ? lightingArea(main) : main;
    if (!region) return plain();
    let alive = true, installed = false, stylesReady = false, root = null;
    const cleanups = [], localizers = [], originals = [];
    function cleanup(fn) { cleanups.push(fn); }
    function on(target, event, handler, options) {
      target.addEventListener(event, handler, options);
      cleanup(() => target.removeEventListener(event, handler, options));
    }
    // The original router replays inputs by page name just after mounting.
    // Reconcile the current entry both on a late mount and after that replay.
    function restore(apply) {
      apply();
      on(document, "portfolio:navigated", apply, {once:true});
    }
    function bindCopy(target, dictionary, after) {
      const apply = () => {
        const words = dictionary[language()] || dictionary.en || dictionary["zh-HK"];
        for (const [selector, attribute] of [["[data-ref-copy]", null], ["[data-ref-alt]", "alt"], ["[data-ref-label]", "aria-label"]]) {
          for (const node of target.querySelectorAll(selector)) {
            const key = node.getAttribute(attribute === "alt" ? "data-ref-alt" : attribute ? "data-ref-label" : "data-ref-copy");
            const text = words?.[key] ?? dictionary.en?.[key];
            if (text === undefined) continue;
            if (attribute) { if (node.getAttribute(attribute) !== text) node.setAttribute(attribute, text); }
            else if (node.textContent !== text) node.textContent = text;
          }
        }
        after?.(words);
      };
      localizers.push(apply); apply();
    }
    function credits(ids) {
      const details = el("details", "ref-credits");
      restore(() => { details.open = saved?.credits === true; });
      cleanup(() => { visit.credits = details.open; });
      const rows = [];
      details.classList.add("ref-sources");
      const summary = el("summary"); summary.setAttribute("data-ref-copy", "credits");
      const intro = el("p"); intro.setAttribute("data-ref-copy", "notice");
      details.append(summary, intro);
      const list = el("ul");
      list.setAttribute("role", "list");
      for (const id of [...new Set(ids)]) {
        const source = sources[id]; if (!source) continue;
        const item = el("li");
        item.dataset.refFile = source.file;
        item.dataset.refAttribution = source.author + " · " + source.license;
        const title = link(source.title, source.source);
        const author = el("strong", "", source.author);
        const rights = el("span", "ref-credit-rights");
        const license = link(source.license, source.license_url);
        const changes = el("span", "ref-credit-note");
        title.translate = author.translate = license.translate = false;
        rights.append(author, license);
        item.append(title, rights, changes);
        list.append(item);
        rows.push({id, source, title, license, changes});
      }
      details.append(list);
      const dictionary = {};
      for (const [locale, copy] of Object.entries(labels)) dictionary[locale] = { credits:copy[0], notice:copy[1] };
      bindCopy(details, dictionary, () => {
        const locale = language();
        const [, , original, licence] = labels[locale];
        for (const {id, source, title, license, changes} of rows) {
          title.setAttribute("aria-label", source.title + " · " + original);
          license.setAttribute("aria-label", source.license + " · " + licence + " · " + source.title);
          changes.textContent = changesFor(id, locale);
        }
      });
      return details;
    }
    const context = {
      main, page,
      asset: filename => new URL("assets/references/" + filename, base).href,
      deferImage(image, src) { image.dataset.refSrc = src; },
      on, cleanup, bindCopy, credits, visit, saved, restore
    };
    function hide(node) {
      originals.push({node, hidden:node.hasAttribute("hidden"), value:node.getAttribute("hidden")});
      for (const media of node.querySelectorAll("video,audio")) { media.pause(); media.muted = true; }
      node.hidden = true; node.setAttribute("data-reference-original", "");
    }
    function install() {
      if (!alive || installed || !stylesReady || !factories.has(page) || document.body !== body || !main.isConnected) return;
      let candidate;
      try { candidate = factories.get(page)(context); } catch { fragment?.ready(); return; }
      if (!(candidate instanceof HTMLElement)) { fragment?.ready(); return; }
      root = candidate;
      root.classList.add("ref-chapter");
      root.setAttribute("data-reference-media", page);
      // Keep the original nodes connected for the existing page controller's
      // references. They are restored on disposal, never re-authenticated.
      if (page === "equipment") { hide(region); region.before(root); }
      else {
        for (const node of Array.from(main.children)) hide(node);
        // Keep the original footer destination available on the visible
        // hardware section without leaving duplicate IDs in the document.
        if (page === "stem") {
          const old = document.getElementById("drone-reference");
          const hardware = root.querySelector("#ref-stem-hardware-title")?.closest("section");
          if (hardware && (!old || (main.contains(old) && old.closest("[data-reference-original]")))) {
            old?.removeAttribute("id");
            hardware.id = "drone-reference";
            cleanup(() => {
              hardware.removeAttribute("id");
              if (old && !old.id) old.id = "drone-reference";
            });
          }
        }
        main.append(root); main.setAttribute("data-reference-active", page);
      }
      body.setAttribute("data-portfolio-media", page);
      installed = true;
      manageMedia(root);
      fragment?.ready();
    }
    function manageMedia(target) {
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
      const connection = navigator.connection;
      const reducedData = window.matchMedia?.("(prefers-reduced-data: reduce)");
      const conserve = () => reducedData?.matches || connection?.saveData ? "preference"
        : ["slow-2g","2g","3g"].includes(connection?.effectiveType) ? "network" : null;
      const states = new Map();
      const motionPaused = () => body.classList.contains("motion-paused");
      const covered = () => document.visibilityState === "hidden" ||
        body.classList.contains("portfolio-viewing") || document.documentElement.classList.contains("portfolio-finder-open") ||
        document.documentElement.classList.contains("portfolio-session-checking") || !!main.inert;
      function stop(video, state) {
        video.muted = true;
        if (!video.paused) { state.systemPause = true; video.pause(); }
      }
      function refresh(video, state) {
        if (!alive || !state.visible || covered()) { stop(video, state); return; }
        const canAutoplay = video.paused && video.hasAttribute("data-ref-autoplay") &&
          !motionPaused() && !reduced?.matches && !conserve();
        if (state.userPaused) { state.showStill?.(canAutoplay); return; }
        if (!canAutoplay) return;
        video.muted = true;
        video.play()?.catch?.(() => {});
      }
      const observer = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
        for (const entry of entries) {
          const state = states.get(entry.target); if (!state) continue;
          state.visible = entry.isIntersecting && entry.intersectionRatio > .1;
          refresh(entry.target, state);
        }
      }, {threshold:[0,.1,.5]}) : null;
      // Reserve dimensions, but let the active illustration arrive before
      // fetching detailed plates and posters several screens further down.
      // The small references cover up to 352 CSS pixels. On a narrow
      // display, honour explicit data saving even on dense screens.
      const narrow = window.matchMedia?.("(max-width: 392px)");
      const limited = new Map();
      function restoreSources() {
        if (narrow?.matches && conserve() === "preference") return;
        for (const [image, candidates] of limited) {
          // Print or an error may have switched to the original already.
          if (image.srcset === image.dataset.refSmall) image.srcset = candidates;
        }
        limited.clear();
      }
      if (narrow?.addEventListener) on(narrow, "change", restoreSources);
      const preview = node => {
        if (node.dataset.refSrc) {
          if (node.dataset.refSmall && node.loading === "lazy") {
            const candidates = node.dataset.refSmall + " 352w, " + node.dataset.refSrc + " " + node.getAttribute("width") + "w";
            if (narrow?.matches && conserve() === "preference") {
              limited.set(node, candidates);
              node.srcset = node.dataset.refSmall;
            } else node.srcset = candidates;
          }
          node.src = node.dataset.refSrc;
          delete node.dataset.refSrc;
        } else if (node.dataset.refPoster && !node.poster && !node.readyState) {
          node.poster = node.dataset.refPoster;
        }
      };
      const previews = observer ? new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) {
          previews.unobserve(entry.target);
          if (alive) preview(entry.target);
        }
      }, {rootMargin:"460px 0px"}) : null;
      const pictures = target.querySelectorAll("img[data-ref-src]");
      for (const image of pictures) {
        if (image.dataset.refSmall) {
          // Try the other resolution once. Keep src pointing to the full
          // image so a later print or viewer retry can still request it.
          let missing, note;
          on(image, "load", () => {
            if (!note) return;
            note.remove();
            note = null;
            image.removeAttribute("data-ref-unavailable");
          });
          on(image, "error", () => {
            const small = image.dataset.refSmall, failed = image.currentSrc;
            if (!failed || (failed !== small && failed !== image.src)) return;
            const alternative = failed === small ? image.src : small;
            if (!small || alternative === missing) {
              // Keep the translated description clear of the viewer button
              // and diagram markers. The original alt still names the image.
              if (note || !image.alt) return;
              note = el("span", "ref-image-note", image.alt);
              note.setAttribute("aria-hidden", "true");
              note.dataset.refCopy = image.dataset.refAlt;
              image.setAttribute("data-ref-unavailable", "");
              const diagram = image.closest(".ref-stem-hardware-photo");
              if (diagram) diagram.after(note);
              else image.before(note);
              return;
            }
            missing = failed;
            limited.delete(image);
            if (failed === small) image.removeAttribute("srcset");
            else image.srcset = small;
          });
        }
        if (previews) previews.observe(image); else preview(image);
      }
      // Print can shorten the page and clamp its scroll offset. Firefox
      // fires afterprint while the print layout is still active.
      let returnFrame = 0, reading;
      on(window, "beforeprint", () => {
        cancelAnimationFrame(returnFrame);
        reading = {left:scrollX, top:scrollY, href:location.href};
      });
      on(window, "afterprint", () => {
        const point = reading;
        reading = null;
        if (!point) return;
        returnFrame = requestAnimationFrame(() => {
          if (!alive || !target.isConnected || point.href !== location.href || window.matchMedia?.("print").matches) return;
          if (scrollX !== point.left || scrollY !== point.top) {
            window.scrollTo({left:point.left, top:point.top, behavior:"instant"});
          }
        });
      });
      cleanup(() => cancelAnimationFrame(returnFrame));
      if (pictures.length) {
        // The print snapshot can precede the first load of an offscreen
        // picture. Reuse a loaded thumbnail or the translated description
        // until the original arrives. Nothing extra is fetched for the fallback.
        const pending = new Set();
        const ready = image => {
          if (!pending.delete(image)) return;
          image.style.removeProperty("--ref-print-preview");
          image.parentElement?.removeAttribute("data-ref-print-alt");
        };
        on(target, "load", event => {
          if (event.target.naturalWidth) ready(event.target);
        }, true);
        on(window, "beforeprint", () => {
          const loaded = new Set();
          for (const img of target.querySelectorAll("img")) {
            if (img.naturalWidth) loaded.add(img.currentSrc);
          }
          for (const image of pictures) {
            previews?.unobserve(image);
            image.loading = "eager";
            if (image.dataset.refSmall || image.hasAttribute("data-ref-unavailable")) {
              // A failed pair can leave the original as the only source.
              if (image.hasAttribute("data-ref-unavailable") && !image.hasAttribute("srcset")) image.src = image.src;
              image.removeAttribute("srcset");
              if (!image.naturalWidth) {
                pending.add(image);
                if (loaded.has(image.dataset.refSmall)) {
                  image.style.setProperty("--ref-print-preview", 'url("' + image.dataset.refSmall + '")');
                } else if (image.alt) {
                  image.parentElement.dataset.refPrintAlt = image.alt;
                }
              }
            }
            preview(image);
          }
        });
        on(window, "afterprint", () => pending.forEach(ready));
      }
      for (const video of target.querySelectorAll("video[data-ref-video]")) {
        video.defaultMuted = video.muted = true; video.playsInline = true;
        if (saved?.rate) video.defaultPlaybackRate = video.playbackRate = saved.rate;
        if (typeof saved?.loop === "boolean") video.loop = saved.loop;
        const state = {visible:!observer, userPaused:saved?.paused === true, systemPause:false};
        states.set(video, state);
        cleanup(() => {
          visit.rate = video.playbackRate;
          visit.loop = video.loop;
          visit.paused = state.userPaused && !video.error;
        });
        on(video, "pause", () => {
          if (state.systemPause) state.systemPause = false;
          else if (video.paused) state.userPaused = true;
        });
        on(video, "play", () => {
          video.muted = true;
          state.userPaused = false;
          if (covered()) stop(video, state);
        });
        let notice;
        function unavailable() {
          if (!alive) return;
          state.userPaused = true;
          if (notice) { notice.hidden = false; return; }
          notice = el("p", "ref-caption");
          notice.setAttribute("data-ref-media-error", "");
          notice.setAttribute("role", "status");
          video.after(notice);
          const apply = () => { notice.textContent = labels[language()][4]; };
          localizers.push(apply); apply();
        }
        on(video, "error", unavailable);
        on(video, "loadeddata", () => { if (notice) notice.hidden = true; });
        const study = window.PORTFOLIO_FILM_STUDY?.mount(video, {
          on, cleanup, language, restore, blocked:() => !alive || covered(),
          resumeFrame:state.userPaused ? saved?.frame : undefined,
          remember(frame) { if (state.userPaused) visit.frame = frame; },
          onVisible(callback) { state.showStill = callback; },
          pause() { state.userPaused = true; video.pause(); }
        });
        if (study) localizers.push(study);
        if (video.error) unavailable();
        if (previews) previews.observe(video); else preview(video);
        observer?.observe(video); refresh(video, state);
      }
      const refreshAll = () => { for (const [video, state] of states) refresh(video, state); };
      const stopAll = () => { for (const [video, state] of states) stop(video, state); };
      on(document, "visibilitychange", refreshAll); on(window, "pagehide", stopAll);
      // Pausing site motion stops a running film once. A later manual step
      // or Play remains available without restarting the site's animations.
      let wasPaused = motionPaused();
      const motion = new MutationObserver(() => {
        const paused = motionPaused();
        if (paused && !wasPaused) stopAll(); else refreshAll();
        wasPaused = paused;
      });
      motion.observe(body, {attributes:true, attributeFilter:["class"]});
      motion.observe(document.documentElement, {attributes:true, attributeFilter:["class"]});
      motion.observe(main, {attributes:true, attributeFilter:["inert"]});
      const changed = event => { if (event.matches) stopAll(); else refreshAll(); };
      reduced?.addEventListener?.("change", changed);
      // A connection change can be a small update to the speed estimate.
      // Pause once when the connection slows or the visitor turns on
      // data saving. A later manual Play survives changes in estimates.
      let saving = conserve();
      function networkChanged() {
        const previous = saving;
        saving = conserve();
        if (saving === previous) return;
        restoreSources();
        if (!saving) refreshAll();
        else if (!previous || saving === "preference") stopAll();
      }
      reducedData?.addEventListener?.("change", networkChanged);
      connection?.addEventListener?.("change", networkChanged);
      cleanup(() => {
        stopAll(); observer?.disconnect(); previews?.disconnect(); motion.disconnect();
        reduced?.removeEventListener?.("change", changed);
        reducedData?.removeEventListener?.("change", networkChanged);
        connection?.removeEventListener?.("change", networkChanged);
      });
    }
    function localize() { for (const apply of localizers) apply(); }
    on(document, "portfolio:language", localize);
    const localeObserver = new MutationObserver(localize);
    localeObserver.observe(document.documentElement, {attributes:true, attributeFilter:["lang"]});
    cleanup(() => localeObserver.disconnect());
    waiting.add(install);
    function show(style) {
      if (!alive || !main.isConnected) return;
      // Keep the shared link in place. Moving it can unload the rule set and
      // trigger a second download. An older router also changes link.media,
      // which can cause WebKit to temporarily withdraw an already parsed sheet.
      if (style.media === "not all") style.media = "all";
      if (!style.isConnected) document.head.append(style);
      if (!style.sheet || !Array.from(document.styleSheets).includes(style.sheet)) {
        on(style, "load", () => show(style), {once:true});
        on(style, "error", unavailable, {once:true});
        return;
      }
      if (style.sheet?.disabled) style.sheet.disabled = false;
      const y = recovery ? scrollY : 0;
      stylesReady = true;
      install();
      if (installed && recovery) {
        recovery.releaseFocus();
        recovery.panel.remove();
        if (Math.abs(scrollY - y) > 2) window.scrollTo({top:y, behavior:"instant"});
      }
    }
    let recovery;
    function unavailable() {
      if (!alive || installed || !main.isConnected) return;
      fragment?.ready();
      if (!recovery) {
        const panel = el("div"), message = el("span"), retry = el("button");
        panel.setAttribute("role", "status");
        retry.type = "button";
        panel.append(message, retry);
        recovery = recoveryControls(panel, message, retry, "media");
        on(retry, "click", () => {
          if (retry.getAttribute("aria-disabled") === "true") return;
          retry.setAttribute("aria-disabled", "true");
          recovery.refresh();
          requestChapter();
        });
        localizers.push(recovery.refresh);
        body.append(panel);
        cleanup(() => panel.remove());
      }
      recovery.retry.removeAttribute("aria-disabled");
      recovery.refresh();
    }
    function requestChapter() {
      Promise.all([stylesheet(), load(page)]).then(([style]) => show(style), unavailable);
    }
    // WebKit can adjust scrollY to follow the outgoing slide even when
    // anchoring is disabled on the loading frame. Sample before the slide,
    // discard on cancellation, and use the live offset for immediate swaps.
    if (visits) {
      const html = document.documentElement;
      const outgoing = new MutationObserver(changes => {
        if (html.dataset.navigationState !== "loading") delete visit.top;
        else if (changes.some(change => change.attributeName === "data-route-scene")) visit.top = scrollY;
      });
      outgoing.observe(html, {attributes:true, attributeFilter:["data-route-scene","data-navigation-state"]});
      cleanup(() => outgoing.disconnect());
    }
    if (prepared) show(chapterStyle);
    else requestChapter();
    const dispose = () => {
      if (!alive) return;
      if (visits && main.isConnected) visit.top ??= scrollY;
      alive = false; waiting.delete(install);
      fragment?.cancel();
      for (const fn of cleanups.reverse()) { try { fn(); } catch {} }
      if (visits && main.isConnected && Number.isFinite(visit.top)) {
        visits.delete(entry);
        visits.set(entry, installed ? visit : {...saved, top:visit.top});
        if (visits.size > 12) visits.delete(visits.keys().next().value);
      }
      root?.remove();
      for (const {node, hidden, value} of originals) {
        if (hidden) node.setAttribute("hidden", value || ""); else node.removeAttribute("hidden");
        node.removeAttribute("data-reference-original");
      }
      if (main.getAttribute("data-reference-active") === page) main.removeAttribute("data-reference-active");
      if (body.getAttribute("data-portfolio-media") === page) body.removeAttribute("data-portfolio-media");
    };
    scope?.cleanup(dispose);
    return dispose;
  }
  if (window.PORTFOLIO_PAGES?.register) window.PORTFOLIO_PAGES.register("portfolio-reference-media", script, mount);
  else {
    let dispose = mount();
    document.addEventListener("portfolio:navigated", () => { dispose(); dispose = mount(); });
  }
})();
