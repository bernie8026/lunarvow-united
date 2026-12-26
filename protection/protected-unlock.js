"use strict";
(() => {
  const base = new URL("./", document.currentScript.src);
  const workerUrl = new URL("protected-worker.js", base);
  const authOrigin = document.querySelector('meta[name="portfolio-auth-origin"]')?.content;
  const route = '/v1/portfolio/verification';
  const panel = document.getElementById("verification-panel");
  const challenge = document.getElementById("gate-challenge");
  const retry = document.getElementById("verification-retry");
  const reload = document.getElementById("verification-reload");
  const languageGroup = document.getElementById('gate-languages');
  const languageButtons = Array.from(document.querySelectorAll('[data-gate-language]'));
  const status = document.getElementById("gate-status");
  const loading = document.getElementById("gate-loading");
  const loadingStatus = document.getElementById("gate-loading-status");
  const loadingBar = document.getElementById("gate-loading-progress");
  const loadingAmount = document.getElementById("gate-loading-amount");
  const stepList = document.getElementById('gate-loading-steps');
  const loaderTitle = document.getElementById('gate-loading-title');
  const transfer = document.getElementById('gate-transfer');
  const fileCount = document.getElementById('gate-file-count');
  const fileLabels = {'zh-HK':'檔案',en:'Files','zh-CN':'文件',ja:'ファイル',ko:'파일',th:'ไฟล์',ru:'Файлы'};
  const blockLabels = {'zh-HK':'傳送',en:'Sending','zh-CN':'传送',ja:'転送',ko:'전송',th:'กำลังส่ง',ru:'Передача'};
  const resume = document.getElementById('gate-continue');
  const resourceCopy = {
    'zh-HK':['準備全站內容','正在準備所有頁面、模型同媒體…','載入中斷，進度會保留 3 分鐘。','重試未完成嘅檔案'],
    en:['Prepare site','Preparing pages, models and media…','Loading paused. You have 3 minutes to resume.','Retry missing files'],
    'zh-CN':['准备网站','正在准备所有页面、模型和媒体…','加载已暂停，进度将保留 3 分钟。','重试未完成的文件'],
    ja:['サイトの準備','ページ、モデル、メディアを準備中…','読み込みを一時停止しました。3 分以内に再試行してください。','未完了のファイルを再試行'],
    ko:['사이트 준비','페이지, 모델 및 미디어 준비 중…','로딩이 중단됐습니다. 3분 이내에 다시 시도해 주세요.','남은 파일 다시 시도'],
    th:['เตรียมเว็บไซต์','กำลังเตรียมหน้าเว็บ โมเดล และสื่อ…','การโหลดหยุดชั่วคราว โปรดลองอีกครั้งภายใน 3 นาที','ลองโหลดไฟล์ที่เหลืออีกครั้ง'],
    ru:['Подготовка','Загружаем страницы, модели и медиа…','Загрузка приостановлена. Продолжите в течение 3 минут.','Загрузить оставшиеся файлы']
  };
  let siteBytes = 0, resources = null, resumeLoading, estimateOwner, preloadPort = false, archiveBlocks = false;
  let openStep = '', blockProgress = '';
  const preparationError = {
    'zh-HK':'未能準備作品集，請重新驗證。',
    en:'Could not prepare the portfolio. Please verify again.',
    'zh-CN':'未能准备作品集，请重新验证。',
    ja:'作品集を準備できませんでした。もう一度認証してください。',
    ko:'포트폴리오를 준비할 수 없습니다. 다시 인증해 주세요.',
    th:'เตรียมพอร์ตโฟลิโอไม่สำเร็จ โปรดยืนยันอีกครั้ง',
    ru:'Не удалось подготовить портфолио. Пройдите проверку ещё раз.'
  };
  const reconnecting = {
    'zh-HK':'載入暫停咗，正在重新連線…',
    en:'Loading stalled. Reconnecting…',
    'zh-CN':'加载已暂停，正在重新连接…',
    ja:'読み込みが止まりました。再接続しています…',
    ko:'로딩이 멈춰 다시 연결하고 있습니다…',
    th:'การโหลดหยุดชั่วคราว กำลังเชื่อมต่อใหม่…',
    ru:'Загрузка приостановлена. Подключаемся повторно…'
  };
  resume?.addEventListener('click', () => resumeLoading?.());
  const stages = Array.from(document.querySelectorAll('[data-loader-step]'));
  const loaderStages = { authenticating: 0, downloading: 1, decrypting: 2, unpacking: 3, gathering: 4, reconnecting: 4, interrupted: 4, opening: 4 };

  // Remove the worker's document-reload flag without re-encoding the
  // visitor's query or losing the original fragment.
  if (location.hash && /[?&]lv-recheck=1$/.test(location.search)) {
    const clean = new URL(location.href);
    clean.search = clean.search.replace(/[?&]lv-recheck=1$/, "");
    try { history.replaceState(history.state, "", clean); } catch {}
  }

  // Discard retired enrollment fragments before loading any third-party code.
  if (new URLSearchParams(location.hash.slice(1)).has('passkey-setup')) {
    history.replaceState(null, '', location.pathname + location.search);
  }

  const dictionary = {
    'zh-HK': {
      languages: '語言', skip: '跳到人機驗證',
      reload: '驗證沒有反應？重新載入',
      locale: 'zh-tw', title: '個人作品集', intro: '攝影、網頁設計與 STEM 創作', heading: '人機驗證',
      footer: '由 Cloudflare Turnstile 提供驗證', retry: '重新驗證', preparing: '正在準備驗證…',
      ready: '驗證成功後，頁面會自動開啟。', ended: '上次驗證已失效，請重新驗證。', expired: '驗證已過期，請再試一次。',
      rejected: '未能通過驗證，請再試一次。', limited: '驗證次數太頻密，請稍候再試。',
      retryReady: '可以重新驗證。',
      unavailable: '未能載入驗證服務。請檢查網絡連線，並允許載入 Cloudflare Turnstile。',
      failed: '未能開啟作品集，請檢查網絡連線後再試。', unsupported: '請使用支援 JavaScript 同安全連線嘅新版瀏覽器。',
      authenticating: '正在核實驗證結果…', downloading: '正在下載加密作品集…', decrypting: '正在解密作品集…',
      unpacking: '正在準備內容…', opening: '正在開啟頁面…', steps: ['載入作品集','驗證','下載','解密','解壓','開啟'],
    },
    en: {
      languages: 'Language', skip: 'Skip to verification',
      reload: 'Stuck? Reload verification',
      locale: 'en', title: 'Portfolio', intro: 'Photography, web design and STEM projects', heading: 'Verify you’re human',
      footer: 'Verification by Cloudflare Turnstile', retry: 'Try again', preparing: 'Preparing verification…',
      ready: 'Your page will open automatically after verification.', ended: 'Please verify again to return to this page.', expired: 'Verification expired. Please try again.',
      rejected: 'Verification failed. Please try again.', limited: 'Too many attempts. Please wait a moment.',
      retryReady: 'You can try again now.',
      unavailable: 'Verification is unavailable. Check your connection and allow Cloudflare Turnstile to load.',
      failed: 'Could not open the portfolio. Check your connection and try again.', unsupported: 'Use a current browser with JavaScript and a secure connection.',
      authenticating: 'Checking your verification…', downloading: 'Downloading the encrypted portfolio…', decrypting: 'Decrypting the portfolio…',
      unpacking: 'Preparing the content…', opening: 'Opening the page…', steps: ['Loading portfolio','Verify','Download','Decrypt','Unpack','Open'],
    },
    'zh-CN': {
      languages: '语言', skip: '跳至人机验证',
      reload: '验证没有反应？重新加载',
      locale: 'zh-cn', title: '个人作品集', intro: '摄影、网页设计与 STEM 创作', heading: '人机验证',
      footer: '由 Cloudflare Turnstile 提供验证', retry: '重新验证', preparing: '正在准备验证…',
      ready: '验证成功后，页面会自动打开。', ended: '上次验证已失效，请重新验证。', expired: '验证已过期，请重试。',
      rejected: '未能通过验证，请重试。', limited: '验证次数过多，请稍后再试。',
      retryReady: '现在可以重新验证了。',
      unavailable: '无法加载验证服务。请检查网络连接，并允许加载 Cloudflare Turnstile。',
      failed: '无法打开作品集，请检查网络连接后重试。', unsupported: '请使用支持 JavaScript 和安全连接的新版浏览器。',
      authenticating: '正在核实验证结果…', downloading: '正在下载加密作品集…', decrypting: '正在解密作品集…',
      unpacking: '正在准备内容…', opening: '正在打开页面…', steps: ['加载作品集','验证','下载','解密','解压','打开'],
    },
    ja: {
      languages: '言語', skip: '認証に移動',
      reload: '進まない場合は認証を再読み込み',
      locale: 'ja', title: 'ポートフォリオ', intro: '写真・ウェブデザイン・STEM 作品', heading: '人間であることを確認',
      footer: 'Cloudflare Turnstile による検証', retry: 'もう一度試す', preparing: '確認を準備しています…',
      ready: '確認が完了するとページが自動で開きます。', ended: 'ページに戻るには、もう一度確認してください。', expired: '確認の有効期限が切れました。もう一度お試しください。',
      rejected: '確認に失敗しました。もう一度お試しください。', limited: '試行回数が多すぎます。しばらくお待ちください。',
      retryReady: 'もう一度お試しいただけます。',
      unavailable: '確認サービスを読み込めません。接続を確認し、Cloudflare Turnstile の読み込みを許可してください。',
      failed: 'ページを開けません。接続を確認して、もう一度お試しください。', unsupported: 'JavaScript と安全な接続に対応した最新のブラウザをご利用ください。',
      authenticating: '確認結果を照合しています…', downloading: '暗号化されたデータを受信しています…', decrypting: 'データを復号しています…',
      unpacking: 'コンテンツを準備しています…', opening: 'ページを開いています…', steps: ['読み込み中','確認','受信','復号','展開','表示'],
    },
    ko: {
      languages: '언어', skip: '인증으로 건너뛰기',
      reload: '멈췄나요? 인증 다시 불러오기',
      locale: 'ko', title: '포트폴리오', intro: '사진, 웹 디자인 및 STEM 프로젝트', heading: '사람인지 확인합니다',
      footer: 'Cloudflare Turnstile 제공', retry: '다시 시도', preparing: '인증 준비 중…',
      ready: '인증이 완료되면 페이지가 자동으로 열립니다.', ended: '이 페이지로 돌아가려면 다시 인증해 주세요.', expired: '인증이 만료되었습니다. 다시 시도해 주세요.',
      rejected: '인증에 실패했습니다. 다시 시도해 주세요.', limited: '시도 횟수가 너무 많습니다. 잠시 기다려 주세요.',
      retryReady: '이제 다시 시도할 수 있습니다.',
      unavailable: '인증 서비스를 불러올 수 없습니다. 네트워크 연결을 확인하고 Cloudflare Turnstile을 허용해 주세요.',
      failed: '포트폴리오를 열 수 없습니다. 연결을 확인하고 다시 시도해 주세요.', unsupported: 'JavaScript와 보안 연결을 지원하는 최신 브라우저를 사용해 주세요.',
      authenticating: '인증 결과 확인 중…', downloading: '암호화된 포트폴리오 다운로드 중…', decrypting: '포트폴리오 복호화 중…',
      unpacking: '콘텐츠 준비 중…', opening: '페이지 여는 중…', steps: ['포트폴리오 불러오는 중','인증','다운로드','복호화','압축 풀기','열기'],
    },
    th: {
      languages: 'ภาษา', skip: 'ข้ามไปยังการยืนยัน',
      reload: 'หากค้าง ให้โหลดการยืนยันใหม่',
      locale: 'th', title: 'แฟ้มผลงาน', intro: 'ภาพถ่าย การออกแบบเว็บ และโครงการ STEM', heading: 'ยืนยันว่าคุณเป็นมนุษย์',
      footer: 'ตรวจสอบโดย Cloudflare Turnstile', retry: 'ลองอีกครั้ง', preparing: 'กำลังเตรียมการยืนยัน…',
      ready: 'หน้าเว็บจะเปิดโดยอัตโนมัติเมื่อยืนยันสำเร็จ', ended: 'โปรดยืนยันอีกครั้งเพื่อกลับไปยังหน้านี้', expired: 'การยืนยันหมดอายุ โปรดลองอีกครั้ง',
      rejected: 'การยืนยันไม่สำเร็จ โปรดลองอีกครั้ง', limited: 'ลองหลายครั้งเกินไป โปรดรอสักครู่',
      retryReady: 'คุณลองอีกครั้งได้แล้ว',
      unavailable: 'โหลดบริการยืนยันไม่ได้ โปรดตรวจสอบการเชื่อมต่อและอนุญาตให้โหลด Cloudflare Turnstile',
      failed: 'เปิดแฟ้มผลงานไม่ได้ โปรดตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง', unsupported: 'โปรดใช้เบราว์เซอร์รุ่นใหม่ที่รองรับ JavaScript และการเชื่อมต่อที่ปลอดภัย',
      authenticating: 'กำลังตรวจสอบผลการยืนยัน…', downloading: 'กำลังดาวน์โหลดแฟ้มผลงานที่เข้ารหัส…', decrypting: 'กำลังถอดรหัส…',
      unpacking: 'กำลังเตรียมเนื้อหา…', opening: 'กำลังเปิดหน้าเว็บ…', steps: ['กำลังโหลดแฟ้มผลงาน','ยืนยัน','ดาวน์โหลด','ถอดรหัส','แตกไฟล์','เปิด'],
    },
    ru: {
      languages: 'Язык', skip: 'К проверке',
      reload: 'Зависло? Обновить проверку',
      locale: 'ru', title: 'Портфолио', intro: 'Фотография, веб-дизайн и проекты STEM', heading: 'Проверка',
      footer: 'Проверка от Cloudflare Turnstile', retry: 'Повторить', preparing: 'Подготовка проверки…',
      ready: 'Подтвердите, что вы человек. Страница откроется автоматически.', ended: 'Чтобы вернуться на страницу, пройдите проверку ещё раз.', expired: 'Время проверки истекло. Попробуйте ещё раз.',
      rejected: 'Проверка не пройдена. Попробуйте ещё раз.', limited: 'Слишком много попыток. Немного подождите.',
      retryReady: 'Теперь можно повторить проверку.',
      unavailable: 'Проверка недоступна. Проверьте соединение и разрешите загрузку Cloudflare Turnstile.',
      failed: 'Не удалось открыть портфолио. Проверьте соединение и повторите попытку.', unsupported: 'Используйте современный браузер с JavaScript и защищённым соединением.',
      authenticating: 'Проверяем результат…', downloading: 'Загружаем зашифрованное портфолио…', decrypting: 'Расшифровываем данные…',
      unpacking: 'Готовим материалы…', opening: 'Открываем страницу…', steps: ['Загрузка портфолио','Проверка','Загрузка','Расшифровка','Распаковка','Открытие'],
    },
  };
  let sessionEnded = false;
  try {
    const marker = JSON.parse(sessionStorage.getItem('portfolio-protected-ended') || 'null');
    sessionStorage.removeItem('portfolio-protected-ended');
    const age = Date.now() - marker?.time;
    sessionEnded = marker?.reason === 'ended' && marker.path === location.pathname &&
      Number.isFinite(marker.time) && age >= 0 && age <= 300000;
  } catch { try { sessionStorage.removeItem('portfolio-protected-ended'); } catch {} }
  // A plain About link previously shared as the site address should start a
  // fresh visit at Home. Keep deliberate section links, in-site navigation
  // and automatic session recovery on the requested page.
  const resumeChapter = sessionEnded;
  let language = new URL(location.href).searchParams.get("lang");
  if (!Object.hasOwn(dictionary,language)) { try { language=localStorage.getItem('bernie-portfolio-language'); } catch {} }
  if (!Object.hasOwn(dictionary,language)) language = "zh-HK";
  let state = "preparing", kind = "", busy = false, registration, previousFocus;
  let download={loaded:0,total:0};
  let lastTrack = '';
  let widget, config, widgetSize, apiPromise, helpTimer;
  let attempt = 0, widgetRevision = 0;
  let retryAt = 0, retryTimer;
  function renderLoading() {
    if(!loading)return;
    const text=dictionary[language];
    const downloading = state === 'downloading';
    const copy = resourceCopy[language];
    const index = loaderStages[state];
    const labels = siteBytes ? [...text.steps.slice(0,5),copy[0]] : text.steps;
    const phase = state === 'gathering' ? copy[1] : state === 'interrupted' ? copy[2]
      : state === 'reconnecting' ? reconnecting[language] : text[state] || text.opening;
    const full = siteBytes > 0 && index >= 1;
    const loaded = download.loaded + (resources?.loaded || 0);
    const total = (download.total || (downloading ? 0 : download.loaded)) + (resources?.total ?? siteBytes);
    const known = full ? (!downloading || download.total > 0) : downloading && download.total > 0;
    if (transfer) {
      transfer.hidden = !full;
      if (full) {
        const amount = n => (n / 1000000).toFixed(1);
        const caption = amount(loaded) + (known ? ' / ' + amount(total) : '') + ' MB';
        if (caption !== transfer.textContent) transfer.textContent = caption;
      }
    }
    if (fileCount) {
      const sending = state === 'unpacking' && blockProgress;
      fileCount.hidden = !full || (!sending && !resources?.items);
      if (!fileCount.hidden) {
        const tally = sending ? blockLabels[language] + ' ' + blockProgress
          : fileLabels[language] + ' ' + resources.count + ' / ' + resources.items;
        if (fileCount.textContent !== tally) fileCount.textContent = tally;
      }
    }
    if (resume) {
      resume.hidden = state !== 'interrupted';
      if (!resume.hidden) resume.textContent = copy[3];
    }
    if (loading.dataset.phase !== state) loading.dataset.phase = state;
    const group=language+':'+state;
    // Download chunks can arrive rapidly. Repaint the phase rail only on a
    // transition or language change, leaving the live status quiet between them.
    if(group!==lastTrack) {
      lastTrack=group;
      loadingBar.setAttribute('aria-label',phase);
      if(loaderTitle) loaderTitle.textContent=labels[0];
      if(stepList) stepList.hidden=index===undefined;
      stages.forEach((step,i)=>{
        step.textContent=labels[i+1];
        step.dataset.state=i===index?'current':i<index?'done':'pending';
        if(i===index)step.setAttribute('aria-current','step');else step.removeAttribute('aria-current');
      });
    }
    if(loadingStatus.textContent!==phase)loadingStatus.textContent=phase;
    if (loadingBar.dataset.determinate !== String(known)) {
      loadingBar.dataset.determinate = String(known);
      if (!known) loadingBar.removeAttribute('aria-valuenow');
    }
    if(known){
      const percent = full ? (state === 'opening' ? 100 : Math.min(99, Math.floor(100 * loaded / Math.max(1,total))))
        : Math.min(100,Math.floor(download.loaded/download.total*100));
      if (loadingAmount.textContent === percent + '%') return;
      loadingBar.setAttribute('aria-valuenow',String(percent));
      loadingBar.style.setProperty('--loaded',percent+'%');
      loadingAmount.textContent=percent+'%';
    }else{
      const amount=downloading ? (download.loaded>=1000000
        ? (download.loaded/1000000).toFixed(1)+' MB' : download.loaded>=1000
          ? Math.floor(download.loaded/1000)+' kB' : download.loaded+' B') : '';
      if (loadingAmount.textContent !== amount) loadingAmount.textContent = amount;
    }
  }
  function render() {
    const text = dictionary[language];
    document.documentElement.lang = language;
    document.title = text.heading + " · Bernie Leung";
    document.getElementById('gate-startup')?.remove();
    panel.dataset.state = state;
    languageGroup?.setAttribute('aria-label', text.languages);
    document.querySelectorAll("[data-gate-copy]").forEach(node => {
      const copy = text[node.dataset.gateCopy] || "";
      if (node.textContent !== copy) node.textContent = copy;
    });
    // Display a fixed stage identifier only. Never expose a URL, error
    // message, token, key or archive name to the UI or persistent storage.
    const notice = state === 'failed' && openStep
      ? (openStep === 'P02' ? text.failed : preparationError[language]) + ' (' + openStep + ')'
      : text[state] || '';
    if (status.textContent !== notice) status.textContent = notice;
    status.dataset.kind = kind;
    if (retryAt) updateWait();
    renderLoading();
    languageButtons.forEach(button => button.setAttribute("aria-pressed",String(button.dataset.gateLanguage === language)));
  }
  function setStatus(value, error=false) {state=value;kind=error?"error":"";render();}
  function setBusy(value) {
    if(value&&!busy)previousFocus=document.activeElement;
    busy=value;panel.setAttribute("aria-busy",String(value));
    if(loading){
      loading.hidden=!value;
      document.querySelectorAll('body > header, body > main, body > footer').forEach(node=>{node.inert=value;});
      if(value){renderLoading();loading.focus({preventScroll:true});}
      else if(previousFocus){previousFocus.focus({preventScroll:true});previousFocus=null;}
    }
  }
  function focusVerification() {
    // Keep the requested URL (including a deep link's fragment) untouched.
    const next = retry.hidden ? challenge.querySelector('iframe, button') : retry;
    (next || (reload && !reload.disabled ? reload : panel)).focus();
    panel.scrollIntoView({ block: 'nearest' });
  }
  document.getElementById('gate-skip')?.addEventListener('click', focusVerification);
  languageGroup?.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const index = languageButtons.indexOf(event.target);
    if (index < 0) return;
    const last = languageButtons.length - 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? last :
      event.key === 'ArrowRight' ? (index === last ? 0 : index + 1) :
      event.key === 'ArrowLeft' ? (index === 0 ? last : index - 1) : -1;
    if (next < 0) return;
    event.preventDefault();
    // Moving focus alone must never discard a challenge already in progress.
    languageButtons[next].focus();
  });
  languageButtons.forEach(button => button.addEventListener("click", () => {
    if (busy || language === button.dataset.gateLanguage) return;
    language = button.dataset.gateLanguage;
    try { localStorage.setItem('bernie-portfolio-language', language); } catch {}
    const url = new URL(location.href);
    url.searchParams.set("lang", language);
    // An embedded browser can decline history changes. Its address may stay
    // unchanged, but the page and challenge must still use the same language.
    try { history.replaceState(history.state, "", url); } catch {}
    render();
    if (widget !== undefined) showChallenge();
  }));
  // On a return visit a freshly installed worker can take over while the
  // visitor is verifying. Only trust the active worker of this registration.
  function activeWorker() {
    const worker = navigator.serviceWorker.controller;
    return worker?.scriptURL === workerUrl.href && registration?.scope === base.href &&
      registration.active === worker ? worker : null;
  }
  // A stalled service-worker transfer gets one alternative network path.
  // Only stream public, versioned bytes back to that worker for verification.
  async function readForWorker(address, port, pending) {
    const controller = new AbortController();
    const stop = () => controller.abort();
    pending.add(controller);
    port.onmessage = stop;
    port.onmessageerror = stop;
    try {
      const url = new URL(address);
      if (url.origin !== base.origin || url.username || url.password || url.hash ||
          !url.pathname.startsWith(base.pathname) ||
          !/^(?:protected-session\.js|assets\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:css|js|jpg|webp|svg|mp4|bin))$/.test(url.pathname.slice(base.pathname.length)) ||
          !/^\?rev=[0-9a-f]{16}&retry=1$/.test(url.search)) throw new Error('Unexpected resource');
      const response = await fetch(url, {
        mode:'same-origin',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
        cache:'reload',signal:controller.signal
      });
      if (response.status !== 200) throw new Error('Missing resource');
      let size = 0;
      const forward = chunk => {
        size += chunk.byteLength;
        if (controller.signal.aborted || size > 16 * 1024 * 1024) throw new Error('Invalid resource');
        if (chunk.byteLength) port.postMessage(chunk);
      };
      if (response.body?.getReader) {
        const reader = response.body.getReader();
        try {
          for (;;) {
            const {done,value} = await reader.read();
            if (done) break;
            forward(value);
          }
        } finally { reader.releaseLock(); }
      } else forward(new Uint8Array(await response.arrayBuffer()));
      port.postMessage('END');
    } catch {
      if (!controller.signal.aborted) port.postMessage('ERROR');
    } finally {
      pending.delete(controller);
      stop();
      port.close();
    }
  }
  function request(message, transfer=[], negotiate=false, bundle=null) {
    return new Promise((resolve,reject) => {
      const worker = activeWorker();
      if (!worker) return reject(new Error('Unexpected worker'));
      let channel = new MessageChannel(), replacement;
      let timeout, finished = false, resend, ticket, offset = -1, textMode = false, received = false;
      const blockSize = 48 * 1024;
      const pending = new Set();
      const arm = ms => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
          const error = new Error('Worker unavailable');
          // Only an empty invitation is safe to start again. A resumed
          // block must stay on its original ticket and worker.
          error.unclaimed = negotiate || (!!bundle && !ticket);
          finish(error);
        },ms);
      };
      const leave = () => finish(new Error('Entrance closed'));
      const online = () => resumeLoading?.();
      if (message.preload === 1) {
        window.addEventListener('pagehide',leave,{once:true});
        window.addEventListener('online',online);
      }
      // The worker acknowledges the handoff before making any requests.
      // Don't wait for a full network timeout if the channel never opens.
      arm(negotiate || bundle ? 4000 : message.preload === 1 ? 10000 : 15000);
      function finish(error, result) {
        if (finished) return;
        finished = true;
        clearTimeout(timeout);
        clearTimeout(resend);
        navigator.serviceWorker.removeEventListener('controllerchange', changed);
        if (message.preload === 1) {
          window.removeEventListener('pagehide',leave);
          window.removeEventListener('online',online);
          for (const controller of pending) controller.abort();
          resumeLoading = null;
          if (error) {
            try { channel.port1.postMessage('CANCEL'); } catch {}
            try { replacement?.port1.postMessage('CANCEL'); } catch {}
          }
        }
        replacement?.port1.close();
        channel.port1.onmessage = null;
        channel.port1.close();
        if (error) reject(error);
        else resolve(result);
      }
      function changed() {
        if (worker !== activeWorker()) finish(new Error('Controller changed'));
      }
      function sendBlock(at, retry = false) {
        if (finished || received || offset !== at) return;
        if (worker !== activeWorker()) return changed();
        clearTimeout(resend);
        // Copy just the requested slice. Transferring or cloning the whole
        // backing buffer would lose the ability to retry a missing block.
        const block = bundle.slice(at,at+blockSize);
        try {
          if (retry || textMode) {
            textMode = true;
            let binary = '';
            for (let i=0; i<block.length; i+=4096) binary += String.fromCharCode(...block.subarray(i,i+4096));
            // A missing receipt can mean that the reply port itself died.
            // Listen on both until the same worker answers on the new port.
            if (retry) {
              replacement?.port1.close();
              const next = replacement = new MessageChannel();
              next.port1.onmessageerror = channel.port1.onmessageerror;
              next.port1.onmessage = event => {
                if (finished || replacement !== next) return;
                const receive = channel.port1.onmessage;
                channel.port1.onmessage = null;
                channel.port1.close();
                channel = next;
                replacement = null;
                channel.port1.onmessage = receive;
                receive(event);
              };
            }
            worker.postMessage({type:'ARCHIVE_BLOCK',ticket,offset:at,block:btoa(binary)},retry ? [replacement.port2] : []);
          } else {
            channel.port1.postMessage({type:'ARCHIVE_BLOCK',ticket,offset:at,block:block.buffer});
          }
        } catch (error) {
          if (!textMode) return sendBlock(at,true);
          return finish(error);
        } finally { block.fill(0); }
        if (!retry) resend = setTimeout(() => sendBlock(at,true),1800);
      }
      navigator.serviceWorker.addEventListener('controllerchange', changed);
      channel.port1.onmessageerror = () => finish(new Error('Unreadable worker reply'));
      channel.port1.onmessage = event => {
        if (finished) return;
        if (worker !== activeWorker()) return changed();
        const data = event.data;
        if (bundle && data?.type === 'ARCHIVE_NEXT') {
          if (received || (ticket && data.offset <= offset)) return;
          if (typeof data.ticket !== 'string' || !/^[a-f0-9-]{36}$/.test(data.ticket) ||
              (ticket && ticket !== data.ticket) || data.offset !== (ticket ? offset + blockSize : 0) ||
              data.offset >= bundle.length) return finish(new Error('Invalid block acknowledgement'));
          if (ticket) bundle.fill(0,offset,data.offset);
          ticket = data.ticket;
          offset = data.offset;
          openStep = 'P05';
          blockProgress = (offset/blockSize + 1) + ' / ' + Math.ceil(bundle.length/blockSize);
          if (state !== 'unpacking') setStatus('unpacking');
          else renderLoading();
          arm(9000);
          sendBlock(offset);
          return;
        }
        if (bundle && !received && (data?.type === 'ARCHIVE_RECEIVED' || data?.type === 'SITE_PROGRESS')) {
          if (!ticket || offset+blockSize < bundle.length) return finish(new Error('Missing archive blocks'));
          received = true;
          clearTimeout(resend);
          bundle.fill(0);
          blockProgress = '';
          openStep = 'P06';
          renderLoading();
          arm(22000);
          if (data.type === 'ARCHIVE_RECEIVED') return;
        }
        if (negotiate) {
          if (data?.type !== 'SITE_READY') return finish(new Error('Worker rejected handoff'));
          negotiate = false;
          arm(10000);
          try { channel.port1.postMessage(message,transfer); }
          catch (error) { finish(error); }
          return;
        }
        if (message.windowRetry === 1 && data?.type === 'SITE_READ' && event.ports?.[0]) {
          readForWorker(data.url,event.ports[0],pending);
          return;
        }
        if (message.windowRetry === 1 && data?.type === 'SITE_RETRYING') {
          setStatus('reconnecting');
          arm(22000);
          return;
        }
        if (message.preload === 1 && data?.type === 'SITE_PROGRESS') {
          if (Number.isSafeInteger(data.loaded) && Number.isSafeInteger(data.total) &&
              data.loaded >= 0 && data.loaded <= data.total && data.total <= siteBytes) {
            const measured = Number.isSafeInteger(data.items) && Number.isSafeInteger(data.count) &&
              data.count >= 0 && data.count <= data.items;
            const count = measured ? data.count : 0;
            const advanced = data.loaded > (resources?.loaded || 0) || count > (resources?.count || 0);
            resources = {loaded:data.loaded,total:data.total,count,items:measured ? data.items : 0};
            openStep = 'P07';
            if (state === 'unpacking' || (state === 'reconnecting' && advanced)) setStatus('gathering');
            else renderLoading();
            arm(22000);
          }
          return;
        }
        if (message.preload === 1 && data?.type === 'SITE_PAUSED' && resume) {
          arm(190000);
          resumeLoading = () => {
            resumeLoading = null;
            arm(22000);
            setStatus('gathering');
            loading.focus({preventScroll:true});
            channel.port1.postMessage('RETRY');
          };
          setStatus('interrupted');
          resume.focus({preventScroll:true});
          resume.scrollIntoView({block:'nearest'});
          return;
        }
        if (data?.ok && (!bundle || (received && data.prepared === true && typeof data.hasPage === 'boolean'))) finish(null,data);
        else finish(new Error('Worker rejected request'));
      };
      try {
        if (negotiate) worker.postMessage({type:'PREPARE_PORT'},[channel.port2]);
        else worker.postMessage(message, [channel.port2, ...transfer]);
      } catch (error) {
        channel.port2.close();
        finish(error);
      }
    });
  }
  const archiveLimit = 40000000;
  function validateBase64(value) {
    // Both standard base64 decoders reject non-alphabet characters and
    // incorrect padding, but silently skip ASCII whitespace. Reject it here
    // instead of parsing each character twice on the main thread.
    if (typeof value !== "string" || value.length > archiveLimit || /[ \t\n\f\r]/.test(value)) {
      throw new Error("Invalid encrypted data");
    }
  }
  function bytes(value) {
    validateBase64(value);
    // Direct decoding avoids an intermediate binary string for large files.
    if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(value);
    const decoded=atob(value),result=new Uint8Array(decoded.length);
    for(let i=0;i<decoded.length;i++)result[i]=decoded.charCodeAt(i);
    return result;
  }
  function requestedPage() {
    let path;
    try {path=decodeURIComponent(location.pathname.slice(base.pathname.length));}catch{path="";}
    if(!path||path.endsWith("/"))path+="index.html";
    return path;
  }
  function targetFor(path,hasPage) {
    if (path === 'about.html' && !resumeChapter && !location.hash &&
        [...new URLSearchParams(location.search).keys()].every(name => name === 'lang')) {
      const home = new URL(base);
      home.search = location.search;
      return home.href;
    }
    const target=hasPage?new URL(location.href):new URL("index.html"+location.search+location.hash,base);
    return target.href;
  }
  function navigate(target) {
    // Replacing a URL containing the same fragment can be a same-document
    // navigation. Reload so the worker actually serves the decrypted HTML.
    if (target === location.href) {
      // On short screens the challenge may be several screens down. Keep
      // that offset out of the destination's history without changing how
      // the browser restores later visits, or losing a requested fragment.
      window.scrollTo?.({left:0, top:0, behavior:"instant"});
      location.reload();
    } else location.replace(target);
  }

  // Fetch only after a successful exchange. Never persist a token or key.
  async function prepareArchive() {
    download={loaded:0,total:0};
    // A network burst can contain many chunks between paints.
    // Account for every byte, but only draw the latest value once per frame.
    let queued = false, finished = false;
    function progress() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!finished && state === 'downloading') renderLoading();
      });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(new URL('protected-site.json', base), {
        cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: controller.signal,
      });
      if (!response.ok) throw new Error('Load failed');
      const length = Number(response.headers.get('Content-Length'));
      download.total = Number.isSafeInteger(length) && length > 0 && !response.headers.get('Content-Encoding') ? length : 0;
      if (download.total > archiveLimit) throw new Error('Archive too large');
      let content;
      if (response.body?.getReader) {
        const reader = response.body.getReader(), decoder = new TextDecoder(), parts = [];
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            download.loaded += value.byteLength;
            if (download.loaded > archiveLimit) { controller.abort(); throw new Error('Archive too large'); }
            parts.push(decoder.decode(value, { stream: true }));
            progress();
          }
          parts.push(decoder.decode());
          content = parts.join('');
        } finally { reader.releaseLock(); }
      } else {
        content = await response.text();
        download.loaded = new TextEncoder().encode(content).length;
        if (download.loaded > archiveLimit) throw new Error('Archive too large');
      }
      if (download.total && download.loaded !== download.total) throw new Error('Incomplete archive');
      renderLoading();
      return JSON.parse(content);
    } finally { finished = true; clearTimeout(timer); }
  }
  // Rendering can be suspended while a page is still able to do work.
  // Give the status a chance to paint, without making progress depend on it.
  const paint = () => new Promise(resolve => {
    const timer = setTimeout(resolve,100);
    requestAnimationFrame(() => { clearTimeout(timer); setTimeout(resolve,0); });
  });
  // Let the browser service input and progress paints on slower devices.
  const workBudget = 8;
  const yieldToBrowser = () => window.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));
  const now = () => window.performance?.now() ?? Date.now();
  // Each full slice contains a whole number of base64 quartets. Only the
  // final slice can be padded. Keep the original input and decoded size caps.
  async function payload(value) {
    const span = 128 * 1024;
    if (typeof value !== 'string' || value.length <= span) return bytes(value);
    if (value.length > archiveLimit) throw new Error("Invalid encrypted data");
    const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0;
    const data = new Uint8Array(Math.floor((value.length - padding) * 3 / 4));
    let started = now(), offset = 0;
    for (let n = 0; n < value.length; n += span) {
      if (now() - started >= workBudget) {
        await yieldToBrowser();
        started = now();
      }
      const part = value.slice(n, n + span);
      if (n + span < value.length && part.endsWith('=')) throw new Error("Invalid encrypted data");
      if (typeof data.setFromBase64 === 'function') {
        validateBase64(part);
        const { read, written } = data.subarray(offset).setFromBase64(part);
        if (read !== part.length) throw new Error("Invalid encrypted data");
        offset += written;
      } else {
        const chunk = bytes(part);
        data.set(chunk, offset);
        offset += chunk.length;
        chunk.fill(0);
      }
    }
    if (offset !== data.length) throw new Error("Invalid encrypted data");
    return data;
  }
  async function accessRequest(body){
    const origin=new URL(authOrigin);
    if(origin.protocol!=='https:'||origin.origin!==authOrigin||!origin.hostname.endsWith('.workers.dev'))throw new Error('Invalid authentication origin');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch(new URL(route,origin),{method:body?'POST':'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
      let reply;
      try{reply=await response.json();}catch{throw new Error('Authentication service unavailable');}
      if(response.status>=500||!reply||typeof reply!=='object')throw new Error('Authentication service unavailable');
      if(!response.ok||reply.ok!==true){
        const error=new Error('Access denied');
        error.accessCode = reply.code;
        if (response.status === 429 && reply.code === "rate_limited") {
          // The verification service reports the remaining part of its
          // one-minute window. A missing or invalid delay adds no wait.
          const header = response.headers.get("Retry-After");
          const seconds = reply.retryAfterSeconds ?? (/^[1-9]\d?$/.test(header) ? Number(header) : 0);
          if (Number.isInteger(seconds) && seconds > 0 && seconds <= 60) error.retryAfterSeconds = seconds;
        }
        throw error;
      }
      return reply;
    }catch(error){
      if(!error.accessCode)throw new Error('Authentication service unavailable');
      throw error;
    }finally{clearTimeout(timer);}
  }
  function rememberWorker(session,worker) {
    siteBytes = Number.isSafeInteger(session.siteBytes) && session.siteBytes > 0 ? session.siteBytes : 0;
    preloadPort = session.preloadPort === 1;
    archiveBlocks = siteBytes > 0 && session.archiveBlocks === 1;
    estimateOwner = worker;
  }

  async function preparePortfolio(compressed,page,expected) {
    openStep = 'P04';
    if (archiveBlocks) {
      const bundle = new Uint8Array(compressed);
      const message = {type:'OPEN_BUNDLE',size:bundle.byteLength,page,preload:1,windowRetry:1};
      try {
        if (expected !== activeWorker()) throw new Error('Controller changed');
        let result;
        try {
          result = await request(message,[],false,bundle);
        } catch (error) {
          // Retry an empty invitation only. Chunks are acknowledged and
          // recovered individually within the original session.
          if (!error.unclaimed || expected !== activeWorker()) throw error;
          setStatus('reconnecting');
          result = await request(message,[],false,bundle);
        }
        return result.hasPage;
      } finally {
        bundle.fill(0);
        blockProgress = '';
      }
    }
    // Compatibility with a previous publication or a browser without
    // worker-side gzip. Never fall back after opening a block transfer.
    openStep = 'P06';
    const {files, paths, libraryKey} = await unpack(compressed);
    setStatus(siteBytes ? 'gathering' : 'opening');
    if (expected !== activeWorker()) throw new Error('Controller changed');
    openStep = 'P09';
    const message = {type:'UNLOCK',files,libraryKey};
    if (siteBytes) {
      message.preload = 1;
      message.windowRetry = 1;
    }
    const transfer = files.map(file => file.data);
    try {
      await request(message,transfer,siteBytes > 0 && preloadPort);
    } catch (error) {
      if (!error.unclaimed || expected !== activeWorker()) throw error;
      setStatus('reconnecting');
      await request(message,transfer);
    }
    return paths.has(page);
  }

  async function openPortfolio(token, archiveId) {
    resources = null;
    blockProgress = '';
    openStep = 'P01';
    setStatus('authenticating');
    setBusy(true);
    try {
      const expected = activeWorker();
      if (!expected) throw new Error('Unexpected worker');
      // A worker can update while the verification widget is visible.
      if (estimateOwner && expected !== estimateOwner) {
        const current = await request({type:'STATE'});
        rememberWorker(current,expected);
      }
      const access = await accessRequest({ token, archiveId });
      if (access.archiveId !== archiveId) throw new Error('Archive mismatch');
      const raw = bytes(access.key);
      access.key = '';
      let key;
      try {
        if (raw.length !== 32) throw new Error('Invalid key');
        key = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
      } finally { raw.fill(0); }

      setStatus('downloading');
      await paint();
      if (expected !== activeWorker()) throw new Error('Controller changed');
      openStep = 'P02';
      const envelope = await prepareArchive();
      if (envelope.version !== 2 || envelope.cipher !== 'AES-256-GCM' ||
          envelope.archiveId !== archiveId || envelope.compression !== 'gzip') throw new Error('Invalid envelope');
      openStep = 'P03';
      setStatus('decrypting');
      await paint();
      const iv = bytes(envelope.iv), ciphertext = await payload(envelope.ciphertext);
      envelope.ciphertext = '';
      if (iv.length !== 12 || ciphertext.length < 17) throw new Error('Invalid envelope');
      const compressed = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, tagLength: 128 }, key, ciphertext);
      setStatus('unpacking');
      await paint();
      const page = requestedPage();
      const hasPage = await preparePortfolio(compressed,page,expected);
      openStep = 'P08';
      if (siteBytes) {
        setStatus('opening');
        await paint();
        if (expected !== activeWorker()) throw new Error('Controller changed');
      }
      navigate(targetFor(page,hasPage));
    } catch (error) {
      download = { loaded: 0, total: 0 };
      setBusy(false);
      const message = error.accessCode === 'verification_failed' ? 'rejected'
        : error.accessCode === 'rate_limited' ? 'limited'
        : state === 'authenticating' ? 'unavailable' : 'failed';
      fail(message, error.retryAfterSeconds);
    }
  }

  async function unpack(compressed) {
    let archive, started = now();
    try {
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
      const unpacked = new Uint8Array(await new Response(stream).arrayBuffer());
      try {
        if (now() - started >= workBudget) await yieldToBrowser();
        started = now();
        archive = JSON.parse(new TextDecoder().decode(unpacked));
      } finally { unpacked.fill(0); }
    } finally { new Uint8Array(compressed).fill(0); }
    if (archive.version !== 1 || !Array.isArray(archive.files) || archive.files.length > 4096) throw new Error('Invalid archive');
    const paths = new Set(), files = [];
    let libraryKey;
    let size = 0;
    for (const file of archive.files) {
      if (now() - started >= workBudget) {
        await yieldToBrowser();
        started = now();
      }
      if (typeof file.path !== 'string' || !/^(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+$/.test(file.path) ||
          file.path.split('/').some(part => part === '.' || part === '..') || paths.has(file.path) ||
          typeof file.type !== 'string' || /[\r\n]/.test(file.type)) throw new Error('Invalid file');
      paths.add(file.path);
      const data = await payload(file.data);
      file.data = '';
      size += data.byteLength;
      if (size > 64000000) throw new Error('Archive too large');
      // This optional archive entry is key material, never a downloadable file.
      // Only a non-exportable decrypt handle crosses into the service worker.
      if (file.path === 'assets/library-access.bin') {
        try {
          if (data.length !== 32 || file.type !== 'application/octet-stream') throw new Error('Invalid gallery entry');
          libraryKey = await crypto.subtle.importKey('raw', data, {name:'AES-GCM'}, false, ['decrypt']);
        } finally { data.fill(0); }
      } else files.push({path:file.path, type:file.type, data:data.buffer});
    }
    if (!paths.has('index.html')) throw new Error('Missing homepage');
    paths.delete('assets/library-access.bin');
    return {files, paths, libraryKey};
  }
  function cancelHelp() {
    clearTimeout(helpTimer);
    if (reload) reload.disabled = true;
  }

  function clearWidget() {
    ++widgetRevision;
    cancelHelp();
    if (widget !== undefined) {
      try { window.turnstile.remove(widget); } catch {}
      widget = undefined;
    }
    challenge.replaceChildren();
    challenge.hidden = true;
  }

  function clearWait() {
    clearTimeout(retryTimer);
    retryAt = 0;
    retry.removeAttribute('aria-disabled');
    retry.removeAttribute('aria-label');
  }

  // Keep the button focusable with a stable accessible name. The live
  // status announces the start and end, never every tick.
  function updateWait() {
    if (!retryAt) return;
    clearTimeout(retryTimer);
    const left = retryAt - Date.now();
    if (left <= 0 || left > 60000) {
      // The shorter ready message and label must not pull the button
      // away from a finger or pointer as it becomes available.
      panel.style.setProperty('--wait-notice', status.offsetHeight + 'px');
      panel.style.setProperty('--wait-button', retry.offsetHeight + 'px');
      clearWait();
      setStatus('retryReady');
      return;
    }
    const seconds = Math.ceil(left / 1000);
    const label = dictionary[language].retry;
    retry.setAttribute('aria-disabled', 'true');
    retry.setAttribute('aria-label', label);
    retry.textContent = label + ' · ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    retryTimer = setTimeout(updateWait, left - (seconds - 1) * 1000);
  }

  function fail(message, retryAfterSeconds) {
    clearWidget();
    if (message === 'limited' && retryAfterSeconds) retryAt = Date.now() + retryAfterSeconds * 1000;
    retry.hidden = message === 'unsupported';
    setStatus(message, true);
    if (!retry.hidden) {
      retry.focus({ preventScroll: true });
      panel.scrollIntoView?.({ block: 'nearest' });
    }
  }

  function loadTurnstile() {
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timer = setTimeout(unavailable, 15000);
      function unavailable() {
        clearTimeout(timer);
        script.remove();
        reject(new Error('Verification unavailable'));
      }
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onerror = unavailable;
      script.onload = () => {
        // Explicit rendering starts from the async script's load event.
        if (typeof window.turnstile?.render !== 'function') return unavailable();
        clearTimeout(timer);
        resolve();
      };
      document.head.append(script);
    }).catch(error => { apiPromise = null; throw error; });
    return apiPromise;
  }

  const sizeForWidth = () => (challenge.getBoundingClientRect?.().width ?? challenge.clientWidth) < 300
    ? 'compact' : 'flexible';

  function showChallenge() {
    clearWidget();
    const revision = widgetRevision;
    const current = () => revision === widgetRevision && !busy;
    const report = message => {
      if (current()) fail(message);
      return true;
    };
    challenge.hidden = false;
    widgetSize = sizeForWidth();
    setStatus(sessionEnded ? 'ended' : 'ready');
    try {
      const id = window.turnstile.render(challenge, {
        sitekey: config.sitekey, action: config.action, cData: config.archiveId,
        size: widgetSize, theme: 'auto', language: dictionary[language].locale,
        'response-field': false, retry: 'never', 'refresh-expired': 'manual', 'refresh-timeout': 'manual',
        callback(token) {
          if (!current()) return;
          if (typeof token !== 'string' || !token || token.length > 2048) return report('rejected');
          // Invalidate this widget before the async exchange. Late callbacks
          // after resizing or changing the language must not reuse a token.
          ++widgetRevision;
          cancelHelp();
          sessionEnded = false;
          openPortfolio(token, config.archiveId);
        },
        'error-callback': code => {
          // Turnstile distinguishes failed challenges from loading problems.
          if (/^(300|600)\d{3}$/.test(code)) return report('rejected');
          if (/^1106(00|20)$/.test(code)) return report('expired');
          return report('unavailable');
        },
        'expired-callback': () => report('expired'),
        'timeout-callback': () => report('expired'),
        'unsupported-callback': () => report('unsupported'),
      });
      if (id === undefined) return report('unavailable');
      if (!current()) return window.turnstile.remove(id);
      widget = id;
      // The provider can return an ID while its frame is still loading.
      // Offer help without expiring the check, moving focus or sending a request.
      if (reload) helpTimer = setTimeout(() => {
        if (current()) reload.disabled = false;
      }, 20000);
    } catch { report('unavailable'); }
  }

  if (window.ResizeObserver) {
    let queued = false;
    new ResizeObserver(() => {
      if (queued || busy || widget === undefined || widgetSize === sizeForWidth()) return;
      // Replacing the widget changes its height. Wait until resize delivery
      // has finished, then check the final width and the current challenge.
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (busy || widget === undefined || widgetSize === sizeForWidth()) return;
        const focused = challenge.contains(document.activeElement) || document.activeElement === reload;
        showChallenge();
        if (focused && !busy && widget !== undefined) focusVerification();
      });
    }).observe(challenge);
  }
  async function activateWorker() {
    // A stalled registration must leave the visitor a way to try again.
    let timeout;
    try {
      registration = await Promise.race([
        navigator.serviceWorker.register(workerUrl, { scope: base.pathname, updateViaCache: "none" }),
        new Promise((_, reject) => {
          timeout = setTimeout(() => reject(new Error("Registration timed out")), 15000);
        }),
      ]);
    } finally { clearTimeout(timeout); }
    await waitForControl();
  }

  async function waitForControl(previous = null, timeout = 10000) {
    const ready = () => {
      const controller = activeWorker();
      return controller && controller !== previous;
    };
    if (!ready()) await new Promise((resolve, reject) => {
      // Firefox may report controllerchange while that controller is still
      // installing. A state transition can make it active with no second
      // controllerchange. Recheck the same identity/scope on either event.
      const workers = navigator.serviceWorker;
      const installing = new Set();
      const timer = setTimeout(() => finish(new Error("Control unavailable")), timeout);
      function finish(error) {
        clearTimeout(timer);
        workers.removeEventListener("controllerchange", check);
        registration.removeEventListener("updatefound", check);
        for (const worker of installing) worker.removeEventListener("statechange", check);
        if (error) reject(error);
        else resolve();
      }
      function check() {
        if (ready()) return finish();
        for (const worker of [workers.controller, registration.installing, registration.waiting]) {
          if (!worker || installing.has(worker)) continue;
          installing.add(worker);
          worker.addEventListener("statechange", check);
        }
      }
      workers.addEventListener("controllerchange", check);
      registration.addEventListener("updatefound", check);
      check();
    });
  }

  async function initialState() {
    const previous = navigator.serviceWorker.controller;
    await activateWorker();
    const first = activeWorker();
    let session;
    try {
      session = await request({ type: 'STATE' });
    } catch (error) {
      // An update can retire the old controller before it answers. Repeat
      // only this read, once, after checking the replacement's identity.
      // Never repeat a challenge response or transfer archive files twice.
      if (first && first === activeWorker()) throw error;
      await waitForControl();
      return request({ type: 'STATE' });
    }
    // A previous controller can support the current transfer protocol but
    // still expect an older list of files. Finish checking a locked return
    // before presenting the challenge. Leave active visits undisturbed.
    if (!session.unlocked && session.siteBytes > 0 && registration.update &&
        (previous === first || session.archiveBlocks === undefined)) {
      if (first === activeWorker() && !registration.installing && !registration.waiting) {
        let timer;
        try {
          await Promise.race([
            registration.update(),
            new Promise((_, reject) => {
              timer = setTimeout(() => reject(new Error("Update timed out")), 6000);
            }),
          ]);
        } catch (error) {
          // A parallel install can supersede this check. Otherwise offer
          // retry now, before using a response against an outdated index.
          if (first === activeWorker() && !registration.installing && !registration.waiting) throw error;
        } finally { clearTimeout(timer); }
      }
      if (first !== activeWorker() || registration.installing || registration.waiting) {
        await waitForControl(first, 6000);
        return request({type:'STATE'});
      }
    }
    return session;
  }

  // A fresh page may fetch public artwork immediately. On a returning
  // visit, ask the existing worker first. Older versions only pass the JPEG
  // through and would reject the new paths until the next navigation.
  const poster = document.getElementById('gate-poster');
  const preferredPoster = new URL('assets/anfield-anthem.webp', base).href;
  function displayArtwork(current) {
    if (!poster) return;
    const fallback = new URL('assets/anfield-anthem.jpg', base).href;
    if (!poster.hasAttribute('src')) {
      poster.addEventListener('error', () => {
        if (poster.src !== fallback) poster.src = fallback;
      }, { once: true });
      poster.src = current ? preferredPoster : fallback;
    }
    if (!current) return;
    const mark = new URL('assets/liverpool-liver-bird-red.svg', base).href;
    for (const image of document.querySelectorAll('[data-gate-mark]')) {
      if (!image.hasAttribute('src')) image.src = mark;
    }
    const icon = document.getElementById('gate-icon');
    if (icon && icon.href !== mark) icon.href = mark;
  }

  function usePublicArtwork(session) {
    if (!poster) return;
    if (session.gateArtwork) return displayArtwork(true);
    displayArtwork(false);
    // A locked legacy worker might delay its scheduled update beyond the
    // current page. Never replace an unlocked session or reload the visitor.
    const previous = activeWorker();
    if (!previous || !registration.update || session.unlocked) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const replacement = navigator.serviceWorker.controller;
      if (!replacement || replacement === previous || replacement.scriptURL !== workerUrl.href) return;
      // The retiring worker can drop its JPEG request. Use the smaller
      // poster once on failure, never interrupt a pending or successful load.
      if (!poster.naturalWidth) {
        const recover = () => { poster.src = preferredPoster; };
        if (poster.complete) recover();
        else poster.addEventListener('error', recover, { once:true });
      }
      displayArtwork(true);
    }, { once: true });
    registration.update().catch(() => {});
  }
  if (!navigator.serviceWorker?.controller) displayArtwork(true);

  async function initialise() {
    const generation = ++attempt;
    clearWait();
    clearWidget();
    retry.hidden = true;
    setStatus('preparing');
    if (!isSecureContext || !crypto.subtle || !navigator.serviceWorker || !window.DecompressionStream) {
      displayArtwork(!navigator.serviceWorker?.controller);
      return fail('unsupported');
    }
    try {
      const session = await initialState();
      rememberWorker(session,activeWorker());
      if (generation !== attempt) return;
      if (session.unlocked) {
        setStatus("opening");
        navigate(location.pathname.endsWith('/unlock.html')
          ? new URL('index.html' + location.search + location.hash, base).href : location.href);
        return;
      }
      usePublicArtwork(session);
      const settings = await accessRequest();
      if (settings.action !== 'portfolio_open' || !/^[A-Za-z0-9_-]{16,128}$/.test(settings.archiveId || '') ||
          !/^[A-Za-z0-9_-]{16,128}$/.test(settings.sitekey || '')) throw new Error('Bad verification settings');
      await loadTurnstile();
      if (generation !== attempt) return;
      config = settings;
      showChallenge();
    } catch {
      if (generation === attempt) {
        displayArtwork(!navigator.serviceWorker?.controller);
        fail('unavailable');
      }
    }
  }
  function restartVerification() {
    // Retain the visitor's place when the retry button is removed. Tab then
    // reaches the fresh challenge, including if the iframe appears later.
    panel.focus({ preventScroll: true });
    initialise();
  }
  retry.addEventListener('click', () => {
    if (!busy && !retry.hidden && Date.now() >= retryAt) restartVerification();
  });
  // When focus crosses into a frame, a focus event inside that document
  // may not reach this page. Keep its outer box visible after keyboard travel.
  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    requestAnimationFrame(() => {
      const target = document.activeElement;
      if (target && challenge.contains(target)) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  });
  // Some browsers leave a wrapped action partly below the viewport on Tab.
  // Moving to it is distinct from revealing it while a check is in progress.
  reload?.addEventListener('focus', () => {
    if (reload.matches(':focus-visible')) reload.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  reload?.addEventListener('click', () => {
    if (!busy && !reload.disabled && widget !== undefined) restartVerification();
  });
  initialise();
})();

