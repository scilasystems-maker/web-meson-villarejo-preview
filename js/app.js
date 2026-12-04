import * as THREE from 'three';

const root = document.documentElement;
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eout = t => 1 - Math.pow(1 - t, 3);
const G = window.gsap, ST = window.ScrollTrigger, L = window.Lenis;
const MOTION = !RM && !!G;
root.classList.add('booted');
if (RM) root.classList.add('rm');
if (FINE) root.classList.add('fine');

for (const el of $$('[data-split]')) {
  el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w"><i>${w.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}</i></span>`).join(' ');
}

{
  const days = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const isOpenDay = d => d === 0 || d >= 3, O = 13 * 60 + 30, C = 18 * 60 + 30;
  const status = () => {
    let wd, mins;
    try {
      const ps = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      const g = t => ps.find(p => p.type === t).value;
      wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[g('weekday')]; mins = +g('hour') * 60 + +g('minute');
    } catch (e) { return; }
    let msg, open = false;
    if (isOpenDay(wd) && mins >= O && mins < C) { open = true; msg = 'Abierto ahora, hasta las 18:30'; }
    else if (isOpenDay(wd) && mins < O) msg = 'Hoy abrimos a las 13:30';
    else {
      let n = (wd + 1) % 7, k = 1; while (!isOpenDay(n)) { n = (n + 1) % 7; k++; }
      msg = (wd === 1 || wd === 2 ? 'Hoy descansamos. ' : 'Ya hemos cerrado. ') + 'Volvemos ' + (k === 1 ? 'mañana' : 'el ' + days[n]) + ' a las 13:30';
    }
    for (const el of $$('[data-status]')) { el.textContent = msg; el.classList.toggle('is-open', open); }
    for (const li of $$('.hours li')) li.classList.toggle('today', +li.dataset.d === wd);
  };
  status(); setInterval(status, 60000);
  $('#yr').textContent = new Date().getFullYear();
}

const nav = $('#nav'), links = $('#links'), mbtn = $('.mbtn');
let lenis = null;
const setMenu = o => { links.classList.toggle('open', o); mbtn.setAttribute('aria-expanded', o); mbtn.textContent = o ? 'Cerrar' : 'Menú'; if (lenis) o ? lenis.stop() : lenis.start(); };
mbtn.addEventListener('click', () => setMenu(!links.classList.contains('open')));
addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); mbtn.focus(); } });
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href'); const t = id.length > 1 ? $(id) : null;
  if (links.classList.contains('open')) setMenu(false);
  if (t && lenis) { e.preventDefault(); lenis.scrollTo(t, { offset: id === '#inicio' ? 0 : -10, duration: 1.6 }); history.replaceState(null, '', id); }
});

for (const r of $$('[data-rail]')) {
  const sc = $('.rail', r), prev = $('.rprev', r), next = $('.rnext', r), bar = $('.rprog i', r);
  const upd = () => {
    const max = sc.scrollWidth - sc.clientWidth, f = sc.scrollWidth ? sc.clientWidth / sc.scrollWidth : 1;
    bar.style.width = f * 100 + '%';
    bar.style.transform = `translateX(${max > 0 ? sc.scrollLeft / max * (1 / f - 1) * 100 : 0}%)`;
    prev.disabled = sc.scrollLeft < 4; next.disabled = sc.scrollLeft > max - 4;
    r.classList.toggle('fits', max <= 4);
  };
  r.upd = upd;
  sc.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  const step = d => sc.scrollBy({ left: d * Math.max(240, sc.clientWidth * .8), behavior: RM ? 'auto' : 'smooth' });
  prev.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
  let drag = null;
  sc.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, l: sc.scrollLeft, moved: false }; });
  addEventListener('pointermove', e => {
    if (!drag) return; const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; sc.classList.add('drag'); }
    if (drag.moved) sc.scrollLeft = drag.l - dx;
  });
  addEventListener('pointerup', () => { if (!drag) return; const m = drag.moved; drag = null; if (m) requestAnimationFrame(() => sc.classList.remove('drag')); });
}
const countUp = el => { if (!MOTION) return; const o = { v: 0 }, end = +el.dataset.count; G.to(o, { v: end, duration: 1.4, ease: 'expo.out', onUpdate: () => el.textContent = Math.round(o.v) }); };

