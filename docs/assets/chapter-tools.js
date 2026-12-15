/* Optional improvements for existing chapters. Keep the original form,
   directory index, dialog triggers, course summaries and their event handlers. */
(() => {
  'use strict';
  const script = document.currentScript?.src;
  if (!script || window.PORTFOLIO_CHAPTER_TOOLS) return;
  window.PORTFOLIO_CHAPTER_TOOLS = true;
  const labels = {
    'zh-HK': ['內容有更新，請重新產生草稿再複製或下載。','展開所有課程','收起所有課程','清除篩選'],
    'zh-CN': ['内容已修改。请重新生成草稿，再复制或下载。','展开所有课程','收起所有课程','清除筛选'],
    en: ['Your message has changed. Prepare a new draft before copying or downloading.','Expand all courses','Collapse all courses','Clear filters'],
    ja: ['内容を変更しました。コピーやダウンロードの前に下書きを作り直してください。','すべての科目を開く','すべての科目を閉じる','絞り込みを解除'],
    ko: ['내용이 변경되었습니다. 복사하거나 다운로드하기 전에 초안을 다시 작성하세요.','모든 과목 펼치기','모든 과목 접기','필터 초기화'],
    th: ['คุณแก้ไขข้อความแล้ว โปรดสร้างฉบับร่างใหม่ก่อนคัดลอกหรือดาวน์โหลด','ขยายทุกรายวิชา','ย่อทุกรายวิชา','ล้างตัวกรอง'],
    ru: ['Текст изменён. Создайте новый черновик перед копированием или скачиванием.','Развернуть все курсы','Свернуть все курсы','Сбросить фильтры']
  };
  const words = () => labels[document.documentElement.lang] || labels.en;

  function draft({main, on, cleanup, memory}) {
    const form = main.querySelector('form#contact-form');
    const message = form?.querySelector('textarea[name="message"]');
    const submit = form?.querySelector('[data-form-ready]');
    const result = main.querySelector('#message-result');
    const preview = result?.querySelector('#message-preview');
    if (!message || !submit || !preview || !result.querySelector('#copy-message') ||
        !result.querySelector('#download-message') || form.hasAttribute('action')) return;

    const note = document.createElement('p');
    note.className = 'chapter-draft-note';
    note.setAttribute('role','status');
    submit.before(note);
    const count = document.createElement('span');
    count.className = 'chapter-message-count';
    count.setAttribute('aria-hidden','true');
    if (message.maxLength > 0) message.after(count);
    function updateCount() {
      if (count.isConnected) count.textContent = message.textLength + ' / ' + message.maxLength;
    }

    // The old composer regenerates the previous preview on language change.
    // Remember only whether the visitor has edited it, never any field value.
    let restoring = true;
    function refresh() {
      updateCount();
      const stale = !!memory.changed;
      if (stale) result.hidden = true;
      const text = stale ? words()[0] : '';
      if (note.textContent !== text) note.textContent = text;
    }
    function changed(event) {
      updateCount();
      if (restoring && !event.isTrusted) return;
      if (result.hidden || !preview.textContent) return;
      memory.changed = true;
      refresh();
    }
    on(form,'input',changed);
    on(form,'change',changed);
    on(form,'reset',event => queueMicrotask(() => {
      if (!event.defaultPrevented && form.isConnected) changed(event);
    }));
    // The document receives the event after the page's submit handler has
    // validated the draft and made its preview visible.
    on(document,'submit',event => {
      if (event.target !== form) return;
      if (event.defaultPrevented && !result.hidden && preview.textContent && !form.matches(':invalid')) {
        memory.changed = false;
      }
      refresh();
    });
    on(result,'click',event => {
      if (!memory.changed || !event.target.closest('#copy-message, #download-message')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      submit.focus();
    }, {capture:true});
    queueMicrotask(() => {
      // The router restores controls synchronously after mounting scripts.
      restoring = false;
      if (form.isConnected) refresh();
    });
    cleanup(() => { note.remove(); count.remove(); });
    return refresh;
  }

  function education({main, on, cleanup}) {
    const list = main.querySelector('.edu-course-ledger');
    const courses = [...list?.querySelectorAll(':scope > details') || []];
    if (courses.length < 2 || courses.some(course => course.hasAttribute('name') ||
        !course.querySelector(':scope > summary'))) return;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'chapter-courses';
    list.before(toggle);
    const allOpen = () => courses.every(course => course.open);
    const refresh = () => {
      const text = words()[allOpen() ? 2 : 1];
      if (toggle.textContent !== text) toggle.textContent = text;
    };
    const pending = new WeakMap();
    on(list,'click',event => {
      const course = event.target.closest('summary')?.parentElement;
      if (course) pending.delete(course);
    });
    on(toggle,'click',() => {
      const open = !allOpen();
      for (const course of courses) {
        // An older chapter animates the content height, then writes the
        // previous choice on finish. Let a later bulk command take priority
        // unless the visitor has since toggled this course individually.
        pending.set(course,open);
        const content = course.querySelector(':scope > .edu-course-content');
        for (const animation of content?.getAnimations?.() || []) {
          if (animation.playState !== 'running' || !animation.effect?.getKeyframes?.().some(frame => 'height' in frame)) continue;
          on(animation,'finish',() => {
            if (pending.get(course) === open) course.open = open;
            refresh();
          },{once:true});
        }
        course.open = open;
      }
      refresh();
    });
    for (const course of courses) on(course,'toggle',refresh);
    cleanup(() => toggle.remove());
    return refresh;
  }

  // Native dialogs centre on the layout viewport. Under pinch zoom a
  // phone may display only a small part of that area.
  function fitDetails({main, on, cleanup}) {
    const view = window.visualViewport;
    const dialogs = [...main.querySelectorAll('dialog')].filter(d => d.querySelector('.dialog-top .dialog-close'));
    if (!view || !dialogs.length) return;
    let frame, current, progress = 0;
    function clear(d) {
      if (!d?.hasAttribute('data-detail-zoom')) return;
      d.removeAttribute('data-detail-zoom');
      for (const name of ['left','top','width','height','scale']) d.style.removeProperty('--detail-' + name);
    }
    function place(d) {
      if (view.scale <= 1.01) return clear(d);
      d.style.setProperty('--detail-left',view.offsetLeft + 'px');
      d.style.setProperty('--detail-top',view.offsetTop + 'px');
      d.style.setProperty('--detail-width',view.width + 'px');
      d.style.setProperty('--detail-height',view.height + 'px');
      d.style.setProperty('--detail-scale',view.scale);
      if (!d.hasAttribute('data-detail-zoom')) d.setAttribute('data-detail-zoom','');
    }
    function follow() {
      if (frame || !current?.open) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!current?.open) return;
        const zoomed = current.hasAttribute('data-detail-zoom');
        if (!zoomed && view.scale <= 1.01) return;
        const resized = !zoomed || view.scale <= 1.01 ||
          current.style.getPropertyValue('--detail-width') !== view.width + 'px' ||
          current.style.getPropertyValue('--detail-height') !== view.height + 'px';
        place(current);
        if (resized) current.scrollTop = progress * (current.scrollHeight - current.clientHeight);
      });
    }
    function opened() {
      const next = dialogs.find(d => d.open);
      if (current !== next) clear(current);
      current = next;
      progress = 0;
      if (!current) return;
      place(current);
      current.scrollTop = 0;
    }
    const changes = new MutationObserver(opened);
    for (const d of dialogs) {
      // Position before autofocus, with an observer for older browsers.
      on(d,'beforetoggle',event => { if (event.newState === 'open') place(d); });
      changes.observe(d,{attributes:true,attributeFilter:['open']});
      on(d,'scroll',() => {
        if (d !== current || !d.open || frame) return;
        const extent = d.scrollHeight - d.clientHeight;
        if (extent > 0) progress = Math.max(0,Math.min(1,d.scrollTop / extent));
      });
    }
    on(view,'resize',follow);
    on(view,'scroll',follow);
    opened();
    cleanup(() => {
      changes.disconnect();
      if (frame) cancelAnimationFrame(frame);
      dialogs.forEach(clear);
    });
  }

  function projects({main, on, cleanup}) {
    const zone = main.querySelector('[data-filter-zone="projects"]');
    const search = zone?.querySelector('input[data-search]');
    const result = zone?.querySelector('[data-result]');
    const reset = zone?.querySelector('[data-reset]');
    const all = zone?.querySelector('[data-filter="all"]');
    if (!search || !result || !reset || !all || !zone.querySelector('[data-filter-item]')) return;

    fitDetails({main, on, cleanup});
    const row = document.createElement('div');
    row.className = 'chapter-results';
    const clear = document.createElement('button');
    clear.type = 'button';
    result.before(row);
    row.append(result, clear);
    function refresh() {
      const text = words()[3];
      if (clear.textContent !== text) clear.textContent = text;
      // The empty state already includes a reset button.
      clear.hidden = (!search.value && all.getAttribute('aria-pressed') === 'true') ||
        !!reset.getClientRects().length;
    }
    function clearFilters() {
      reset.click();
      search.focus({preventScroll:true});
      refresh();
    }
    on(clear,'click',clearFilters);
    on(document,'portfolio:filter',refresh);
    on(zone,'input',refresh);
    on(zone,'click',event => { if (event.target.closest('[data-filter],[data-reset]')) refresh(); });
    on(search,'keydown',event => {
      if (event.isComposing || event.keyCode === 229 || event.defaultPrevented ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (event.key === 'Escape' && (search.value || all.getAttribute('aria-pressed') === 'false')) {
        event.preventDefault();
        clearFilters();
      }
    });
    cleanup(() => { row.replaceWith(result); });
    return refresh;
  }

  // The work scene already handles scrolling, system preferences and the
  // footer motion toggle. Only own pauses caused by our foreground overlays.
  function experience({main, on, cleanup}) {
    const hero = main.matches('.experience-neon-page') && main.querySelector('.work-hero');
    const video = hero && hero.querySelector('.work-art video.work-film');
    if (!video || video.controls || !video.loop || !(video.muted || video.defaultMuted)) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const body = document.body;
    const root = document.documentElement;
    const links = hero.querySelector('.work-hero-links');
    const actions = {
      'zh-HK':['暫停網站動畫','繼續播放網站動畫'],
      'zh-CN':['暂停网站动画','继续播放网站动画'],
      en:['Pause site animations','Resume site animations'],
      ja:['サイトのアニメーションを一時停止','サイトのアニメーションを再開'],
      ko:['사이트 애니메이션 일시 정지','사이트 애니메이션 다시 재생'],
      th:['หยุดภาพเคลื่อนไหวบนเว็บไซต์ชั่วคราว','เล่นภาพเคลื่อนไหวบนเว็บไซต์ต่อ'],
      ru:['Приостановить анимацию на сайте','Возобновить анимацию на сайте']
    };
    const original = () => body.querySelector('.footer-links button.ambient-toggle');
    let resume = false, shortcut, skipScene = false;
    // Firefox can tab into the silent backdrop behind the title. Leave
    // author-defined keyboard targets and native film controls alone.
    function restoreSceneFocus() {
      if (skipScene && video.getAttribute('tabindex') === '-1') video.removeAttribute('tabindex');
      skipScene = false;
    }
    function refresh() {
      if (!main.isConnected) return;
      if (video.controls) restoreSceneFocus();
      else if (!video.matches('[tabindex], [role], [onclick]')) {
        video.tabIndex = -1;
        skipScene = true;
      }
      const paused = body.classList.contains('motion-paused');
      const toggle = original();
      if (!shortcut && links && toggle && !hero.querySelector('button, .work-film-toggle') &&
          !links.matches('a, [role="button"]')) {
        shortcut = document.createElement('button');
        shortcut.type = 'button';
        shortcut.className = 'chapter-motion';
        on(shortcut,'click',() => original()?.click());
        links.append(shortcut);
      }
      if (shortcut) {
        shortcut.hidden = !toggle || toggle.disabled || reduced.matches;
        shortcut.dataset.paused = String(paused);
        shortcut.title = (actions[root.lang] || actions.en)[paused ? 1 : 0];
        shortcut.setAttribute('aria-label',shortcut.title);
      }
      if (paused || reduced.matches || !video.muted || video.controls || video.error) {
        resume = false;
        return;
      }
      if (main.inert || document.hidden || root.matches('.portfolio-finder-open,.portfolio-session-checking') ||
          body.classList.contains('portfolio-viewing')) {
        if (!video.paused && !video.ended) {
          resume = true;
          video.pause();
        }
      } else if (resume) {
        resume = false;
        const bounds = video.getBoundingClientRect();
        if (video.paused && bounds.width && bounds.height && bounds.top < innerHeight && bounds.bottom > 0) {
          video.play()?.catch(() => {});
        }
      }
    }
    const state = new MutationObserver(refresh);
    state.observe(body,{attributes:true,attributeFilter:['class']});
    state.observe(root,{attributes:true,attributeFilter:['class','lang']});
    state.observe(main,{attributes:true,attributeFilter:['inert']});
    state.observe(video,{attributes:true,attributeFilter:['controls']});
    on(document,'visibilitychange',refresh);
    on(document,'portfolio:motion',refresh);
    on(video,'play',refresh);
    on(reduced,'change',refresh);
    cleanup(() => {
      state.disconnect();
      restoreSceneFocus();
      shortcut?.remove();
    });
    return refresh;
  }

  const enhance = {contact:draft, education, projects, experience};
  function mount(scope) {
    const main = document.querySelector('main#main');
    const page = document.body.dataset.page;
    if (!main || !Object.hasOwn(enhance, page) || main.hasAttribute('data-chapter-tools')) return;
    const events = new AbortController(), disposers = [];
    const on = (node, name, fn, options) => node.addEventListener(name, fn, {...options, signal:events.signal});
    const refresh = enhance[page]({main, on, cleanup:fn => disposers.push(fn), memory:scope?.memory || {}});
    if (!refresh) return;
    main.setAttribute('data-chapter-tools','');
    on(document,'portfolio:language',refresh);
    on(document,'portfolio:navigated',refresh);
    on(window,'pageshow',refresh);
    refresh();
    function dispose() {
      events.abort();
      for (const fn of disposers) fn();
      main.removeAttribute('data-chapter-tools');
    }
    scope?.cleanup(dispose);
    return dispose;
  }
  if (window.PORTFOLIO_PAGES?.register) window.PORTFOLIO_PAGES.register('chapter-tools', script, mount);
  else {
    let dispose = mount();
    document.addEventListener('portfolio:navigated', () => {
      if (document.querySelector('main[data-chapter-tools]')) return;
      dispose?.();
      dispose = mount();
    });
  }
})();
