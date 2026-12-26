"use strict";
(() => {
  const script = document.currentScript?.src;
  if (!script || !window.PORTFOLIO_PAGES?.register || window.PORTFOLIO_SKILL_VIEW) return;
  window.PORTFOLIO_SKILL_VIEW = true;
  const base = new URL("../", script);
  const controls = {
    "zh-HK": ["模型視角","向左轉","向右轉","暫停動畫","繼續動畫","還原視角","放大模型","關閉","縮小","放大","上一項技能","下一項技能","技能索引","技能分類","拖動模型旋轉。用方向鍵調整視角，按 0 還原。","模型載入中","介面參考"],
    en: ["Model view","Rotate left","Rotate right","Pause animation","Resume animation","Reset view","Expand model","Close","Zoom out","Zoom in","Previous skill","Next skill","Skill index","Skill categories","Drag to rotate. Use the arrow keys to adjust the view and 0 to reset.","Loading model","Interface reference"],
    "zh-CN": ["模型视角","向左旋转","向右旋转","暂停动画","继续动画","还原视角","放大模型","关闭","缩小","放大","上一项技能","下一项技能","技能索引","技能分类","拖动模型旋转。使用方向键调整视角，按 0 还原。","模型加载中","界面参考"],
    ja: ["モデルの表示","左に回転","右に回転","アニメーションを一時停止","アニメーションを再開","視点をリセット","モデルを拡大","閉じる","縮小","拡大","前のスキル","次のスキル","スキル一覧","スキルの分類","ドラッグで回転。矢印キーで視点を調整し、0 キーで元に戻します。","モデルを読み込み中","参考にした画面"],
    ko: ["모델 보기","왼쪽으로 회전","오른쪽으로 회전","애니메이션 일시 정지","애니메이션 재생","시점 초기화","모델 확대","닫기","축소","확대","이전 기술","다음 기술","기술 목록","기술 분류","드래그하여 회전하세요. 화살표 키로 시점을 조절하고 0 키로 초기화하세요.","모델을 불러오는 중","화면 디자인 참고"],
    th: ["มุมมองโมเดล","หมุนไปทางซ้าย","หมุนไปทางขวา","หยุดภาพเคลื่อนไหวชั่วคราว","เล่นภาพเคลื่อนไหวต่อ","คืนค่ามุมมอง","ขยายโมเดล","ปิด","ย่อ","ขยาย","ทักษะก่อนหน้า","ทักษะถัดไป","รายการทักษะ","หมวดหมู่ทักษะ","ลากเพื่อหมุน ใช้ปุ่มลูกศรปรับมุมมองและกด 0 เพื่อกลับสู่มุมมองเดิม","กำลังโหลดโมเดล","อ้างอิงการออกแบบ"],
    ru: ["Обзор модели","Повернуть влево","Повернуть вправо","Приостановить анимацию","Возобновить анимацию","Сбросить ракурс","Развернуть модель","Закрыть","Уменьшить","Увеличить","Предыдущий навык","Следующий навык","Список навыков","Категории","Перетащите модель для вращения. Меняйте ракурс стрелками, нажмите 0 для сброса.","Загрузка модели","Оформление по мотивам"],
  };
  const unavailable = {
    "zh-HK":["無法載入模型","重試"],
    en:["The model couldn’t load.","Retry"],
    "zh-CN":["模型加载失败","重试"],
    ja:["モデルを読み込めませんでした","再試行"],
    ko:["모델을 불러오지 못했습니다","다시 시도"],
    th:["โหลดโมเดลไม่สำเร็จ","ลองอีกครั้ง"],
    ru:["Не удалось загрузить модель","Повторить"],
  };
  const gestures = {
    "zh-HK":["單指轉動，雙指縮放同移動。","放大後按住 Shift 拖動或用方向鍵移動畫面。"],
    en:["Drag to rotate. Use two fingers to zoom and pan.","When zoomed in, hold Shift and drag or use the arrow keys to pan."],
    "zh-CN":["单指旋转，双指缩放和平移。","放大后按住 Shift 拖动或使用方向键平移。"],
    ja:["1 本指で回転、2 本指で拡大・縮小と移動。","拡大中は Shift を押しながらドラッグまたは矢印キーで移動できます。"],
    ko:["한 손가락으로 회전하고 두 손가락으로 확대·축소하거나 이동하세요.","확대 시 Shift 키를 누른 채 드래그하거나 화살표 키로 이동하세요."],
    th:["ใช้นิ้วเดียวหมุน ใช้สองนิ้วซูมและเลื่อน","เมื่อซูมเข้า ให้กด Shift ค้างแล้วลากหรือใช้ปุ่มลูกศรเพื่อเลื่อน"],
    ru:["Вращайте одним пальцем, меняйте масштаб и двигайте двумя.","При увеличении удерживайте Shift и двигайте мышью или стрелками."],
  };
  // Early editions of the console supplied object captions in three languages.
  // Localize those captions without overwriting a newer edition's own copy.
  const originals = ["響應式頁面","事件與程式邏輯","運算與資料處理","相機與光學","影像編排","四旋翼無人機概念","協作網絡","溝通與時間規劃"];
  const captions = {
    "zh-HK":originals,
    en:["Responsive layout","Events & runtime logic","Computation & data","Camera & optics","Image composition","Quadrotor concept","Collaborative network","Communication & planning"],
    "zh-CN":["响应式页面","事件与程序逻辑","运算与数据处理","相机与光学","影像编排","四旋翼无人机概念","协作网络","沟通与时间规划"],
    ja:["レスポンシブレイアウト","イベントとプログラムロジック","計算とデータ処理","カメラと光学","画像の構成","クアッドコプターの構想","協働ネットワーク","コミュニケーションと時間管理"],
    ko:["반응형 레이아웃","이벤트와 프로그램 로직","연산과 데이터 처리","카메라와 광학","이미지 구성","쿼드콥터 구상","협업 네트워크","소통과 시간 관리"],
    th:["เลย์เอาต์ที่ปรับตามหน้าจอ","เหตุการณ์และตรรกะของโปรแกรม","การคำนวณและประมวลผลข้อมูล","กล้องและทัศนศาสตร์","การจัดองค์ประกอบภาพ","แนวคิดโดรนสี่ใบพัด","เครือข่ายการทำงานร่วมกัน","การสื่อสารและการบริหารเวลา"],
    ru:["Адаптивная вёрстка","События и логика программы","Вычисления и обработка данных","Камера и оптика","Композиция изображения","Концепция квадрокоптера","Сеть взаимодействия","Общение и планирование времени"],
  };
  const icons = {
    left:"M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12h-4",
    right:"m16 4 5 5-5 5m5-5H10a6 6 0 0 0 0 12h4",
    reset:"M3.5 5v5h5M4 10a8.5 8.5 0 1 1 1.6 7.5M12 9v3l2 2",
    pause:"M8.5 5v14m7-14v14", play:"M7 4.5 19 12 7 19.5Z",
    open:"M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5", close:"M5 5l14 14M19 5 5 19",
    minus:"M5 12h14", plus:"M5 12h14M12 5v14", prev:"m15 5-7 7 7 7", next:"m9 5 7 7-7 7"
  };
  function glyph(name) {
    return '<svg width="22" height="22" viewBox="0 0 24 24" stroke-width="' + (name === "pause" ? 3.4 : 1.7) +
      '" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" fill="' +
      (name === "play" ? "currentColor" : "none") + '"><path d="' + icons[name] + '"/></svg>';
  }
  const button = name => '<button type="button" data-sv="' + name + '">' + glyph(name) + '</button>';
  const panel = (...buttons) => '<div class="skill-view-tools" role="group">' + buttons.map(button).join("") + '</div>';

  // A bounded map of model numbers and camera angles in this document.
  const visits = new Map();
  let rendererAttempts = 0;
  function mount(scope) {
    const {body, documentElement:html} = document;
    if (body?.dataset.page !== "skills" || body.hasAttribute("data-protected-gate") ||
        location.origin !== base.origin || location.pathname !== new URL("skills.html", base).pathname) return;
    const main = document.querySelector("main#main");
    const zone = main?.querySelector(".skills-console.skills-enhanced");
    if (!zone || zone.hasAttribute("data-skill-view")) return;
    const find = selector => zone.querySelector(selector);
    const all = selector => Array.from(zone.querySelectorAll(selector));
    const canvas = find('[data-lore-canvas][data-point-source="skill"]');
    let scene = canvas?.mountSkillParticles ? null : window.SkillLoreScene;
    if ((!scene?.turn || !scene.expand) && !canvas?.mountSkillParticles) return;
    const visual = canvas?.closest(".skill-visual"), dial = find(".lore-reticle");
    const caption = find(".lore-object-caption"), object = find("[data-skill-object]");
    const workspace = find(".skill-workspace"), navigation = find(".lore-navigation");
    const roster = find(".skill-roster"), directory = find(".lore-directory"), filters = find(".filters");
    const previous = find('[data-skill-step="-1"]'), next = find('[data-skill-step="1"]');
    const tabs = all('.skill-index-entry[role="tab"]'), articles = all(".skill-item");
    if (!visual || !dial || !caption || !object || !workspace || !navigation || !roster ||
        !previous || !next || !tabs.length || tabs.length !== articles.length || workspace.parentElement !== zone) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const touch = matchMedia("(pointer: coarse)");
    let closed = false, held = false, priorCaption = "";
    const restore = [];
    // In a scrollable directory the buttons are the keyboard stops.
    // Do not replace a tabindex supplied by the chapter.
    const categories = directory?.querySelector(".directory-controls");
    if (categories?.querySelector("button") && !categories.hasAttribute("tabindex")) {
      categories.setAttribute("tabindex", "-1");
      restore.push(() => {
        if (categories.getAttribute("tabindex") === "-1") categories.removeAttribute("tabindex");
      });
    }
    // The older numbered tabs name the skill, while the model caption
    // describes what is on screen. Expose both to keyboard users and search.
    // Leave newer consoles' own labels and descriptions alone.
    const described = new Map();
    restore.push(() => {
      for (const [tab, value] of described) {
        if (tab.getAttribute("aria-description") === value) tab.removeAttribute("aria-description");
      }
    });
    function move(node, parent, before = null) {
      const marker = document.createComment("skill-view");
      node.before(marker);
      parent.insertBefore(node, before);
      restore.push(() => marker.replaceWith(node));
    }
    const view = document.createElement("div");
    view.className = "skill-model";
    view.innerHTML = '<div class="skill-model-slot"><div class="skill-view-picture" role="img"></div>' +
      '<div class="skill-load" hidden><span role="status" aria-atomic="true"></span>' +
      '<button type="button" hidden></button></div></div>' + panel("left","pause","right","reset","open");
    zone.insertBefore(view, workspace);
    const slot = find(".skill-model-slot");
    const picture = find(".skill-view-picture"), notice = find(".skill-load");
    const message = notice.querySelector("span"), retry = notice.querySelector("button");
    move(dial, visual, canvas);
    move(visual, picture);
    move(caption, view, view.lastElementChild);
    move(navigation, zone, workspace);
    // An article can keep its semantics inside a labelled tabpanel. Retain
    // the original node, id, filter hooks, text and every registered listener.
    const panels = tabs.map((tab, i) => {
      const item = articles[i];
      if (!item.matches('article[role="tabpanel"]') || !tab.id || tab.getAttribute("aria-controls") !== item.id) return null;
      const box = document.createElement("div");
      box.id = "skill-view-panel-" + i;
      box.setAttribute("role","tabpanel");
      box.setAttribute("aria-labelledby",tab.id);
      box.tabIndex = 0;
      item.before(box);
      box.append(item);
      tab.setAttribute("aria-controls",box.id);
      const tabIndex = item.getAttribute("tabindex");
      item.removeAttribute("role");
      item.removeAttribute("tabindex");
      restore.push(() => {
        box.replaceWith(item);
        tab.setAttribute("aria-controls",item.id);
        item.setAttribute("role","tabpanel");
        if (tabIndex !== null) item.setAttribute("tabindex",tabIndex);
      });
      return box;
    });
    const dialog = document.createElement("dialog");
    dialog.className = "skill-view-dialog";
    dialog.setAttribute("aria-labelledby","skill-view-name");
    dialog.setAttribute("aria-describedby","skill-view-hint");
    dialog.innerHTML =
      '<div class="skill-view-heading"><p id="skill-view-name" aria-live="polite"></p>' + button("close") + '</div>' +
      '<div class="skill-view-stage"></div><div class="skill-view-footer">' +
      '<div class="skill-view-steps">' + button("prev") + '<span class="skill-view-count"></span>' + button("next") + '</div>' +
      panel("left","pause","right","reset") +
      '<div class="skill-view-zoom">' + button("minus") + '<span class="skill-view-ratio"></span>' + button("plus") + '</div></div>' +
      '<p class="skill-view-tips" id="skill-view-hint"></p>';
    zone.append(dialog);
    const expand = find('[data-sv="open"]'), close = find('[data-sv="close"]');
    expand.setAttribute("aria-haspopup","dialog");
    expand.hidden = !dialog.showModal;
    const language = () => Object.hasOwn(controls, html.lang) ? html.lang : "en";
    const blocked = () => document.hidden || main.inert || !main.isConnected || html.classList.contains("portfolio-session-checking");
    const motionOff = () => reduced.matches || body.classList.contains("motion-paused");
    // The older router remembers only the latest tab for this chapter.
    // Each history entry can instead have its own selection and still view.
    const route = history.state?.portfolioRoute;
    let pendingView;
    function rememberView() {
      if (!route) return;
      visits.delete(route);
      const index = tabs.findIndex(tab => tab.getAttribute("aria-selected") === "true");
      if (index < 0 || tabs[index].hidden) return;
      const {scene, model, yaw, elevation} = canvas.dataset;
      let pose = pendingView?.index === index ? pendingView : null;
      if ((held || motionOff()) && Number(scene) === index && model === "cloud" &&
          Number.isFinite(+yaw) && Number.isFinite(+elevation)) {
        pose = {index, yaw:+yaw, elevation:+elevation};
      }
      visits.set(route, {index, held, pose});
      if (visits.size > 12) visits.delete(visits.keys().next().value);
    }
    function restorePose() {
      if (!pendingView || closed) return;
      if (Number(canvas.dataset.scene) !== pendingView.index) {
        pendingView = null;
        return;
      }
      if (blocked() || body.classList.contains("is-booting") ||
          html.classList.contains("portfolio-finder-open") || canvas.dataset.model !== "cloud") return;
      const {yaw, elevation} = pendingView;
      pendingView = null;
      if (!held && !motionOff()) return;
      scene.reset();
      if (yaw || elevation) scene.turn(yaw, elevation);
    }
    function restoreView() {
      const saved = visits.get(route);
      const tab = saved && tabs[saved.index];
      if (closed || !tab?.isConnected || !zone.contains(tab) || !tab.matches('button[type="button"]') ||
          tab.matches(':disabled, [aria-disabled="true"]') || tab.closest('[hidden], [aria-hidden="true"]')) return;
      if (tab.getAttribute("aria-selected") !== "true") tab.click();
      if (tab.getAttribute("aria-selected") !== "true") return;
      pendingView = saved.pose;
      held = saved.held;
      syncMotion();
    }

    // Motion, loading and language events can overlap. Leave unchanged
    // accessible names and live text in place when refreshing the controls.
    function setText(node, value) {
      if (node && node.textContent !== value) node.textContent = value;
    }
    function setLabel(node, value) {
      if (node && node.getAttribute("aria-label") !== value) node.setAttribute("aria-label", value);
    }
    function nameButton(node, value) {
      if (node.title !== value) node.title = value;
      setLabel(node, value);
    }
    function syncOrbit() {
      window.SkillLoreOrbit?.pause?.(!notice.hidden || zone.dataset.skillMotion === "still" ||
        dialog.open || body.classList.contains("is-booting"));
    }
    function syncMotion() {
      if (closed) return;
      const disabled = motionOff(), still = held || disabled || blocked() || html.classList.contains("portfolio-finder-open");
      const motion = still ? "still" : "moving";
      if (zone.dataset.skillMotion !== motion) zone.dataset.skillMotion = motion;
      scene?.hold(held);
      restorePose();
      syncOrbit();
      for (const node of all('[data-sv="pause"]')) {
        node.toggleAttribute("hidden", disabled);
        nameButton(node, controls[language()][held ? 4 : 3]);
        if (node.dataset.held !== String(held)) {
          node.dataset.held = String(held);
          node.innerHTML = glyph(held ? "play" : "pause");
        }
      }
    }
    function syncZoom() {
      const percent = Number(canvas.dataset.zoom) || 100;
      setText(find(".skill-view-ratio"), percent + "%");
      for (const [name, limit] of [["minus",percent <= 100],["plus",percent >= 200]]) {
        const control = find('[data-sv="' + name + '"]'), value = String(limit);
        if (control.getAttribute("aria-disabled") !== value) control.setAttribute("aria-disabled",value);
      }
    }
    function syncImage() {
      const busy = canvas.dataset.model === "loading";
      const failed = canvas.dataset.model === "error";
      const lang = language(), [problem, again] = unavailable[lang];
      const waiting = busy && canvas.dataset.phase === "waiting";
      const text = failed ? problem : waiting ? controls[lang][15] : "";
      restorePose();
      // Keep the status and action outside the busy image for screen readers.
      if (picture.getAttribute("aria-busy") !== String(busy)) picture.setAttribute("aria-busy", String(busy));
      setLabel(picture, text || object.textContent || controls[lang][0]);
      if (!failed && document.activeElement === retry) {
        (dialog.open ? close : tabs.find(tab => tab.getAttribute("aria-selected") === "true"))?.focus({preventScroll:true});
      }
      const hideNotice = !text;
      if (notice.hidden !== hideNotice) {
        notice.hidden = hideNotice;
        syncOrbit();
      }
      setText(message, text);
      retry.toggleAttribute("hidden", !failed);
      setText(retry, again);
    }
    // One tab change can arrive alongside a language or filter refresh.
    // Read the final selection once, before the browser paints.
    let queued = false;
    function scheduleUpdate() {
      if (closed || queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        update();
      });
    }
    function update() {
      if (closed) return;
      const lang = language(), copy = controls[lang];
      const selected = tabs.findIndex(tab => tab.getAttribute("aria-selected") === "true");
      const visible = tabs.filter(tab => !tab.hidden);
      const position = visible.indexOf(tabs[selected]);
      view.toggleAttribute("hidden", !visible.length);
      if (view.hidden && dialog.open) dismiss(false);
      for (const [i, box] of panels.entries()) box?.toggleAttribute("hidden", i !== selected || tabs[i].hidden);
      setLabel(previous, copy[10]);
      setLabel(next, copy[11]);
      setLabel(roster, copy[12]);
      setLabel(filters, copy[13]);
      setText(find('[data-skills-text="category"]'), copy[13]);
      setText(find(".lore-help"), copy[14]);
      setText(find('[data-skills-text="credit"]'), copy[16] + " ");
      if (selected >= 0 && (originals.includes(object.textContent) || (priorCaption && object.textContent === priorCaption))) {
        priorCaption = captions[lang]?.[selected] || originals[selected] || "";
        if (priorCaption) setText(object, priorCaption);
      }
      if (tabs.length === originals.length && selected >= 0 &&
          Object.values(captions).some(row => row[selected] === object.textContent)) {
        tabs.forEach((tab, i) => {
          if (tab.hasAttribute("aria-description") && tab.getAttribute("aria-description") !== described.get(tab)) return;
          const name = captions[lang]?.[i] || originals[i];
          if (name !== tab.getAttribute("aria-description")) tab.setAttribute("aria-description", name);
          described.set(tab, name);
        });
      }
      const title = object.textContent || tabs[selected]?.title || copy[0];
      const controlsByName = {left:1, right:2, reset:5, open:6, close:7, minus:8, plus:9, prev:10, next:11};
      for (const node of all("[data-sv]")) {
        if (node.dataset.sv === "pause") continue;
        nameButton(node, copy[controlsByName[node.dataset.sv]]);
      }
      for (const node of all(".skill-view-tools")) setLabel(node, copy[0] + " · " + title);
      setText(find("#skill-view-name"), title);
      setText(find(".skill-view-tips"), touch.matches ? gestures[lang][0] : copy[14] + " " + gestures[lang][1]);
      setText(find(".skill-view-count"), (position + 1) + " / " + visible.length);
      find(".skill-view-steps").toggleAttribute("hidden", visible.length < 2);
      syncImage();
      syncZoom();
      syncMotion();
    }
    // Fit the modal before autofocus. A page magnified by the browser can
    // expose only part of the fixed layout, independently of model zoom.
    const viewport = window.visualViewport;
    function fitViewport() {
      if (!viewport) return;
      const zoomed = viewport.scale > 1.01;
      dialog.toggleAttribute("data-zoomed", zoomed);
      if (!zoomed) return;
      dialog.style.setProperty("--sv-x", viewport.offsetLeft + "px");
      dialog.style.setProperty("--sv-y", viewport.offsetTop + "px");
      dialog.style.setProperty("--sv-width", viewport.width + "px");
      dialog.style.setProperty("--sv-height", viewport.height + "px");
      dialog.style.setProperty("--sv-scale", viewport.scale);
    }
    function followViewport() {
      if (dialog.open) fitViewport();
    }
    function dismiss(restoreFocus = true) {
      if (!dialog.contains(visual)) return;
      if (dialog.open) dialog.close();
      slot.append(picture, notice);
      html.classList.remove("skill-view-open");
      scene.expand(false);
      syncMotion();
      if (restoreFocus && !blocked()) expand.focus({preventScroll:true});
    }
    function show() {
      if (blocked() || dialog.open || document.querySelector("dialog[open]") || !dialog.showModal) return;
      try {
        fitViewport();
        dialog.showModal();
        html.classList.add("skill-view-open");
        find(".skill-view-stage").append(picture, notice);
        scene.expand(true);
        syncMotion();
        close.focus({preventScroll:true});
      } catch { dismiss(false); }
    }
    function toggle() {
      if (motionOff()) return;
      held = !held;
      syncMotion();
    }
    function keys(event) {
      if (!scene || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || blocked()) return;
      if (dialog.open && event.key === "Tab") {
        const buttons = Array.from(dialog.querySelectorAll("button")).filter(n => n.getClientRects().length);
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        return;
      }
      const step = event.shiftKey ? 5 : 15;
      if (dialog.open && event.shiftKey && Number(canvas.dataset.zoom) > 100 && event.key.startsWith("Arrow")) {
        const x = event.key === "ArrowLeft" ? .08 : event.key === "ArrowRight" ? -.08 : 0;
        const y = event.key === "ArrowUp" ? .08 : event.key === "ArrowDown" ? -.08 : 0;
        scene.pan(x, y);
      } else if (event.key === "ArrowLeft") scene.turn(-step);
      else if (event.key === "ArrowRight") scene.turn(step);
      else if (event.key === "ArrowUp") scene.turn(0, -step);
      else if (event.key === "ArrowDown") scene.turn(0, step);
      else if (event.key === "0" || event.key === "Home") scene.reset();
      else if (dialog.open && ["+", "="].includes(event.key)) scene.zoom(.25);
      else if (dialog.open && event.key === "-") scene.zoom(-.25);
      else if (dialog.open && event.key === "PageUp") previous.click();
      else if (dialog.open && event.key === "PageDown") next.click();
      else if (dialog.open && event.key === "Escape") dismiss();
      else return;
      event.preventDefault();
      event.stopPropagation();
    }
    const {on} = scope;
    // A failed renderer request can be retried without reloading the
    // protected chapter or losing the selected tab. Model retries only
    // request the failed .bin, leaving all successful downloads intact.
    const tools = view.querySelector(".skill-view-tools");
    tools.hidden = !scene;
    let cancelRetry;
    on(retry, "click", () => {
      if (blocked() || canvas.dataset.model !== "error") return;
      if (scene) return scene.retry();
      canvas.dataset.model = "loading";
      canvas.dataset.phase = "waiting";
      const script = document.createElement("script");
      // Removing a timed-out script does not always cancel its transfer.
      // A new attempt must not join a request that is still stalled.
      const src = new URL("assets/skill-particles.js?v=3", base);
      if (++rendererAttempts > 1) src.searchParams.set("retry", rendererAttempts);
      script.src = src.href;
      function finish(event) {
        scope.clearTimeout(timer);
        script.onload = script.onerror = cancelRetry = null;
        script.remove();
        if (closed) return;
        const install = window.installSkillParticles;
        if (event?.type === "load" && install?.version === 3 && canvas.mountSkillParticles?.(install)) {
          scene = window.SkillLoreScene;
          tools.hidden = false;
          update();
        } else {
          canvas.dataset.phase = "error";
          canvas.dataset.model = "error";
        }
      }
      const timer = scope.setTimeout(finish, 10000);
      script.onload = script.onerror = cancelRetry = finish;
      document.head.append(script);
    });
    if (viewport) {
      on(viewport, "resize", followViewport);
      on(viewport, "scroll", followViewport);
    }
    const actions = {
      open:show, close:() => dismiss(), pause:toggle, reset:() => scene.reset(),
      left:() => scene.turn(-15), right:() => scene.turn(15),
      minus:() => scene.zoom(-.25), plus:() => scene.zoom(.25),
      prev:() => previous.click(), next:() => next.click()
    };
    for (const node of all("[data-sv]")) {
      on(node, "click", () => { if (!blocked()) actions[node.dataset.sv](); });
    }
    on(view, "keydown", keys);
    on(dialog, "keydown", keys);
    on(dialog, "cancel", event => { event.preventDefault(); dismiss(); });
    on(dialog, "close", () => { if (!dialog.open) dismiss(); });
    on(document, "portfolio:skill", scheduleUpdate);
    on(document, "portfolio:language", scheduleUpdate);
    if (categories) on(categories, "focusin", event => {
      const item = event.target;
      if (directory.open && item.matches("button:focus-visible")) {
        item.scrollIntoView({block:"nearest", inline:"nearest", behavior:"instant"});
      }
    });
    on(document, "portfolio:filter", () => {
      if (directory?.open) {
        directory.open = false;
        directory.querySelector("summary")?.focus({preventScroll:true});
      }
      scheduleUpdate();
    });
    on(document, "pointerdown", event => {
      if (directory?.open && !directory.contains(event.target)) directory.open = false;
    });
    on(document, "portfolio:navigation-start", () => dismiss(false));
    on(window, "pagehide", () => dismiss(false));
    on(document, "visibilitychange", () => {
      if (document.hidden) dismiss(false);
      syncMotion();
    });
    on(document, "portfolio:motion", syncMotion);
    on(reduced, "change", syncMotion);
    on(touch, "change", update);
    const state = new MutationObserver(records => {
      if (blocked()) dismiss(false);
      if (records.some(r => r.attributeName === "lang")) scheduleUpdate();
      else syncMotion();
    });
    state.observe(html, {attributes:true,attributeFilter:["class","lang"]});
    state.observe(body, {attributes:true,attributeFilter:["class"]});
    state.observe(main, {attributes:true,attributeFilter:["inert"]});
    const loading = new MutationObserver(records => {
      if (records.some(r => r.attributeName !== "data-zoom")) syncImage();
      if (records.some(r => r.attributeName === "data-zoom")) syncZoom();
    });
    loading.observe(canvas, {attributes:true,attributeFilter:["data-model","data-phase","data-zoom"]});
    zone.dataset.skillView = "ready";
    update();
    // Restore after the router has reapplied its filters and the last
    // chapter-wide tab. Let the selected model finish loading before turning.
    if (visits.has(route)) queueMicrotask(restoreView);
    scope.cleanup(() => {
      rememberView();
      closed = true;
      cancelRetry?.();
      loading.disconnect();
      state.disconnect();
      dismiss(false);
      delete zone.dataset.skillView;
      delete zone.dataset.skillMotion;
      for (const undo of restore.reverse()) undo();
      view.remove();
      dialog.remove();
    });
  }
  window.PORTFOLIO_PAGES.register("skill-view", script, mount);
})();