const picks = $$('[data-pick]').map((el, k) => ({ el, items: $$('.po li', el), ctr: $('.pc b', el), i: 0, user: false, hold: false, t: performance.now() + k * 700 }));
function pickShow(p, i) {
  const n = p.items.length; i = (i + n) % n; if (i === p.i) return;
  const old = p.items[p.i]; old.classList.remove('on'); old.classList.add('out'); setTimeout(() => old.classList.remove('out'), 700);
  p.items[i].classList.add('on'); p.i = i; p.ctr.textContent = i + 1; p.t = performance.now();
}
for (const p of picks) {
  const go = d => { p.user = true; pickShow(p, p.i + d); };
  $('.pp', p.el).addEventListener('click', () => go(-1));
  $('.px', p.el).addEventListener('click', () => go(1));
  $('.po', p.el).addEventListener('click', () => go(1));
  p.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') p.hold = true; });
  p.el.addEventListener('pointerleave', () => p.hold = false);
  let sx = null, sy = 0;
  p.el.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
  p.el.addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1); });
}
if (!RM) setInterval(() => {
  const now = performance.now();
  for (const p of picks) {
    if (p.user || p.hold || now - p.t < 3800 || document.hidden || !p.el.offsetParent) continue;
    const r = p.el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue;
    pickShow(p, p.i + 1);
  }
}, 500);

for (const list of $$('.seg[role=tablist]')) {
  const tabs = $$('[role=tab]', list), pill = $('.pill', list);
  const place = b => { pill.style.width = b.offsetWidth + 'px'; pill.style.transform = `translateX(${b.offsetLeft}px)`; };
  const select = (b, focus) => {
    for (const t of tabs) { const on = t === b; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = !on; }
    place(b); if (focus) b.focus({ preventScroll: true });
    if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: b.offsetLeft - 24, behavior: RM ? 'auto' : 'smooth' });
    const panel = $('#' + b.getAttribute('aria-controls'));
    for (const r of $$('[data-rail]', panel)) { $('.rail', r).scrollLeft = 0; r.upd(); }
    if (MOTION) {
      G.fromTo($$('.card, .pick', panel), { x: 60, opacity: 0 }, { x: 0, opacity: 1, duration: .9, stagger: .04, ease: 'expo.out', overwrite: true });
      const hero = $$('.mhero .minfo', panel);
      if (hero.length) G.fromTo(hero, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .9, stagger: .05, ease: 'expo.out', overwrite: true });
      const n = $('[data-count]', panel); if (n) countUp(n);
    }
  };
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => select(b));
    b.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true);
    });
  });
  const re = () => place(tabs.find(t => t.getAttribute('aria-selected') === 'true'));
  addEventListener('resize', re); document.fonts && document.fonts.ready.then(re); re();
}