// Keep device preferences local and separate from verification.
(() => {
  const stage = document.getElementById('gate-video-stage');
  if (!stage) return;
  const connection = navigator.connection;
  const saving = window.matchMedia?.('(prefers-reduced-data: reduce)');
  const contrast = window.matchMedia?.('(forced-colors: active)');
  const panel = document.getElementById('verification-panel');
  let preparing = Boolean(panel && window.MutationObserver);
  function applyPreferences() {
    const reason = connection?.saveData || saving?.matches || contrast?.matches ? 'preference'
      : ['slow-2g', '2g', '3g'].includes(connection?.effectiveType) ? 'network'
      : preparing ? 'preparing' : null;
    // A change event can also mean a minor fluctuation in measured speed.
    if (stage.getAttribute('data-manual-playback') === reason) return;
    if (reason) stage.setAttribute('data-manual-playback', reason);
    else stage.removeAttribute('data-manual-playback');
  }
  applyPreferences();
  for (const input of [connection, saving, contrast]) input?.addEventListener?.('change', applyPreferences);

  // Give the widget a head start on the film. A fast check can finish
  // without starting the MP4. Manual controls remain available throughout.
  if (preparing) {
    let timer;
    const observer = new MutationObserver(schedule);
    function schedule() {
      if (panel.dataset.state !== 'ready' && panel.dataset.state !== 'ended') {
        clearTimeout(timer);
        timer = undefined;
      } else if (timer === undefined) {
        timer = setTimeout(() => {
          observer.disconnect();
          preparing = false;
          applyPreferences();
        }, 1000);
      }
    }
    observer.observe(panel, { attributes: true, attributeFilter: ['data-state'] });
    schedule();
  }
})();

