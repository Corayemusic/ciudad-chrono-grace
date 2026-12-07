
// ---------------- recorrido web: cámara libre, seguir a Grace, vistas ----------------
{
  const V3 = THREE.Vector3;
  const ctr = new OrbitControls(camera, renderer.domElement);
  ctr.enableDamping = true; ctr.dampingFactor = .08; ctr.maxPolarAngle = Math.PI / 2 - .03; ctr.minDistance = 2.5; ctr.maxDistance = 260;
  ctr.screenSpacePanning = false; ctr.zoomSpeed = .9;
  camera.position.set(64, 62, 150); ctr.target.set(196, 27, -6); camera.fov = 40; camera.far = 1500; camera.updateProjectionMatrix();
  const VIEWS = {
    skyline: [[64, 62, 150], [196, 27, -6]],
    torre: [[230, 58, 24], [200, 56, 0]],
    arriba: [[150, 170, 95], [160, 0, 0]],
    avenida: [[94, 2.6, 2.6], [150, 4, 0]],
  };
  let mode = 'skyline', fly = null, lastCx = null, follow = false;
  const btns = [...document.querySelectorAll('[data-v]')];
  const dial = document.querySelector('.dial'), ptr = dial && dial.querySelector('.ptr'), teeth = dial && dial.querySelector('.teeth'); let cur = 0, spin = 0;
  const mark = v => { btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); const k = btns.findIndex(b => b.dataset.v === v);
    if (dial) { dial.classList.toggle('free', k < 0); if (k >= 0) { spin += (k - cur) * 45; cur = k; ptr.style.transform = `rotate(${btns[k].dataset.a}deg)`; teeth.style.transform = `rotate(${spin}deg)`; } } };
  function go(v) {
    mode = v; mark(v); follow = v === 'grace';
    const to = follow ? null : VIEWS[v];
    fly = { t0: performance.now(), p0: camera.position.clone(), q0: ctr.target.clone(), p1: to ? new V3(...to[0]) : null, q1: to ? new V3(...to[1]) : null };
  }
  btns.forEach(b => b.addEventListener('click', () => go(b.dataset.v)));
  if (dial) { dial.querySelector('.knob').addEventListener('click', () => go(btns[(cur + 1) % btns.length].dataset.v)); mark('skyline'); }
  ctr.addEventListener('start', () => { if (fly && !follow) { fly = null; } if (!follow) mark(''); });
  // caminar con WASD / flechas, en el plano del suelo
  const K = {};
  addEventListener('keydown', e => { if (e.target.closest && e.target.closest('button') || window.HEROVIS === false) return; K[e.key.toLowerCase()] = 1; });
  addEventListener('keyup', e => { K[e.key.toLowerCase()] = 0; });
  addEventListener('blur', () => { for (const k in K) K[k] = 0; });
  let last = performance.now();
  window.CAMHOOK = (t, cx) => {
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    if (follow) {
      const tg = new V3(cx + 1.3, 1.9, 0);
      if (fly) { const k = Math.min(1, (now - fly.t0) / 1400), e = k * k * (3 - 2 * k);
        fly.p1 = new V3(cx - 7.5, 3.6, 4.8); camera.position.lerpVectors(fly.p0, fly.p1, e); ctr.target.lerpVectors(fly.q0, tg, e); if (k >= 1) fly = null; }
      else if (lastCx !== null) { const d = cx - lastCx; camera.position.x += d; ctr.target.x += d; ctr.target.y += (1.9 - ctr.target.y) * .1; ctr.target.z += (0 - ctr.target.z) * .1; }
      lastCx = cx;
    } else {
      lastCx = null;
      if (fly) { const k = Math.min(1, (now - fly.t0) / 1800), e = k * k * (3 - 2 * k);
        camera.position.lerpVectors(fly.p0, fly.p1, e); ctr.target.lerpVectors(fly.q0, fly.q1, e); if (k >= 1) fly = null; }
    }
    const f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), r = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0);
    if ((f || r) && !follow) { fly = null; mark('');
      const dir = new V3().subVectors(ctr.target, camera.position); dir.y = 0; dir.normalize(); const side = new V3(-dir.z, 0, dir.x);
      const sp = (K.shift ? 60 : 22) * dt * Math.max(.6, camera.position.y / 20), mv = dir.multiplyScalar(f * sp).add(side.multiplyScalar(r * sp));
      camera.position.add(mv); ctr.target.add(mv); }
    camera.position.y = Math.max(camera.position.y, 1.2);
    ctr.update();
  };
  function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', size); size();
  const t0 = performance.now(); let started = false;
  function tick() { if (window.HEROVIS !== false || !started) window.render((performance.now() - t0) / 1000);   // sin dibujar mientras se miran las escenas
    if (!started) { started = true; document.body.classList.add('ready'); }
    requestAnimationFrame(tick); }
  tick();
}

// ---------------- música: loop de las dos primeras partes (instrumental) ----------------
{
  const btn = document.querySelector('.snd'), B0 = .1045, BAR = 4 * 60 / 129.2, LS = B0, LE = B0 + 28 * BAR;
  let ctx = null, buf = null, src = null, gain = null, loading = null;
  const load = () => loading || (loading = fetch('musica.mp3').then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(b => (buf = b)));
  async function on() {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); gain = ctx.createGain(); gain.connect(ctx.destination); }
    await ctx.resume(); await load();
    src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = LS; src.loopEnd = Math.min(LE, buf.duration); src.connect(gain);
    gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(.85, ctx.currentTime + 1.2);
    src.start(0, LS);
  }
  function off() { if (!src) return; const s = src; src = null; const n = ctx.currentTime;
    gain.gain.cancelScheduledValues(n); gain.gain.setValueAtTime(gain.gain.value, n); gain.gain.linearRampToValueAtTime(0, n + .5); s.stop(n + .55); }
  btn.addEventListener('click', async () => { const play = btn.getAttribute('aria-pressed') !== 'true'; btn.setAttribute('aria-pressed', play);
    try { play ? await on() : off(); } catch (e) { btn.setAttribute('aria-pressed', false); console.warn(e); } });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
}