const ptr = { x: 0, y: 0, sx: 0, sy: 0, cx: innerWidth / 2, cy: innerHeight / 2 };
addEventListener('pointermove', e => { ptr.cx = e.clientX; ptr.cy = e.clientY; if (e.pointerType !== 'mouse') return; ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
const cur = $('.cur'), curR = $('.cur .r'), curD = $('.cur .d'); let crx = ptr.cx, cry = ptr.cy;
if (FINE) document.addEventListener('pointerover', e => {
  const v = e.target.closest('[data-cur=view]'), b = e.target.closest('a,button,[data-cur=big]');
  cur.classList.toggle('view', !!v); cur.classList.toggle('big', !v && !!b);
});
if (FINE && !RM) for (const m of $$('.mag')) {
  m.addEventListener('pointermove', e => { const r = m.getBoundingClientRect(); m.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .22}px,${(e.clientY - r.top - r.height / 2) * .3}px)`; });
  m.addEventListener('pointerleave', () => { m.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1),background-color .3s'; m.style.transform = ''; setTimeout(() => m.style.transition = '', 600); });
}
if (FINE) document.addEventListener('pointermove', e => { const c = e.target.closest && e.target.closest('.card, .pick'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); }, { passive: true });

const PH = {
  entrada: { focus: [.362, .62], far: 3.2, door: [.29, .434, .315] },
  salon: { focus: [.6, .66], far: 3.0 },
  comedor: { focus: [.42, .68], far: 3.0 },
  carpaccio: { focus: [.52, .42], far: 1.8 },
  cordero: { focus: [.46, .55], far: 1.8 },
  postre: { focus: [.55, .45], far: 1.8 }
};
const VERT = `
uniform sampler2D uDepth; uniform float uTan, uAspect, uNear, uFar; varying vec2 vUv; varying float vD;
void main(){
  vUv = uv; float d = texture2D(uDepth, uv).r; vD = d;
  float z = 1.0 / mix(1.0 / uFar, 1.0 / uNear, d);
  vec3 p = vec3((uv.x - .5) * 2. * uTan * uAspect * z, (uv.y - .5) * 2. * uTan * z, -z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;
const FRAG = `
precision highp float;
uniform sampler2D uMap; uniform float uOpacity, uReveal, uRadius, uTime, uVig, uOrder, uPortalOn; uniform vec4 uRect, uPortal; varying vec2 vUv; varying float vD;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 c = texture2D(uMap, vUv).rgb;
  c = mix(c, c * c * (3. - 2. * c), .16) * vec3(1.03, 1., .96);
  vec2 p = gl_FragCoord.xy - uRect.xy, hs = uRect.zw * .5, q = abs(p - hs) - (hs - uRadius);
  float a = 1. - smoothstep(-1., .5, length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRadius);
  float e = smoothstep(.006, .03, fwidth(vD));
  c *= 1. - e * .2;
  float t = mix(1. - vD, vD, uOrder) * .8 + n(vUv * vec2(4., 3.) + uTime * .04) * .2;
  float r = uReveal * 1.32 - .22;
  float m = smoothstep(t - .14, t + .02, r);
  float g = clamp(smoothstep(t - .24, t, r) - m, 0., 1.);
  c += vec3(1., .86, .62) * g * .28;
  vec2 u = p / uRect.zw - .5; c *= 1. - uVig * dot(u, u) * 1.6;
  if (uPortalOn > .5) {
    float f = uPortal.w;
    float pm = smoothstep(uPortal.x - f, uPortal.x + f, p.x) * (1. - smoothstep(uPortal.y - f, uPortal.y + f, p.x)) * (1. - smoothstep(uPortal.z - f, uPortal.z + f, p.y));
    float rim = pm * (1. - pm) * 4.;
    c += vec3(1., .78, .45) * rim * .35;
    m *= pm;
  }
  gl_FragColor = vec4(c, a * uOpacity * m);
}`;

const canvas = $('#gl');
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { console.warn('WebGL no disponible', e); }

const views = []; let heroA = null, heroB = null, glReady = false;
const FOV = 50, TAN = Math.tan(FOV / 2 * Math.PI / 180);
const loaderEl = $('#loader'), ldn = $('#ldn'), ldBar = $('.ld i');
let loaderDone = false;
function hideLoader() {
  if (loaderDone) return; loaderDone = true;
  loaderEl.classList.add('out'); intro();
}

if (renderer) {
  root.classList.add('has-gl');
  const small = !FINE || Math.min(innerWidth, innerHeight) < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.setClearColor(0x000000, 0); renderer.autoClear = false; renderer.setScissorTest(true);
  const SEG = small ? 170 : 250, geo = new THREE.PlaneGeometry(1, 1, SEG, SEG);
  const mgr = new THREE.LoadingManager();
  mgr.onProgress = (u, l, t) => { const p = l / t; ldBar.style.setProperty('--l', p); ldn.textContent = 'Cargando el mesón ' + Math.round(p * 100) + ' %'; };
  mgr.onLoad = () => { glReady = true; root.classList.add('gl-ready'); (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(hideLoader, 250)); };
  mgr.onError = () => { };
  const tl = new THREE.TextureLoader(mgr), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const A = {};
  const used = new Set(['entrada', 'salon', ...$$('[data-v]').map(e => e.dataset.v).filter(k => k !== 'hero')]);
  for (const k of used) {
    const a = A[k] = { aspect: 1.5 };
    a.map = tl.load(`img/${k}.webp?v=537252c0b1`, t => { a.aspect = t.image.width / t.image.height; });
    a.map.colorSpace = THREE.NoColorSpace; a.map.anisotropy = aniso;
    a.depth = tl.load(`img/${k}_d.png?v=537252c0b1`);
    a.depth.colorSpace = THREE.NoColorSpace; a.depth.generateMipmaps = false; a.depth.minFilter = a.depth.magFilter = THREE.LinearFilter;
  }
  const mk = (el, k, o = {}) => {
    const a = A[k], cfg = PH[k];
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true,
      uniforms: { uMap: { value: a.map }, uDepth: { value: a.depth }, uTan: { value: TAN }, uAspect: { value: 1.5 }, uNear: { value: 1 }, uFar: { value: cfg.far },
        uOpacity: { value: 1 }, uReveal: { value: 0 }, uRadius: { value: 0 }, uTime: { value: 0 }, uVig: { value: o.vig || 0 }, uOrder: { value: o.order || 0 }, uPortalOn: { value: 0 }, uPortal: { value: new THREE.Vector4() }, uRect: { value: new THREE.Vector4() } }
    });
    const scene = new THREE.Scene(), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);
    const v = { focus: el.dataset.focus ? el.dataset.focus.split(',').map(Number) : null, zoom: +el.dataset.zoom || 0, motion: el.dataset.motion ? +el.dataset.motion : 1, el, k, a, cfg, mat, scene, cam: new THREE.PerspectiveCamera(FOV, 1, .02, 60), reveal: RM ? 1 : 0, go: RM, hx: 0, hy: 0, hover: false, lx: 0, ly: 0, seed: Math.random() * 9, radius: 0 };
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') v.hover = true; });
    el.addEventListener('pointerleave', () => v.hover = false);
    el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = el.getBoundingClientRect(); v.lx = (e.clientX - r.left) / r.width * 2 - 1; v.ly = (e.clientY - r.top) / r.height * 2 - 1; });
    return v;
  };
  for (const el of $$('[data-v]')) {
    if (el.dataset.v === 'hero') { heroA = mk(el, 'entrada', { vig: .5 }); heroB = mk(el, 'salon', { vig: .5 }); }
    else {
      const v = mk(el, el.dataset.v), c2 = document.createElement('canvas');
      c2.className = 'vc'; c2.setAttribute('aria-hidden', 'true'); el.appendChild(c2);
      v.c2 = c2; v.ctx = c2.getContext('2d'); views.push(v);
    }
  }
  const measureR = () => { for (const v of views) v.radius = parseFloat(getComputedStyle(v.el).borderTopLeftRadius) || 0; };
  measureR();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); measureR(); });
}