// Public gate media bootstrap: isolated from the authentication closure.
(() => {
  const stage = document.getElementById("gate-video-stage");
  const scriptUrl = document.currentScript?.src;
  if (!stage || !scriptUrl || stage.hasAttribute("data-video-bootstrap")) return;
  stage.setAttribute("data-video-bootstrap", "");
  const url = new URL("assets/gate-background.js?v=cinema-3", scriptUrl);
  const serviceWorker = navigator.serviceWorker;
  const attempted = new Set();
  let pending = false, loaded = false;

  function load() {
    const controller = serviceWorker?.controller || null;
    if (loaded || pending || attempted.has(controller)) return;
    attempted.add(controller);
    pending = true;
    const script = document.createElement("script");
    script.src = url.href;
    script.async = true;
    let settled = false;
    function finish(ok) {
      if (settled) return;
      settled = true;
      pending = false;
      script.onload = script.onerror = null;
      if (ok) {
        loaded = true;
        serviceWorker?.removeEventListener("controllerchange", load);
      } else {
        script.remove();
        // An old locked worker may reject this newly introduced asset. If
        // control changed while its request was pending, retry that new
        // controller now; each controller identity gets only one attempt.
        load();
      }
    }
    script.onload = () => finish(true);
    script.onerror = () => finish(false);
    document.head.append(script);
  }

  // Existing workers already allow protected-unlock.js. Subscribe before the
  // first media request so an update cannot be missed between attempt/error.
  serviceWorker?.addEventListener("controllerchange", load);
  load();
})();
