// LVP2 • cloud-only renderer for the Skills console.
function installSkillParticles(scope, canvas, ctx, themes) {
  const zone = canvas.closest('.skills-console');
  const dial = zone?.querySelector('.lore-reticle');
  if (!dial || !scope.src || !scope.on) return false;
  const main = zone.closest('main');
  const { on, requestAnimationFrame, cancelAnimationFrame } = scope;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 760px)');
  const tau = Math.PI * 2;
  const size = 102400;
  const packetBytes = 8 + 8 * size;
  const loads = new Map();
  const failed = new Set();
  const connection = navigator.connection;
  const reducedData = matchMedia('(prefers-reduced-data: reduce)');
  let from, live, dust, sparks;
  const palette = new Uint32Array(1024);
  const originalTouch = canvas.style.touchAction;
  const originalCursor = canvas.style.cursor;
  let active = Number(zone.dataset.skillIndex) || 0;
  let mounting = document.body.dataset.navigation === 'soft';
  const gains = [1, 1, 1.2, 1.32, 1.05, 1, 1.17, 1.35];
  const elevations = [13, 9, 30, 17, 13, 30, 25, 10];
  const headings = [21, -9, 0, 0, 14, -14, 0, 0];
  const degree = Math.PI / 180;
  let model = 0, data, frame = 0, last = 0, time = 0;
  let diameter, side, cx, cy, scale, count, flux, pixels, image, depthGrid, stride;
  let paused = false, visible = true, stopped = false, held = false, expanded = false;
  let phase = 'waiting', progress = 0, drag, rotation = 0, wait = 0;
  let elevation = 0, magnification = 1, warmup = 0, pendingChoice = 0;
  let waitTimer = 0, intent = 0;
  let offsetX = 0, offsetY = 0;
  let pointer = 0, tilt = 0, light, requestId = 0;
  zone.classList.add('skills-fitted');
  canvas.style.touchAction = 'pan-y pinch-zoom';
  canvas.dataset.pointSource = 'skill';

  // A distinct path per point, shared by entrance and uninterrupted switches.
  let seed = 374811;
  function random01() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // A small dial draws a fraction of the model. Grow the animation
  // buffers in at most three steps and keep existing points through
  // rotation, resizing or a switch between the page and the viewer.
  function reserve(points) {
    const previous = sparks?.length || 0;
    if (previous >= points) return;
    let capacity = size / 4;
    while (capacity < points) capacity *= 2;
    const grow = (source, length) => {
      const next = new Float32Array(length);
      if (source) next.set(source);
      return next;
    };
    if (from) from = grow(from, capacity * 4);
    live = grow(live, capacity * 4);
    dust = grow(dust, capacity * 4);
    sparks = grow(sparks, capacity);
    // Continue the same random sequence for the new points only.
    for (let i = previous * 4; i < dust.length; i += 4) {
      const angle = random01() * tau, h = random01() * 2 - 1;
      const r = 188 + 420 * Math.sqrt(random01());
      const a = r * Math.sqrt(1 - h * h);
      dust[i] = a * Math.cos(angle);
      dust[i + 1] = a * Math.sin(angle) * .92;
      dust[i + 2] = r * h * .86;
      dust[i + 3] = random01();
      // Repeated squaring preserves the eighth-power sparkle curve.
      const sparkle = dust[i + 3];
      const square = sparkle * sparkle, fourth = square * square;
      sparks[i / 4] = .016 + fourth * fourth * .74;
    }
  }
  // Preserve the original float32 brightness for each of the 256 source
  // levels without retaining a float per point in every cached model.
  const brightness = new Float32Array(256);
  for (let i = 0; i < brightness.length; i++) brightness[i] = i / 255;

  // Signed XYZ delta streams, brightness and a rigid component ID.
  // A coprime stride retains spatial coverage with smaller drawing budgets.
  function decode(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes.length !== packetBytes || new DataView(buffer).getUint32(0) !== 0x4c565032 ||
        new DataView(buffer).getUint32(4, true) !== size) throw Error('Invalid particle model');
    const xyz = new Int16Array(size * 4);
    let x = 0, y = 0, z = 0, out = 0;
    for (let i = 8; i < size + 8; i++) {
      x += (bytes[i] | bytes[i + size] << 8) << 16 >> 16;
      y += (bytes[i + 2*size] | bytes[i + 3*size] << 8) << 16 >> 16;
      z += (bytes[i + 4*size] | bytes[i + 5*size] << 8) << 16 >> 16;
      xyz[out] = x;
      xyz[out+1] = y;
      xyz[out+2] = z;
      if (xyz[out] !== x || xyz[out+1] !== y || xyz[out+2] !== z) throw Error('Invalid coordinate');
      const group = bytes[i + 7*size];
      if (group > 4) throw Error('Invalid component');
      // The fourth word carries the component and brightness bytes.
      xyz[out+3] = (group << 8) | bytes[i + 6*size];
      out = (out + 63317 * 4) % xyz.length;
    }
    return xyz;
  }
  function cancelOtherLoads(keep, filteredTabs) {
    for (const [index, entry] of loads) {
      // A selected neighbour can reuse its transfer. Once all bytes have
      // arrived, keep the model for a return visit to this tab.
      if (index === keep || !entry.controller) continue;
      if (filteredTabs && !filteredTabs[index]?.hidden) continue;
      loads.delete(index);
      entry.controller.abort();
    }
  }
  // A model has a fixed decoded length. Read the stream directly so a
  // cancelled transfer stays on the normal abort path, even in Firefox.
  // Stop oversized responses at the first excess chunk.
  async function readPacket(stream) {
    const reader = stream.getReader();
    let bytes, offset = 0;
    try {
      for (;;) {
        const {value, done} = await reader.read();
        if (done) break;
        if (value.length > packetBytes - offset) {
          reader.cancel().catch(() => {});
          throw Error('Invalid particle model');
        }
        if (!bytes) bytes = new Uint8Array(packetBytes);
        bytes.set(value, offset);
        offset += value.length;
      }
    } finally { reader.releaseLock(); }
    if (offset !== packetBytes) throw Error('Invalid particle model');
    return bytes.buffer;
  }
  function loadModel(index, priority) {
    if (loads.has(index)) return loads.get(index).task;
    const url = new URL('skills-0' + (index + 1) + '.bin?v=2', scope.src);
    const controller = new AbortController();
    const entry = {controller};
    const {signal} = controller;
    // Each chunk renews the deadline so a slow download can finish.
    let deadline;
    function watchTransfer() {
      if (deadline) scope.clearTimeout(deadline);
      deadline = scope.setTimeout(() => controller.abort(), 45000);
    }
    entry.task = (async () => {
      watchTransfer();
      const response = await fetch(url, {
        signal, priority, cache:failed.has(index) ? 'reload' : 'default',
        headers:{'X-Particle-Packet':'LVP2'}
      });
      if (!response.ok || !response.body) throw Error('Particle model unavailable');
      // The full entrance has already expanded every model. Older workers
      // and direct previews still serve gzip, with the same decoder below.
      const expanded = response.headers?.get?.('X-Particle-Packet') === 'LVP2';
      const stream = response.body.pipeThrough(new TransformStream({
        transform(chunk, output) { watchTransfer(); output.enqueue(chunk); },
        flush() { entry.controller = null; scope.clearTimeout(deadline); }
      }));
      const unpacked = await readPacket(expanded ? stream : stream.pipeThrough(new DecompressionStream('gzip')));
      if (stopped || signal.aborted) throw Error('Model no longer needed');
      const cloud = decode(unpacked);
      failed.delete(index);
      return cloud;
    })().finally(() => scope.clearTimeout(deadline));
    loads.set(index, entry);
    entry.task.catch(() => {
      // An aborted request can settle after a rapid return to the same item.
      if (loads.get(index) === entry) {
        loads.delete(index);
        failed.add(index);
      }
    });
    return entry.task;
  }
  function constrained() {
    return navigator.onLine === false || connection?.saveData || reducedData.matches ||
      /^(slow-2g|2g|3g)$/.test(connection?.effectiveType);
  }
  function canWarm() {
    return !stopped && visible && !covered() && !constrained() && canvas.dataset.model === 'cloud';
  }
  function stopWarmup() {
    if (warmup) scope.clearTimeout(warmup);
    if (intent) scope.clearTimeout(intent);
    warmup = intent = 0;
  }
  // The first model has 08 and 02 as neighbours. Once the selected cloud
  // is ready, warm at most two more, favouring a hovered or focused tab.
  const skillTab = '.skill-index-entry[role="tab"]';
  function warm(preferred) {
    if (!canWarm()) return;
    // Follow the same visible order as the previous/next controls.
    const tabs = zone.querySelectorAll(skillTab);
    const order = themes.map((_, i) => i).filter(i => !tabs[i]?.hidden);
    const at = order.indexOf(active);
    if (at < 0) return;
    const targets = [preferred, order[(at + 1) % order.length], order.at(at - 1)];
    let room = 2;
    for (const entry of loads.values()) if (entry.controller) room--;
    for (const index of targets) {
      if (room <= 0) break;
      if (index == null || index === active || loads.has(index) || failed.has(index)) continue;
      loadModel(index, 'low').catch(() => {});
      room--;
    }
  }
  function scheduleWarmup() {
    if (!canWarm()) {
      stopWarmup();
      // During the selection debounce, the previous foreground transfer
      // may still be needed for a quick return, even on a metered network.
      if (canvas.dataset.model === 'cloud') cancelOtherLoads(active);
    } else if (!warmup) {
      warmup = scope.setTimeout(() => { warmup = 0; warm(); }, 250);
    }
  }
  function refreshNeighbours() {
    if (stopped) return;
    // A filter can leave the selected model unchanged while hiding one
    // or both neighbours. Release those slots without restarting the rest.
    if (canvas.dataset.model === 'cloud') cancelOtherLoads(active, zone.querySelectorAll(skillTab));
    scheduleWarmup();
  }
  function anticipate(event) {
    if (!canWarm() || event.pointerType === 'touch') return;
    const tab = event.target.closest(skillTab);
    if (!tab || tab.hidden) return;
    const index = Array.from(zone.querySelectorAll(skillTab)).indexOf(tab);
    if (index < 0 || index >= 8 || loads.has(index)) return;
    if (intent) scope.clearTimeout(intent);
    intent = scope.setTimeout(async () => {
      intent = 0;
      // Both neighbours might still be downloading. Wait for a slot, then
      // check that the visitor is still interested in the same tab.
      const id = requestId;
      const pending = Array.from(loads.values()).filter(entry => entry.controller);
      if (pending.length >= 2) await Promise.race(pending.map(entry => entry.task)).catch(() => {});
      if (id === requestId && !tab.hidden && tab.matches(':hover, :focus-within')) warm(index);
    }, 100);
  }
  function label(name) {
    phase = name;
    canvas.dataset.phase = name;
    progress = 0;
  }
  function clearWaitTimer() {
    if (waitTimer) scope.clearTimeout(waitTimer);
    waitTimer = 0;
  }
  function select(index, initial = false) {
    const next = ((Math.trunc(Number(index) || 0) % 8) + 8) % 8;
    if (stopped || !Number.isFinite(next)) return;
    if (!initial && next === active && canvas.dataset.model !== 'error') return;
    const id = ++requestId;
    stopWarmup();
    clearWaitTimer();
    const switching = !loads.has(next) && (pendingChoice || loads.get(active)?.controller);
    if (pendingChoice) {
      scope.clearTimeout(pendingChoice);
      cancelOtherLoads(next);
    }
    active = next;
    canvas.dataset.scene = String(next);
    canvas.dataset.theme = themes[next];
    canvas.dataset.model = 'loading';
    // Hand off fast and cached switches directly. For a longer wait, clear
    // the previous silhouette and show only the neutral entrance particles.
    function neutral(state) {
      // Keep any camera changes through an error and a retry of this model.
      if (data || model !== next) {
        rotation = elevation = wait = 0;
        setZoom(1);
      }
      data = null;
      model = next;
      label(state);
    }
    // The waiting particles are identical for all eight tabs. A new
    // selection only changes that frame when the camera needs to reset.
    const reuseWaiting = !initial && phase === 'waiting' && !rotation && !elevation && magnification === 1;
    if (!data) neutral('waiting');
    else waitTimer = scope.setTimeout(() => {
      if (stopped || id !== requestId) return;
      waitTimer = 0;
      neutral('waiting');
      sync();
    }, 180);
    function show(cloud) {
      if (id !== requestId || stopped) return;
      clearWaitTimer();
      if (data) {
        // Only an animated hand-off needs a copy of the last pose. A first
        // visit or a series of still views can avoid a full extra cloud.
        if (!live) label('assemble');
        else if (still() && !document.body.classList.contains('is-booting')) label('orbit');
        else {
          if (from) from.set(live);
          else from = live.slice();
          label('morph');
        }
        rotation = elevation = wait = 0;
        setZoom(1);
      } else label('assemble');
      data = cloud;
      model = next;
      canvas.dataset.model = 'cloud';
      sync();
    }
    function unavailable() {
      if (id !== requestId || stopped) return;
      clearWaitTimer();
      neutral('error');
      canvas.dataset.model = 'error';
      sync();
    }
    function request() {
      if (stopped || id !== requestId) return;
      pendingChoice = 0;
      cancelOtherLoads(next);
      loadModel(next, 'high').then(show, unavailable);
      if (mounting) {
        mounting = false;
        resize();
      }
    }
    // The router restores the chapter's last tab while mounting, then the
    // viewer restores this history entry in a microtask. Fetch only the
    // settled choice, before the next paint and without a debounce.
    if (mounting) {
      queueMicrotask(() => queueMicrotask(request));
      return;
    }
    // Reuse an in-flight transfer on a quick backtrack. On a longer
    // sequence, stop the old transfer and load only the settled choice.
    if (switching) pendingChoice = scope.setTimeout(request, 150);
    else request();
    // Until either the model or the waiting state arrives, the displayed
    // points haven't changed. Keep any running animation on its own clock.
    if (!data && !reuseWaiting) sync();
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
  // Each component gets one rigid 3x4 transform. Local action is applied
  // first, then an unrestricted turn around world up, then camera elevation.
  const matrices = new Float32Array(5 * 12);
  function updateTransforms() {
    const yaw = rotation + headings[model] * degree;
    const pitch = (elevations[model] + elevation) * degree + tilt * .11;
    const C = Math.cos(yaw), S = Math.sin(yaw), c = Math.cos(pitch), s = Math.sin(pitch);
    const camera = [C,0,S, -s*S,c,s*C, -c*S,-s,c*C];
    function part(id, pivot, axis, angle, lift = 0, slide = 0, forward = 0) {
      const [u,v,w] = axis, [x,y,z] = pivot;
      const a = Math.cos(angle), b = Math.sin(angle), k = 1 - a;
      const local = [
        a+u*u*k, u*v*k-w*b, u*w*k+v*b,
        v*u*k+w*b, a+v*v*k, v*w*k-u*b,
        w*u*k-v*b, w*v*k+u*b, a+w*w*k
      ];
      for (let i = 0; i < 3; i++) {
        const p = camera[i*3], q = camera[i*3+1], r = camera[i*3+2];
        const row = 12*id + i*4;
        for (let j = 0; j < 3; j++) matrices[row+j] = p*local[j]+q*local[3+j]+r*local[6+j];
        matrices[row+3] = p*(x+slide)+q*(y+lift)+r*(z+forward)
          - matrices[row]*x - matrices[row+1]*y - matrices[row+2]*z;
      }
    }
    const centre = [0,0,0], up = [0,1,0], normal = [0,0,1];
    const wave = Math.sin(time * 1.7);
    part(0, centre, up, 0);
    if (model === 0 || model === 4) {
      part(1, centre, up, 0, 0, 0, -10*wave);
      part(2, centre, up, 0, 0, 0, -20*wave);
      part(3, centre, up, 0, model === 0 ? -12*wave : 0);
    } else if (model === 1) {
      const press = Math.max(0, Math.cos(time*2.1)) ** 5;
      part(1, centre, up, 0, 0, 0, -11*press);
      part(2, centre, up, 0, -4*press, -8*press, -47*press);
      part(3, centre, up, 0, -6*wave);
    } else if (model === 2) {
      part(1, centre, up, 0, -17*wave);
      part(2, centre, up, 0, -7*wave);
    } else if (model === 3) {
      part(1, [57.392,36,30.516], [-.469472,0,.882948], wave*.56);
    } else if (model === 5) {
      // Diagonal propellers run together, neighbours turn in opposition.
      for (let n = 0; n < 4; n++) {
        const pivot = [n % 2 ? 296 : -296, -80, n < 2 ? -288 : 288];
        part(n+1, pivot, up, time * (n === 0 || n === 3 ? 10 : -10));
      }
    } else if (model === 6) {
      part(1, centre, up, time*.82, 8*wave);
    } else if (model === 7) {
      // All three hands share the same accelerated time and physical pivot.
      const seconds = 10*3600 + 10*60 + 32 + time*12;
      const pivot = [181,82,0];
      part(1,pivot,normal,tau * seconds / 43200);
      part(2,pivot,normal,tau * seconds / 3600);
      part(3,pivot,normal,tau * seconds / 60);
    }
  }
  function advance(dt) {
    time += dt;
    if (!drag && phase === 'orbit') {
      if (wait > 0) wait = Math.max(0, wait - dt);
      else rotation += tau * dt / 24;
    }
    tilt += (pointer - tilt) * (1 - Math.exp(-4 * dt));
    if (phase === 'orbit' || phase === 'waiting') return;
    progress += dt / (phase === 'morph' ? .64 : .74);
    if (progress >= 1) label('orbit');
  }
  // Continuous input can arrive several times between paints. With motion
  // paused there is no animation loop, so request only one still per frame.
  let stillFrame = null;
  function cancelStill() {
    if (stillFrame !== null) cancelAnimationFrame(stillFrame);
    stillFrame = null;
  }
  function scheduleStill() {
    if (stillFrame !== null || enabled()) return;
    stillFrame = requestAnimationFrame(() => {
      stillFrame = null;
      if (interactive() && !enabled()) draw();
    });
  }
  function draw() {
    if (stillFrame !== null) cancelStill();
    if (!image || stopped) return;
    publishZoom();
    const yaw = (rotation / degree).toFixed(3);
    if (canvas.dataset.yaw !== yaw) canvas.dataset.yaw = yaw;
    if (canvas.dataset.elevation !== elevation.toFixed(2)) canvas.dataset.elevation = elevation.toFixed(2);
    const centreX = side * (.5 + offsetX), centreY = side * (.5 + offsetY);
    const total = count * 4;
    const projection = scale * magnification;
    const exposure = projection * projection * (size / count) * (light ? 1280 : 1150);
    // Dust already has world coordinates. Keep the model transform in
    // its own loop so it never has to switch between two point formats.
    depthGrid.fill(-900);
    if (data) projectModel(total, centreX, centreY, projection);
    else projectDust(total, centreX, centreY, projection);
    rasterise(total, centreX, centreY, projection, exposure);
  }
  function recordDepth(px, py, z) {
    if (px < 0 || py < 0 || px >= side || py >= side) return;
    const key = (py >> 2)*stride + (px >> 2);
    if (z > depthGrid[key]) depthGrid[key] = z;
  }
  function projectDust(total, centreX, centreY, projection) {
    live.set(dust.subarray(0, total));
    for (let j = 0; j < total; j += 4) {
      live[j+3] = sparks[j >> 2];
      recordDepth(centreX + live[j]*projection, centreY + live[j+1]*projection, live[j+2]);
    }
  }
  function projectModel(total, centreX, centreY, projection) {
    updateTransforms();
    const moving = phase === 'morph' || phase === 'assemble';
    const entry = phase === 'assemble';
    const m = matrices, points = data;
    const start = entry ? dust : from;
    const gain = gains[model];
    for (let j = 0; j < total; j += 4) {
      const i = j >> 2;
      const a = points[j], b = points[j+1], d = points[j+2], value = points[j+3];
      const k = (value >> 8) * 12;
      let level = brightness[value & 255] * gain;
      let x = a*m[k]+b*m[k+1]+d*m[k+2]+m[k+3];
      let y = a*m[k+4]+b*m[k+5]+d*m[k+6]+m[k+7];
      let z = a*m[k+8]+b*m[k+9]+d*m[k+10]+m[k+11];
      if (moving) {
        // No empty halfway state. The two forms overlap while a short
        // tangential displacement gives each particle its own curved path.
        let u = progress * 1.26 - .26 * dust[j+3];
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        u = u * u * (3 - 2 * u);
        const v = 1 - u, bend = u*v*(entry ? .95 : .38);
        x = start[j]*v + x*u - dust[j+1]*bend;
        y = start[j+1]*v + y*u + dust[j]*bend;
        z = start[j+2]*v + z*u + dust[j+2]*bend;
        level = (entry ? sparks[i] : from[j+3])*v + level*u;
      }
      live[j] = x; live[j+1] = y; live[j+2] = z; live[j+3] = level;
      // Use the unrounded coordinates for depth, as a float32 rounding
      // at a grid boundary can change the shading of nearby particles.
      recordDepth(centreX + x*projection, centreY + y*projection, z);
    }
  }
  function rasterise(total, centreX, centreY, projection, exposure) {
    // A coarse near-surface pass keeps detail on the front without losing
    // translucent edges. Rasterise each point at its subpixel location.
    const output = pixels, values = flux, colors = palette;
    let beginning = output.length, end = 0;
    for (let j = 0; j < total; j += 4) {
      const px = centreX + live[j]*projection, py = centreY + live[j+1]*projection;
      if (px < 0 || py < 0 || px >= side - 1 || py >= side - 1) continue;
      const k = (py | 0) * side + (px | 0), dx = px - (px | 0), dy = py - (py | 0);
      const z = live[j+2], gap = depthGrid[(py >> 2)*stride + (px >> 2)] - z;
      const shade = gap < 22 ? 1 : gap > 115 ? .13 : 1 - (gap-22)*.00935;
      const glow = live[j+3] * exposure * (1 + z*.00023) * shade;
      beginning = Math.min(beginning, k);
      end = Math.max(end, k + side + 2);
      const top = (1 - dy) * glow, bottom = dy * glow;
      values[k] += top * (1 - dx); values[k+1] += top * dx;
      values[k+side] += bottom * (1 - dx); values[k+side+1] += bottom * dx;
    }
    // Four neighbouring pixels receive each point. Only convert the
    // interval from the first touched pixel to just past the last.
    output.fill(colors[0], 0, beginning);
    output.fill(colors[0], end);
    for (let i = beginning; i < end; i++) {
      output[i] = colors[Math.min(1023, values[i] | 0)];
    }
    values.fill(0, beginning, end);
    ctx.putImageData(image, cx, cy);
  }
  function covered() {
    const classes = document.documentElement.classList;
    return document.hidden || main?.inert || classes.contains('portfolio-session-checking') ||
      classes.contains('portfolio-finder-open') || document.body.classList.contains('is-booting');
  }
  function still() {
    return held || paused || reduced.matches || document.body.classList.contains('motion-paused');
  }
  function enabled() {
    return !!data && !!image && !stopped && (expanded || visible) && !still() && !covered();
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
  // Many page actions change classes without affecting the scene. Only
  // resynchronise when playback or coverage really changes.
  let wasCovered, wasStill;
  function playbackChanged() {
    if (wasCovered !== covered() || wasStill !== still()) sync();
  }
  function sync() {
    if (stopped) return;
    wasCovered = covered();
    wasStill = still();
    scheduleWarmup();
    const run = enabled();
    if (!run) {
      // Pausing animation still allows manual rotation and pinch. Theme
      // and layout notifications must not release an active pointer.
      if (!interactive()) finish(true);
      if (frame) cancelAnimationFrame(frame);
      frame = last = 0;
      if (data && still() && !document.body.classList.contains('is-booting') && phase !== 'orbit') label('orbit');
    } else {
      if (!frame) frame = requestAnimationFrame(tick);
    }
    canvas.style.cursor = interactive() ? drag?.held ? 'grabbing' : 'grab' : 'default';
    canvas.dataset.running = String(run);
    if (interactive()) draw();
    else cancelStill();
  }
  function resize(force = false) {
    if (stopped) return;
    const rect = canvas.getBoundingClientRect(), ring = dial.getBoundingClientRect();
    // When a chapter returns in WebKit the canvas can briefly report its
    // intrinsic size while the SVG is already as wide as the viewport. Let
    // the observer deliver the fitted boxes before allocating the raster.
    if (!rect.width || !ring.width || ring.width > rect.width + 1 || ring.height > rect.height + 1) return;
    // Limit the backing store on high-DPI and ultra-wide displays. Only the
    // dial's square region is rasterised or transferred on each frame.
    // A magnified dialog occupies fewer layout pixels. Keep the same
    // density on the physical display and retain the dial's 900px cap.
    const pageScale = expanded ? Math.max(1, window.visualViewport?.scale || 1) : 1;
    const ratio = Math.min(Math.min(devicePixelRatio || 1, 2) * pageScale, 900 / ring.width);
    const width = Math.round(rect.width * ratio), height = Math.round(rect.height * ratio);
    const extent = Math.ceil(ring.width * ratio * 1.04);
    const left = Math.round((ring.left + ring.width * .5 - rect.left) * ratio - extent / 2);
    const top = Math.round((ring.top + ring.height * .5 - rect.top) * ratio - extent / 2);
    const projection = ring.width * ratio / 1254;
    const points = Math.min(mobile.matches ? 51200 : size, Math.max(24576, Math.round(extent * extent * .21)));
    // ResizeObserver, the viewport and a breakpoint can all report one
    // rotation. Mobile browser chrome can change height without moving the
    // dial at all. Never clear a valid, unchanged backing store.
    if (image && width === canvas.width && height === canvas.height && diameter === ring.width &&
        side === extent && cx === left && cy === top && scale === projection && count === points) {
      if (force) sync();
      return;
    }
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width;
      canvas.height = height;
    } else if (image) ctx.clearRect(cx, cy, side, side);
    diameter = ring.width;
    side = extent;
    cx = left; cy = top;
    scale = projection;
    reserve(points);
    count = points;
    if (canvas.dataset.activePoints !== String(count)) canvas.dataset.activePoints = String(count);
    if (!image || image.width !== side) {
      image = ctx.createImageData(side, side);
      pixels = new Uint32Array(image.data.buffer);
      flux = new Float32Array(pixels.length);
      stride = Math.ceil(side / 4);
      depthGrid = new Float32Array(stride * stride);
    }
    sync();
  }
  function interactive() {
    return !stopped && (expanded || visible) && !!diameter && !covered();
  }
  function anchor(x, y) {
    const box = dial.getBoundingClientRect();
    return {x:(x - box.left - box.width / 2) / (diameter * 1.04),
      y:(y - box.top - box.height / 2) / (diameter * 1.04)};
  }
  function position(x, y) {
    const edge = (magnification - 1) / 2;
    offsetX = Math.min(edge, Math.max(-edge, x));
    offsetY = Math.min(edge, Math.max(-edge, y));
  }
  function setZoom(value, point = {x:0,y:0}, start = {point, offsetX, offsetY, zoom:magnification}) {
    const previous = magnification, x = offsetX, y = offsetY;
    magnification = expanded ? Math.min(2, Math.max(1, value)) : 1;
    const ratio = magnification / start.zoom;
    // Project around the point between the fingers, in dial coordinates.
    position(point.x - (start.point.x - start.offsetX) * ratio, point.y - (start.point.y - start.offsetY) * ratio);
    return previous !== magnification || x !== offsetX || y !== offsetY;
  }
  // The enlarged viewer observes this value. Avoid updating its controls
  // more often than the canvas, except for direct button and keyboard input.
  function publishZoom() {
    const zoom = String(Math.round(magnification * 100));
    if (canvas.dataset.zoom !== zoom) canvas.dataset.zoom = zoom;
  }
  function turn(yaw, pitch, continuous = false) {
    rotation += yaw * degree;
    // Keep the camera clear of the poles. The model's initial angle differs
    // for each object and the horizon can turn through any number of laps.
    const start = elevations[model];
    elevation = Math.min(82 - start, Math.max(-82 - start, elevation + pitch));
    wait = 1.5;
    if (continuous) scheduleStill();
    else if (!enabled()) draw();
  }
  function finish(cancel) {
    if (!drag) return;
    const ids = [drag.id];
    if (drag.second) ids.push(drag.second.id);
    drag = null;
    wait = cancel ? 0 : .85;
    for (const id of ids) if (canvas.hasPointerCapture?.(id)) canvas.releasePointerCapture(id);
    canvas.dataset.dragging = 'false';
    canvas.style.cursor = interactive() ? 'grab' : 'default';
    if (!cancel && stillFrame !== null && interactive()) draw();
  }
  function grab() {
    canvas.setPointerCapture?.(drag.id);
    canvas.style.cursor = 'grabbing';
    canvas.dataset.dragging = 'true';
    drag.held = true;
  }
  on(canvas, 'pointerdown', e => {
    if (!interactive() || e.button !== 0) return;
    if (expanded && drag && !drag.second && e.pointerType === 'touch' && e.pointerId !== drag.id) {
      canvas.setPointerCapture?.(e.pointerId);
      drag.second = {id:e.pointerId, x:e.clientX, y:e.clientY};
      drag.distance = Math.max(1, Math.hypot(drag.x - e.clientX, drag.y - e.clientY));
      drag.zoom = magnification;
      drag.point = anchor((drag.x + e.clientX) / 2, (drag.y + e.clientY) / 2);
      drag.offsetX = offsetX;
      drag.offsetY = offsetY;
      return;
    }
    if (drag || !e.isPrimary) return;
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, held:false };
    if (expanded || e.pointerType !== 'touch') { grab(); e.preventDefault(); }
  });
  on(canvas, 'touchmove', e => {
    if (e.cancelable && drag?.held && (expanded || e.touches.length === 1)) e.preventDefault();
  }, { passive:false });
  on(canvas, 'pointermove', e => {
    if (!interactive()) return;
    if (!drag) {
      if (e.pointerType !== 'touch') {
        const bounds = canvas.getBoundingClientRect();
        pointer = Math.min(1, Math.max(-1, (e.clientY - bounds.top) * 2 / bounds.height - 1));
      }
      return;
    }
    if (drag.second) {
      const finger = [drag, drag.second].find(point => point.id === e.pointerId);
      if (!finger) return;
      finger.x = e.clientX;
      finger.y = e.clientY;
      const distance = Math.hypot(drag.x - drag.second.x, drag.y - drag.second.y);
      const point = anchor((drag.x + drag.second.x) / 2, (drag.y + drag.second.y) / 2);
      if (setZoom(drag.zoom * distance / drag.distance, point, drag)) scheduleStill();
      return;
    }
    if (drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.held) {
      if (Math.abs(dy) > 7 && Math.abs(dy) > Math.abs(dx)) { finish(true); return; }
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
      grab();
    }
    // Three quarters of the visible dial is one complete revolution.
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (e.shiftKey && expanded && magnification > 1) {
      position(offsetX + dx / (diameter * 1.04), offsetY + dy / (diameter * 1.04));
      scheduleStill();
      return;
    }
    turn(dx * 360 / (.75 * diameter), expanded || e.pointerType !== 'touch' ? dy * 160 / diameter : 0, true);
  }, { passive:true });
  on(canvas, 'pointerleave', () => { pointer = 0; });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    on(canvas, type, e => {
      if (e.pointerId === drag?.id || e.pointerId === drag?.second?.id) finish(type !== 'pointerup');
    });
  }
  on(canvas, 'wheel', e => {
    if (!interactive() || !expanded || e.ctrlKey || e.metaKey || !e.deltaY) return;
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? diameter : 1);
    const next = magnification * Math.exp(-Math.max(-150, Math.min(150, delta)) / 400);
    if (setZoom(next, anchor(e.clientX, e.clientY))) scheduleStill();
  }, { passive:false });
  on(window, 'blur', () => finish(true));
  on(document, 'portfolio:theme', () => { setPalette(); sync(); });
  on(document, 'portfolio:motion', playbackChanged);
  on(document, 'visibilitychange', playbackChanged);
  // The console updates tab visibility in its own listener for this event.
  on(document, 'portfolio:filter', () => queueMicrotask(refreshNeighbours));
  on(window, 'offline', scheduleWarmup);
  on(window, 'online', scheduleWarmup);
  on(reduced, 'change', playbackChanged);
  if (connection?.addEventListener) on(connection, 'change', scheduleWarmup);
  on(reducedData, 'change', scheduleWarmup);
  on(zone, 'pointerover', anticipate);
  on(zone, 'focusin', anticipate);
  const fit = () => resize();
  on(mobile, 'change', fit);
  on(window, 'resize', fit);
  on(canvas, 'contextrestored', () => resize(true));
  const ro = scope.ResizeObserver && new scope.ResizeObserver(fit);
  ro?.observe(canvas);
  ro?.observe(dial);
  const io = scope.IntersectionObserver && new scope.IntersectionObserver(entries => {
    // Moving the canvas between its inline slot and the dialog can queue a
    // departure and arrival before one delivery of the observer.
    const next = entries[entries.length - 1].isIntersecting;
    if (visible === next) return;
    visible = next;
    sync();
  });
  io?.observe(canvas);
  const mo = new scope.MutationObserver(playbackChanged);
  mo.observe(document.body, { attributes:true, attributeFilter:['class'] });
  mo.observe(document.documentElement, { attributes:true, attributeFilter:['class'] });
  if (main) mo.observe(main, { attributes:true, attributeFilter:['inert'] });
  const scene = window.SkillLoreScene = {
    select(index) { select(index); },
    retry() { if (canvas.dataset.model === 'error') select(active); },
    pause(value = true) { if (paused !== !!value) { paused = !!value; playbackChanged(); } },
    hold(value) { if (held !== !!value) { held = !!value; playbackChanged(); } },
    turn(yaw, pitch = 0) {
      if (!stopped && !covered() && Number.isFinite(yaw) && Number.isFinite(pitch)) turn(yaw, pitch);
    },
    zoom(step) {
      if (!expanded || stopped || covered() || !Number.isFinite(step)) return;
      setZoom(magnification + step);
      if (!enabled()) draw();
      else publishZoom();
    },
    pan(x, y) {
      if (!expanded || stopped || covered() || !Number.isFinite(x) || !Number.isFinite(y)) return;
      position(offsetX + x, offsetY + y);
      if (!enabled()) draw();
    },
    reset() {
      if (stopped || covered()) return;
      finish(true);
      rotation = elevation = pointer = tilt = 0;
      wait = 2;
      setZoom(1);
      draw();
    },
    expand(value) {
      if (stopped) return;
      finish(true);
      expanded = !!value;
      setZoom(1);
      canvas.style.touchAction = expanded ? 'none' : 'pan-y pinch-zoom';
      resize(true);
    },
    destroy() {
      if (stopped) return;
      stopped = true;
      stopWarmup();
      clearWaitTimer();
      if (pendingChoice) scope.clearTimeout(pendingChoice);
      cancelOtherLoads();
      loads.clear();
      failed.clear();
      finish(true);
      cancelStill();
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
  setPalette();
  select(active, true);
  if (!mounting) resize();
  return true;
}
// The worker and the in-page retry must both reject a stale preview renderer.
installSkillParticles.version = 3;