function frameCam(v, w, h, focus, at, zoom) {
  const ia = v.a.aspect, s = Math.max(w / ia, h) * zoom, fw = s * ia, fh = s;
  const x = clamp(focus[0] * fw - at[0] * w, 0, fw - w), y = clamp(focus[1] * fh - at[1] * h, 0, fh - h);
  v.fw = fw; v.fh = fh; v.ox = x; v.oy = y;
  v.cam.aspect = ia; v.cam.setViewOffset(fw, fh, x, y, w, h);
}
const ray = v => new THREE.Vector3((v.cfg.focus[0] - .5) * 2 * TAN * v.a.aspect, (.5 - v.cfg.focus[1]) * 2 * TAN, -1);
function drawInCard(v, r, time) {
  const dpr = renderer.getPixelRatio(), gl = renderer.domElement;
  const w = Math.min(r.width, innerWidth), h = Math.min(r.height, innerHeight);
  const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
  if (v.c2.width !== cw || v.c2.height !== ch) { v.c2.width = cw; v.c2.height = ch; }
  renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.clear();
  const u = v.mat.uniforms;
  u.uRect.value.set(0, 0, cw, ch); u.uRadius.value = 0; u.uAspect.value = v.a.aspect; u.uTime.value = time; u.uReveal.value = v.reveal;
  renderer.render(v.scene, v.cam);
  v.ctx.clearRect(0, 0, cw, ch);
  v.ctx.drawImage(gl, 0, gl.height - ch, cw, ch, 0, 0, cw, ch);
  renderer.clear();
}
function draw(v, r, time) {
  const dpr = renderer.getPixelRatio(), H = innerHeight, y = H - r.bottom;
  renderer.setViewport(r.left, y, r.width, r.height); renderer.setScissor(r.left, y, r.width, r.height);
  const u = v.mat.uniforms;
  u.uRect.value.set(r.left * dpr, y * dpr, r.width * dpr, r.height * dpr);
  u.uRadius.value = v.radius * dpr; u.uAspect.value = v.a.aspect; u.uTime.value = time; u.uReveal.value = v.reveal;
  renderer.render(v.scene, v.cam);
}

