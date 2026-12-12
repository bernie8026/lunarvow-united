// LVP1 • standalone renderer for the Skills console. Uses the page scope's
// lifecycle. The archive's procedural models remain available if a load fails.
function installSkillParticles(scope, canvas, ctx, themes, makeScene) {
  const zone = canvas.closest('.skills-console');
  const dial = zone?.querySelector('.lore-reticle');
  if (!dial || !scope.src || !scope.on || !window.DecompressionStream) return false;
  const { on, requestAnimationFrame, cancelAnimationFrame } = scope;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 760px)');
  const tau = Math.PI * 2;
  const size = 102400;
  const loads = new Map();
  const controller = new AbortController();
  const from = new Float32Array(size * 4);
  const live = new Float32Array(size * 4);
  const dust = new Float32Array(size * 4);
  const sparks = new Float32Array(size);
  const palette = new Uint32Array(1024);
  const originalTouch = canvas.style.touchAction;
  const originalCursor = canvas.style.cursor;
  let active = Number(zone.dataset.skillIndex) || 0;
  const gains = [1, .88, 1, .98, 1.03, .6, .84, .89];
  let brightness = 1;
  let points, target, frame = 0, last = 0, time = 0;
  let width, side, cx, cy, scale, count, flux, pixels, image;
  let paused = false, visible = true, stopped = false, started = false;
  let phase = 'waiting', progress = 0, drag, bearing = 0, spin = 0, rotation = 0;
  let pointer = 0, tilt = 0, light, requestId = 0;
  zone.classList.add('skills-fitted');
  canvas.style.touchAction = 'pan-y';
  canvas.dataset.pointSource = 'skill';

  // Each point has a persistent waypoint on a diffuse, slightly oblate shell.
  // The same point travels both legs, even after an interrupted selection.
  let seed = 374811;
  function random01() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < dust.length; i += 4) {
    const angle = random01() * tau, h = random01() * 2 - 1;
    const r = 188 + 420 * Math.sqrt(random01());
    const a = r * Math.sqrt(1 - h * h);
    dust[i] = a * Math.cos(angle);
    dust[i + 1] = a * Math.sin(angle) * .92;
    dust[i + 2] = r * h * .86;
    dust[i + 3] = random01();
    sparks[i / 4] = .016 + dust[i + 3] ** 8 * .74;
  }
  // Packed, delta-coded X/Y/Z streams and an intensity byte with a rear-shell
  // bit. Shuffle with a coprime step to give every point budget full coverage.
  function decode(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes.length !== 8 + 7 * size || new DataView(buffer).getUint32(0) !== 0x4c565031 ||
        new DataView(buffer).getUint32(4, true) !== size) throw Error('Invalid particle model');
    const data = new Float32Array(size * 4);
    let x = -627, y = -627, z = 0, out = 0;
    for (let i = 8; i < size + 8; i++) {
      x += (bytes[i] | bytes[i + size] << 8) << 16 >> 16;
      y += (bytes[i + 2*size] | bytes[i + 3*size] << 8) << 16 >> 16;
      z += (bytes[i + 4*size] | bytes[i + 5*size] << 8) << 16 >> 16;
      const level = bytes[i + 6*size];
      data[out] = x;
      data[out + 1] = y;
      data[out + 2] = z;
      data[out + 3] = (level & 127) * (level & 128 ? -1 : 1) / 127;
      out = (out + 63317 * 4) % data.length;
    }
    return data;
  }
  function loadModel(index, priority) {
    if (loads.has(index)) return loads.get(index);
    const url = new URL('skills-0' + (index + 1) + '.bin?v=1', scope.src);
    const task = (async () => {
      const response = await fetch(url, { signal: controller.signal, priority });
      if (!response.ok) throw Error('Particle model unavailable');
      const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
      return decode(await new Response(stream).arrayBuffer());
    })();
    loads.set(index, task);
    task.catch(() => loads.delete(index));
    return task;
  }
  function fallback(index) {
    const data = makeScene(index, size);
    for (let j = 0; j < data.length; j += 4) {
      data[j] *= 278; data[j + 1] *= 278; data[j + 2] *= 278;
    }
    return data;
  }
  function label(name) {
    phase = name;
    canvas.dataset.phase = name;
    progress = 0;
  }
  function settle() {
    if (!target) return;
    brightness = gains[active];
    live.set(target);
    points = target;
    label('orbit');
  }
  function assemble() {
    if (target) {
      brightness = gains[active];
      label('assemble');
      points = null;
    } else label('waiting');
  }
  function select(index, initial = false) {
    const next = ((Math.trunc(Number(index) || 0) % 8) + 8) % 8;
    if (stopped || !Number.isFinite(next) || (!initial && next === active)) return;
    const id = ++requestId;
    active = next;
    canvas.dataset.scene = String(next);
    canvas.dataset.theme = themes[next];
    canvas.dataset.model = 'loading';
    target = null;
    if (phase === 'orbit' || phase === 'assemble') {
      from.set(points || live);
      label('scatter');
    }
    // Multiple taps during dispersion share the same outgoing wave.
    spin = 0;
    bearing = rotation % tau;
    if (bearing > Math.PI) bearing -= tau;
    if (bearing < -Math.PI) bearing += tau;
    rotation = bearing;
    bearing = 0;
    let loaded = false;
    function show(data, kind) {
      if (id !== requestId || stopped) return;
      loaded = true;
      target = data;
      canvas.dataset.model = kind;
      if (phase === 'waiting') assemble();
      else if (phase === 'orbit' || phase === 'assemble') {
        from.set(points || live);
        label('scatter');
      }
      sync();
    }
    function recover() {
      if (!loaded && !stopped && id === requestId) show(fallback(next), 'procedural');
    }
    const timer = scope.setTimeout(recover, 3000);
    loadModel(next, 'high').then(data => {
      show(data, 'cloud');
      if (!stopped && id === requestId && !navigator.connection?.saveData) {
        loadModel((next + 1) % 8, 'low').catch(() => {});
      }
    }, recover).finally(() => scope.clearTimeout(timer));
    sync();
  }

  // Monotone tone curves keep glints white, interiors teal, and the space
  // between individual particles transparent in both site themes.
  function setPalette() {
    light = document.body.dataset.theme === 'light';
    canvas.dataset.colorMode = light ? 'light' : 'dark';
    const rgba = new Uint8ClampedArray(palette.buffer);
    for (let i = 0; i < palette.length; i++) {
      const t = i / 110, a = 1 - Math.exp(-t);
      const j = i * 4;
      rgba[j] = light ? 3 : 7 + 243 * (1 - Math.exp(-.38 * t));
      rgba[j+1] = light ? 36 + 99 * (1 - a) : 175 + 80 * a;
      rgba[j+2] = light ? 72 + 88 * (1 - a) : 200 + 55 * a;
      rgba[j+3] = 255 * a;
    }
  }
  function advance(dt) {
    time += dt;
    if (!drag?.held) bearing += spin * dt;
    spin *= Math.exp(-5 * dt);
    rotation += (bearing - rotation) * (1 - Math.exp(-12 * dt));
    tilt += (pointer - tilt) * (1 - Math.exp(-4 * dt));
    if (phase === 'orbit' || phase === 'waiting') return;
    const out = phase === 'scatter';
    progress += dt / (out ? .43 : .84);
    if (progress >= 1) {
      if (out) assemble();
      else settle();
    }
  }
  function draw() {
    if (!image || stopped) return;
    const moving = phase === 'scatter' || phase === 'assemble';
    const loose = phase === 'waiting';
    const out = phase === 'scatter';
    const shape = out ? from : target;
    const wave = out ? progress : 1 - progress;
    const p = loose ? 1 : moving ? wave : 0;
    const yaw = rotation + .225 * Math.sin(time * .37) + .55 * p;
    const pitch = .042 * Math.sin(time * .42) + .09 * tilt;
    const cos = Math.cos(yaw), sin = Math.sin(yaw), c = Math.cos(pitch), s = Math.sin(pitch);
    const shell = .11 + .89 * (1 - cos) * .5;
    const front = 1 - .8 * (1 - cos) * .5;
    const exposure = scale * scale * (size / count) * (brightness + (1 - brightness) * p) * (light ? 1150 : 1040);
    const centre = side * .5;

    flux.fill(0);
    for (let j = 0; j < count * 4; j += 4) {
      if (moving) {
        const delay = dust[j+3];
        let u = wave * 1.28 - .28 * delay;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        u = u * u * (3 - 2 * u);
        const v = 1 - u;
        const twist = u * v * (delay - .5) * 2.5;
        live[j] = shape[j] * v + dust[j] * u - dust[j+1] * twist;
        live[j+1] = shape[j+1] * v + dust[j+1] * u + dust[j] * twist;
        live[j+2] = shape[j+2] * v + dust[j+2] * u;
        live[j+3] = shape[j+3] * v + u * sparks[j >> 2];
      }
      const x = loose ? dust[j] : live[j], y = loose ? dust[j+1] : live[j+1];
      const z = loose ? dust[j+2] : live[j+2];
      const level = loose ? sparks[j >> 2] : live[j+3];
      const depth = z * cos - x * sin;
      const px = centre + (cos * x + sin * z) * scale;
      const py = centre + (c * y - s * depth) * scale;
      if (px < 0 || py < 0 || px >= side - 1 || py >= side - 1) continue;
      const k = (py | 0) * side + (px | 0), dx = px - (px | 0), dy = py - (py | 0);
      const glow = level * exposure * (level < 0 ? -shell : front) * (1 + depth * .00032);
      const top = (1 - dy) * glow, bottom = dy * glow;
      // Subpixel splats prevent shimmer as a particle crosses a pixel boundary.
      flux[k] += top * (1 - dx); flux[k+1] += top * dx;
      flux[k+side] += bottom * (1 - dx); flux[k+side+1] += bottom * dx;
    }
    for (let i = 0; i < pixels.length; i++) {
      const v = flux[i] | 0;
      pixels[i] = palette[v > 1023 ? 1023 : v];
    }
    ctx.putImageData(image, cx, cy);
  }
  function enabled() {
    return !!image && !stopped && !paused && visible && !document.hidden && !reduced.matches &&
      !document.body.classList.contains('motion-paused') && !document.body.classList.contains('is-booting');
  }
  function tick(now) {
    frame = 0;
    if (!enabled()) return;
    if (!last || now - last >= (mobile.matches ? 30 : 15)) {
      const elapsed = last ? Math.min(.08, (now - last) / 1000) : 0;
      last = now;
      advance(elapsed);
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    if (stopped) return;
    const run = enabled();
    if (!run) {
      finish(true);
      if (frame) cancelAnimationFrame(frame);
      frame = last = 0;
      if (target && (started || reduced.matches || document.body.classList.contains('motion-paused'))) settle();
    } else {
      started = true;
      if (!frame) frame = requestAnimationFrame(tick);
    }
    canvas.style.cursor = run ? drag?.held ? 'grabbing' : 'grab' : 'default';
    canvas.dataset.running = String(run);
    draw();
  }
  function resize() {
    if (stopped) return;
    const rect = canvas.getBoundingClientRect(), ring = dial.getBoundingClientRect();
    if (!rect.width || !ring.width) return;
    width = rect.width;
    // Limit the backing store on high-DPI and ultra-wide displays. Only the
    // dial's square region is rasterised or transferred on each frame.
    const ratio = Math.min(devicePixelRatio || 1, 2, 900 / ring.width);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    side = Math.ceil(ring.width * ratio * 1.04);
    cx = Math.round((ring.left + ring.width * .5 - rect.left) * ratio - side / 2);
    cy = Math.round((ring.top + ring.height * .5 - rect.top) * ratio - side / 2);
    scale = ring.width * ratio / 1254;
    count = Math.min(mobile.matches ? 51200 : size, Math.max(24576, Math.round(side * side * .21)));
    canvas.dataset.activePoints = String(count);
    if (!image || image.width !== side) {
      image = ctx.createImageData(side, side);
      pixels = new Uint32Array(image.data.buffer);
      flux = new Float32Array(pixels.length);
    }
    sync();
  }
  function finish(cancel) {
    if (!drag) return;
    const id = drag.id;
    drag = null;
    if (cancel) spin = 0;
    if (canvas.hasPointerCapture?.(id)) canvas.releasePointerCapture(id);
    canvas.dataset.dragging = 'false';
    canvas.style.cursor = enabled() ? 'grab' : 'default';
  }
  function grab() {
    canvas.setPointerCapture?.(drag.id);
    canvas.style.cursor = 'grabbing';
    canvas.dataset.dragging = 'true';
    drag.held = true;
  }
  on(canvas, 'pointerdown', e => {
    if (!enabled() || drag || !e.isPrimary || e.button !== 0) return;
    spin = 0;
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, t:performance.now(), held:false };
    if (e.pointerType !== 'touch') { grab(); e.preventDefault(); }
  });
  on(canvas, 'pointermove', e => {
    if (!enabled()) return;
    if (!drag) {
      if (e.pointerType !== 'touch') {
        const bounds = canvas.getBoundingClientRect();
        pointer = Math.min(1, Math.max(-1, (e.clientY - bounds.top) * 2 / bounds.height - 1));
      }
      return;
    }
    if (drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.held) {
      if (Math.abs(dy) > 7 && Math.abs(dy) > Math.abs(dx)) { finish(true); return; }
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
      grab();
    }
    const now = performance.now(), change = dx * tau * 1.25 / Math.max(1, width);
    bearing += change;
    spin = Math.max(-3, Math.min(3, 1000 * change / Math.max(16, now - drag.t)));
    drag.x = e.clientX;
    drag.t = now;
  }, { passive:true });
  on(canvas, 'pointerleave', () => { pointer = 0; });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    on(canvas, type, e => { if (e.pointerId === drag?.id) finish(type !== 'pointerup'); });
  }
  on(document, 'portfolio:theme', () => { setPalette(); sync(); });
  on(document, 'portfolio:motion', sync);
  on(document, 'visibilitychange', sync);
  on(reduced, 'change', sync);
  on(mobile, 'change', resize);
  on(window, 'resize', resize);
  const ro = scope.ResizeObserver && new scope.ResizeObserver(resize);
  ro?.observe(canvas);
  ro?.observe(dial);
  const io = scope.IntersectionObserver && new scope.IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    sync();
  });
  io?.observe(canvas);
  const mo = new scope.MutationObserver(sync);
  mo.observe(document.body, { attributes:true, attributeFilter:['class'] });
  const scene = window.SkillLoreScene = {
    select(index) { select(index); },
    pause(value = true) { if (paused !== !!value) { paused = !!value; sync(); } },
    destroy() {
      if (stopped) return;
      stopped = true;
      controller.abort();
      loads.clear();
      finish(true);
      if (frame) cancelAnimationFrame(frame);
      ro?.disconnect(); io?.disconnect(); mo.disconnect();
      canvas.style.touchAction = originalTouch;
      canvas.style.cursor = originalCursor;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };
  scope.cleanup(() => {
    scene.destroy();
    if (window.SkillLoreScene === scene) delete window.SkillLoreScene;
  });
  label("waiting");
  setPalette();
  resize();
  select(active, true);
  return true;
}
