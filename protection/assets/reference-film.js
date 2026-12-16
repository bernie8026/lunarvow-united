/* Frame inspection for the two silent, constant-frame-rate reference films.
   Keep the browser's controls, full-screen playback, posters and captions. */
(() => {
  'use strict';
  if (window.PORTFOLIO_FILM_STUDY) return;

  const words = {
    'zh-HK': ['逐格細看','上一格','下一格','第 {i} 格，共 {n} 格','播放速度','循環播放','再試一次'],
    'zh-CN': ['逐帧查看','上一帧','下一帧','第 {i} 帧，共 {n} 帧','播放速度','循环播放','重试'],
    en: ['Frame by frame','Previous frame','Next frame','Frame {i} of {n}','Playback speed','Repeat video','Try again'],
    ja: ['コマ送り','前のコマ','次のコマ','全 {n} コマ中 {i} コマ目','再生速度','繰り返し再生','再試行'],
    ko: ['프레임 단위 보기','이전 프레임','다음 프레임','총 {n}프레임 중 {i}번째','재생 속도','반복 재생','다시 시도'],
    th: ['ดูทีละเฟรม','เฟรมก่อนหน้า','เฟรมถัดไป','เฟรมที่ {i} จาก {n}','ความเร็วในการเล่น','เล่นซ้ำ','ลองใหม่'],
    ru: ['Покадровый просмотр','Предыдущий кадр','Следующий кадр','Кадр {i} из {n}','Скорость','Повтор видео','Повторить попытку']
  };

  function mount(video, ctx) {
    const frames = Number(video.dataset.refFrames);
    if (!Number.isInteger(frames) || frames < 2 || !video.controls) return;
    const bar = document.createElement('div');
    bar.className = 'ref-film-tools';
    bar.setAttribute('data-ref-film-tools','');
    bar.setAttribute('role','group');
    bar.innerHTML =
      '<div class="ref-film-position">' +
        '<button type="button" data-film="previous"><span aria-hidden="true"></span></button>' +
        '<span class="ref-film-counter" role="timer" aria-atomic="true"><span aria-hidden="true"></span><span class="ref-film-spoken"></span></span>' +
        '<button type="button" data-film="next"><span aria-hidden="true"></span></button>' +
      '</div>' +
      '<div class="ref-film-modes">' +
        '<button type="button" data-film="repeat"><span aria-hidden="true">↻</span></button>' +
        '<select data-film="speed"><option value="0.25">0.25×</option><option value="0.5">0.5×</option>' +
          '<option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select>' +
      '</div><button type="button" data-film="retry" hidden></button>';
    const get = key => bar.querySelector('[data-film="'+key+'"]');
    const previous = get('previous'), next = get('next'), rate = get('speed');
    const repeat = get('repeat'), retry = get('retry');
    const counter = bar.querySelector('.ref-film-counter');
    const output = counter.firstElementChild, spoken = counter.lastElementChild;
    const ready = () => video.readyState >= 1 && Number.isFinite(video.duration) && video.duration > 0;
    const clamp = frame => Math.max(0, Math.min(frames - 1, frame));
    const measured = () => ready() ? clamp(Math.floor(video.currentTime / video.duration * frames + 1e-6)) : 0;
    let requested = null, seeking = null, last = -1;
    // Keep a manual pause distinct from an automatic stop off screen. A
    // saved frame is also the starting point for a step before metadata.
    let resume = Number.isInteger(ctx.resumeFrame) ? clamp(ctx.resumeFrame) : null;
    const position = () => requested ?? seeking ?? resume ?? measured();
    ctx.cleanup(() => {
      if (!video.ended && !video.error) ctx.remember?.(position());
    });
    let copy = words.en;

    function paint() {
      const current = position();
      if (last === current) return;
      last = current;
      output.textContent = (current + 1) + ' / ' + frames;
      spoken.textContent = copy[3].replace('{i}',current+1).replace('{n}',frames);
      counter.title = spoken.textContent;
    }

    function speed() {
      const value = String(video.playbackRate);
      // The native menu may offer a different rate. Reflect it without
      // snapping playback to the closest speed in our shorter list.
      const custom = rate.querySelector('[data-native-rate]');
      if (custom && custom.value !== value) custom.remove();
      if (!Array.from(rate.options).some(option => option.value === value)) {
        const option = document.createElement('option');
        option.textContent = value + '×';
        option.value = value;
        option.setAttribute('data-native-rate','');
        rate.append(option);
      }
      rate.value = value;
    }

    function update() {
      copy = words[ctx.language()] || words.en;
      bar.setAttribute('aria-label',copy[0]);
      for (const [node,index] of [[previous,1],[next,2],[rate,4],[repeat,5]]) {
        node.setAttribute('aria-label',copy[index]);
        node.title = copy[index];
      }
      retry.textContent = copy[6];
      repeat.setAttribute('aria-pressed',String(video.loop));
      last = -1;
      paint();
    }

    function seek() {
      if ((requested === null && resume === null) || video.seeking || !ready() || ctx.blocked()) return;
      seeking = requested ?? resume;
      requested = resume = null;
      // Seek inside the requested frame, away from the rounding boundary.
      // Do not use fastSeek, which can jump to a distant keyframe.
      video.currentTime = (seeking + .35) * video.duration / frames;
      paint();
    }

    function showFrame() {
      if (ready()) seek();
      else if (video.preload === 'none') {
        video.preload = 'auto';
        video.load();
      }
    }
    // A visitor can open search while metadata or an earlier step is still
    // pending. Finish the explicit step when the film is visible again.
    // Only restoring an old visit may need a new, unsolicited download.
    ctx.onVisible?.((canRestore = true) => {
      if (video.error) return;
      if (requested !== null) seek();
      else if (canRestore && resume !== null) showFrame();
    });
    function step(delta) {
      if (video.error || ctx.blocked()) return;
      ctx.pause();
      requested = clamp(position() + delta);
      resume = null;
      counter.setAttribute('aria-live','polite');
      paint();
      showFrame();
    }

    // Some decoders acknowledge a backward seek near the end of the clip
    // without painting a new frame. Check one presentation while paused.
    // If it never arrives, request a different timestamp in that same frame
    // once. Do not poll the player during playback.
    let presentation = null, deadline = 0, retryFrame = null;
    function stopChecking() {
      if (presentation !== null) video.cancelVideoFrameCallback?.(presentation);
      presentation = null;
      clearTimeout(deadline);
      bar.removeAttribute('aria-busy');
    }
    function checking() {
      stopChecking();
      // Native scrubbing can supersede the step before its seek finishes.
      if (seeking !== null && ready() && measured() !== seeking) seeking = null;
      if (!video.requestVideoFrameCallback || !video.paused || ctx.blocked()) return;
      if (measured() !== retryFrame) retryFrame = null;
      bar.setAttribute('aria-busy','true');
      presentation = video.requestVideoFrameCallback(() => {
        presentation = null;
        stopChecking();
        retryFrame = null;
      });
    }
    function confirm(target) {
      const frame = measured();
      // Some decoders acknowledge a one-frame step at the previous frame's
      // time. Correct only a still pending step and never a native scrub.
      if (target !== null && Math.abs(frame - target) === 1 && ready() &&
          video.paused && !video.seeking && !ctx.blocked()) {
        stopChecking();
        retryFrame = target;
        video.currentTime = (target + (frame < target ? .7 : .3)) * video.duration / frames;
        return;
      }
      if (presentation === null) return;
      deadline = setTimeout(() => {
        stopChecking();
        if (video.seeking || !video.paused || !ready() || frame !== measured() ||
            ctx.blocked() || retryFrame !== null) {
          retryFrame = null;
          return;
        }
        retryFrame = frame;
        const position = video.currentTime / video.duration * frames;
        video.currentTime = (frame + (position-frame < .5 ? .7 : .3)) * video.duration / frames;
      }, 90);
    }
    ctx.cleanup(stopChecking);

    function fail() {
      stopChecking();
      // Keep a pending manual step across a failed download or seek.
      // Play clears the step, so its retry still starts the film.
      requested ??= seeking;
      seeking = resume = retryFrame = null;
      const focused = bar.contains(document.activeElement);
      retry.hidden = false;
      bar.dataset.failed = 'true';
      if (focused && !ctx.blocked()) retry.focus({preventScroll:true});
    }

    ctx.on(previous,'click',() => step(-1));
    ctx.on(next,'click',() => step(1));
    ctx.on(bar,'keydown',event => {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.target === rate) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      step((event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 5 : 1));
    });
    ctx.on(rate,'change',() => {
      const value = Number(rate.value);
      if (ctx.blocked() || !(value >= .25 && value <= 2)) return;
      video.defaultPlaybackRate = value;
      video.playbackRate = value;
    });
    ctx.on(repeat,'click',() => {
      if (ctx.blocked()) return;
      video.loop = !video.loop;
      repeat.setAttribute('aria-pressed',String(video.loop));
    });
    ctx.on(video,'ratechange',speed);
    ctx.on(video,'loadedmetadata',() => {
      // WebKit can reset mute after Play when reloading at a custom speed.
      video.muted = true;
      speed();
      seek();
    });
    ctx.on(video,'seeking',checking);
    ctx.on(video,'seeked',() => {
      const target = seeking;
      seeking = null;
      if (requested === null && resume === null) confirm(target);
      else {
        stopChecking();
        seek();
      }
      paint();
    });
    ctx.on(video,'timeupdate',paint);
    ctx.on(video,'pause',paint);
    ctx.on(video,'play',() => {
      stopChecking();
      retryFrame = null;
      requested = seeking = null;
      if (resume !== null) seek();
      counter.setAttribute('aria-live','off');
      paint();
    });
    ctx.on(video,'error',fail);
    ctx.on(video,'loadeddata',() => {
      const focused = document.activeElement === retry;
      delete bar.dataset.failed;
      retry.hidden = true;
      if (focused && !ctx.blocked()) video.focus({preventScroll:true});
      paint();
    });
    ctx.on(retry,'click',() => {
      if (ctx.blocked()) return;
      const stepPending = requested !== null;
      if (stepPending) video.preload = 'auto';
      video.load();
      if (!stepPending) video.play()?.catch?.(() => {});
    });
    video.after(bar);
    update();
    ctx.restore?.(speed);
    if (video.error) fail();
    return update;
  }

  window.PORTFOLIO_FILM_STUDY = Object.freeze({mount});
})();