const hero = $('#inicio'), ch0 = $('#ch0'), ch1 = $('#ch1'), ch2 = $('#ch2'), shade = $('#shade'), hpEl = $('#hp'), cue = $('#cue');
const w1 = $$('.w>i', ch1), w2 = $$('.w>i', ch2), p2 = $('p', ch2);
let hpT = 0, hp = 0;
const heroProgress = () => { const r = hero.getBoundingClientRect(), span = hero.offsetHeight - innerHeight; return span > 0 ? clamp(-r.top / span) : 0; };
function words(ws, t) { ws.forEach((w, i) => { const k = eout(clamp(t * 1.5 - i * .09)); w.style.transform = `translate3d(0,${(1 - k) * 110}%,0) rotate(${(1 - k) * 4}deg)`; }); }
function heroUI() {
  if (!root.classList.contains('has-gl')) return;
  const o0 = 1 - sm(.03, .12, hp);
  ch0.style.opacity = o0; ch0.style.transform = `translate3d(0,${-(1 - o0) * 70}px,0)`; ch0.style.visibility = o0 < .01 ? 'hidden' : '';
  const in1 = sm(.17, .3, hp), out1 = sm(.39, .46, hp);
  ch1.style.opacity = in1 > 0 ? 1 - out1 : 0; words(w1, in1); ch1.style.transform = `translate3d(0,${-out1 * 60}px,0)`;
  const in2 = sm(.72, .84, hp);
  ch2.style.opacity = in2 > 0 ? 1 : 0; words(w2, in2); p2.style.opacity = sm(.8, .88, hp);
  shade.style.opacity = .55 + .45 * Math.max(o0, in2 * .9, in1 * (1 - out1) * .7);
  hpEl.style.setProperty('--hp', hp.toFixed(4));
  cue.style.opacity = 1 - sm(.005, .04, hp);
}
function drawHero(time) {
  const r = hero.querySelector('.pin').getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  const portrait = r.width / r.height < .9, motion = RM ? 0 : 1, dpr = renderer.getPixelRatio();
  const k = eio(sm(.05, .66, hp)), fade = sm(.43, .5, hp), ex = Math.pow(sm(.5, .72, hp), 2.2), pr = ex;
  const A = heroA, B = heroB;
  if (hp < .74) {
    const d = ray(A), kk = k * .12;
    A.cam.position.set(d.x * kk + ptr.sx * .06 * motion + Math.sin(time * .23) * .01 * motion, d.y * kk - ptr.sy * .04 * motion, -kk + Math.sin(time * .37) * .008 * motion);
    A.cam.rotation.set(0, 0, -.015 * k);
    const f0 = portrait ? [.37, .45] : [.5, .42];
    frameCam(A, r.width, r.height, [lerp(f0[0], A.cfg.focus[0], k), lerp(f0[1], A.cfg.focus[1], k)], [.5, .5], 1.06 + k * .95);
    draw(A, r, time);
  }
  if (hp > .44) {
    renderer.clearDepth();
    const d = ray(B), kb = eio(sm(.46, 1, hp));
    B.reveal = 1;
    B.cam.position.set(d.x * kb * .18 + ptr.sx * .05 * motion, d.y * kb * .18 - ptr.sy * .035 * motion, -kb * .18);
    B.cam.rotation.set(0, 0, 0);
    frameCam(B, r.width, r.height, B.cfg.focus, portrait ? [.5, .56] : [.5, .52], 1.3 - pr * .14 + kb * .3);
    const dr = A.cfg.door, x0 = dr[0] * A.fw - A.ox, x1 = dr[1] * A.fw - A.ox, yt = dr[2] * A.fh - A.oy;
    const X0 = lerp(x0, -r.width * .15, pr), X1 = lerp(x1, r.width * 1.15, pr), YT = lerp(yt, -r.height * .15, pr);
    B.mat.uniforms.uPortalOn.value = pr < .999 ? 1 : 0;
    B.mat.uniforms.uPortal.value.set(X0 * dpr, X1 * dpr, (r.height - YT) * dpr, 18 * dpr);
    B.mat.uniforms.uOpacity.value = fade;
    draw(B, r, time);
  }
}
function drawViews(time, dt) {
  const W = innerWidth, H = innerHeight;
  for (const v of views) {
    const r = v.el.getBoundingClientRect();
    if (r.bottom < -40 || r.top > H + 40 || r.right < -40 || r.left > W + 40 || r.width < 4) continue;
    if (!v.go && r.top < H * .9 && r.bottom > H * .08 && r.left < W * .94 && r.right > W * .06) { v.go = true; v.t0 = performance.now(); }
    if (v.go && v.reveal < 1) v.reveal = clamp((performance.now() - v.t0) / 1700);
    const cy = clamp(((r.top + r.height / 2) / H - .5) * 2, -1.3, 1.3), cx = clamp(((r.left + r.width / 2) / W - .5) * 2, -1.3, 1.3);
    const kk = Math.min(1, dt * 3.5), m = RM ? 0 : v.motion * (FINE ? 1 : .6) / Math.max(1, (v.zoom || 1.15) / 1.15);
    v.hx += ((v.hover ? v.lx : ptr.sx * .35) - v.hx) * kk; v.hy += ((v.hover ? v.ly : ptr.sy * .35) - v.hy) * kk;
    const f = v.cfg.far, z = (-.07 * eout(v.reveal) - .05 * (1 - Math.min(1, Math.abs(cy)))) * m;
    const idle = FINE ? 1 : 0;
    const px = (v.hx * .09 + cx * .06 + Math.sin(time * .35 + v.seed) * .008 * idle) * m, py = (-v.hy * .07 + cy * .055 + Math.cos(time * .3 + v.seed) * .006 * idle) * m;
    const w = Math.min(r.width, innerWidth), h = Math.min(r.height, innerHeight);
    const sig = px.toFixed(4) + ',' + py.toFixed(4) + ',' + z.toFixed(4) + ',' + v.reveal.toFixed(3) + ',' + w + ',' + h;
    if (sig === v.sig) continue;
    v.sig = sig;
    v.cam.position.set(px, py, z);
    v.cam.lookAt(0, 0, -(1 + f) * .5 + z * .5);
    frameCam(v, w, h, v.focus || v.cfg.focus, [.5, .5], v.zoom || 1.15);
    drawInCard(v, r, time);
  }
}

const rows = $$('.mrow').map(el => ({ el, x: 0, dir: +el.dataset.speed }));
function marquee(dt, vel) {
  if (RM) return;
  const boost = 1 + Math.min(6, Math.abs(vel) * .08), skew = clamp(vel * .25, -7, 7);
  for (const r of rows) {
    const half = r.el.scrollWidth / 2; if (!half) continue;
    r.x += r.dir * 55 * boost * dt * (vel < 0 ? -1 : 1);
    if (r.x <= -half) r.x += half; if (r.x > 0) r.x -= half;
    r.el.style.transform = `translate3d(${r.x}px,0,0) skewX(${-skew}deg)`;
  }
}

const bar = $('.bar');
let last = performance.now(), time = 0, lastY = scrollY, vel = 0;
function frame(now) {
  const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; time += dt;
  vel = lenis ? lenis.velocity : lerp(vel, scrollY - lastY, .3);
  const dy = scrollY - lastY; lastY = scrollY;
  if (!links.classList.contains('open')) { if (dy > 2 && scrollY > 240) nav.classList.add('hide'); else if (dy < -2) nav.classList.remove('hide'); }
  nav.classList.toggle('solid', scrollY > 60);
  bar.style.transform = `scaleX(${clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight))})`;
  const kk = Math.min(1, dt * 3);
  ptr.sx += (ptr.x - ptr.sx) * kk; ptr.sy += (ptr.y - ptr.sy) * kk;
  if (FINE) { crx = lerp(crx, ptr.cx, Math.min(1, dt * 12)); cry = lerp(cry, ptr.cy, Math.min(1, dt * 12)); curR.style.transform = `translate3d(${crx}px,${cry}px,0)`; curD.style.transform = `translate3d(${ptr.cx}px,${ptr.cy}px,0)`; }
  hpT = heroProgress(); hp += (hpT - hp) * (RM ? 1 : Math.min(1, dt * 7)); if (Math.abs(hpT - hp) < 1e-4) hp = hpT;
  heroUI();
  marquee(dt, vel);
  if (renderer) {
    renderer.setScissor(0, 0, innerWidth, innerHeight); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.clear();
    if (glReady) {
      if (heroA && !RM && heroA.reveal < 1 && loaderDone) { heroA.t0 = heroA.t0 || performance.now(); heroA.reveal = clamp((performance.now() - heroA.t0) / 2200); }
      drawViews(time, dt); drawHero(time);
    }
  }
}
if (heroA) heroA.reveal = RM ? 1 : 0;

if (MOTION && L) {
  lenis = new L({ lerp: .09, smoothWheel: true, wheelMultiplier: .95 });
  if (ST) lenis.on('scroll', ST.update);
}
if (G) {
  G.ticker.add(t => { if (lenis) lenis.raf(t * 1000); frame(performance.now()); });
  G.ticker.lagSmoothing(0);
} else { const loop = n => { frame(n); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }

function intro() {
  if (!MOTION) return;
  G.fromTo($$('.w>i', ch0), { yPercent: 115, rotate: 5 }, { yPercent: 0, rotate: 0, duration: 1.5, ease: 'expo.out', stagger: .06, delay: .25 });
  G.fromTo([$('.lead', ch0), $('.acts', ch0), $('.status', ch0)], { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 1.2, ease: 'expo.out', stagger: .1, delay: .6 });
  G.fromTo(nav, { yPercent: -100 }, { yPercent: 0, duration: 1.2, ease: 'expo.out', delay: .4, clearProps: 'transform' });
  if (ST) ST.refresh();
}

if (MOTION && ST) {
  G.registerPlugin(ST);
  const track = $('#ptrack'), dist = () => Math.max(0, track.scrollWidth - innerWidth);
  root.classList.add('hx');
  G.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '#platos', start: 'top top', end: () => '+=' + dist(), pin: '#pinh', scrub: .7, invalidateOnRefresh: true, anticipatePin: 1 } });
  for (const el of $$('[data-split]')) {
    if (el.closest('#inicio')) continue;
    const horiz = el.closest('#ptrack');
    G.fromTo($$('.w>i', el), { yPercent: 115, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 1.3, ease: 'expo.out', stagger: .05, scrollTrigger: { trigger: horiz ? '#platos' : el, start: horiz ? 'top 70%' : 'top 88%' } });
  }
  for (const el of $$('.up')) G.fromTo(el, { y: 44, opacity: 0 }, { y: 0, opacity: 1, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%' } });
  for (const r of $$('[data-rail]')) {
    if (r.closest('[hidden]')) continue;
    G.fromTo($$('.card, .pick', r), { x: 80, opacity: 0 }, { x: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: .06, scrollTrigger: { trigger: r, start: 'top 90%' } });
  }
  for (const el of $$('.mp:not([hidden]) .mhero .minfo')) G.fromTo(el, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.mhero', start: 'top 88%' } });
  for (const el of $$('.mp:not([hidden]) [data-count]')) ST.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => countUp(el) });
  G.fromTo($$('.hours li'), { x: -24, opacity: 0 }, { x: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: .06, scrollTrigger: { trigger: '.hours', start: 'top 85%' } });
  G.fromTo('.pcard', { y: 60 }, { y: 0, ease: 'none', stagger: .1, scrollTrigger: { trigger: '#platos', start: 'top bottom', end: 'top top', scrub: true } });
  addEventListener('load', () => ST.refresh());
  document.fonts && document.fonts.ready.then(() => ST.refresh());
}

if (!renderer) { root.classList.add('gl-off'); setTimeout(hideLoader, 300); }
setTimeout(hideLoader, 9000);
