/* =========================================================================
   界面 · 章节 · 镜头 · 主循环
   ========================================================================= */

/* ── 引文锚点：DOM 标签 ───────────────────────────────────────────────── */
const labelsEl = $('#labels');

SPOTS.forEach((s) => {
  if (!s.labelPos) s.labelPos = [s.x, 3.4, s.z];   // 无碑的地标
});

const labelEls = SPOTS.map((s, i) => {
  const b = document.createElement('button');
  b.className = 'hs';
  b.dataset.i = i;
  b.innerHTML = `<span class="hs-dot"></span><span class="hs-txt">${s.name}</span>`;
  b.addEventListener('click', (e) => { e.stopPropagation(); focusSpot(i); });
  labelsEl.appendChild(b);
  return b;
});

/* ── 碑目 ─────────────────────────────────────────────────────────────── */
const indexEl = $('#index-list');
SPOTS.forEach((s, i) => {
  const b = document.createElement('button');
  b.className = 'ix';
  b.innerHTML = `<span class="ix-n">${String(i + 1).padStart(2, '0')}</span><span class="ix-t">${s.name}</span>`;
  b.addEventListener('click', () => { focusSpot(i); closeIndex(); });
  indexEl.appendChild(b);
});
function openIndex() { $('#index').classList.add('open'); }
function closeIndex() { $('#index').classList.remove('open'); }
$('#index-btn').addEventListener('click', () => {
  $('#index').classList.contains('open') ? closeIndex() : openIndex();
});
$('#index-x').addEventListener('click', closeIndex);

/* ── 引文卡 ───────────────────────────────────────────────────────────── */
const cardEl = $('#card');
function openCard(kicker, quote, note) {
  $('#card-kicker').textContent = kicker;
  $('#card-quote').textContent = quote;
  $('#card-note').innerHTML = note;
  cardEl.classList.add('open');
}
function closeCard() { cardEl.classList.remove('open'); }
$('#card-x').addEventListener('click', closeCard);

/* ── 相机飞行 ─────────────────────────────────────────────────────────── */
const fly = {
  on: false, t: 0, dur: 2,
  a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(),
  ta: new THREE.Vector3(), tb: new THREE.Vector3(),
};

function flyTo(pos, target, dur = 2.0) {
  fly.a.copy(camera.position);
  fly.b.set(pos[0], pos[1], pos[2]);
  fly.ta.copy(controls.target);
  fly.tb.set(target[0], target[1], target[2]);
  const d = fly.a.distanceTo(fly.b);
  fly.c.copy(fly.a).add(fly.b).multiplyScalar(0.5);
  fly.c.y += Math.min(40, Math.max(3, d * 0.16));
  fly.t = 0;
  fly.dur = dur;
  fly.on = true;
  controls.enabled = false;
}

function stepFly(dt) {
  if (!fly.on) return false;
  fly.t = Math.min(1, fly.t + dt / fly.dur);
  const t = fly.t;
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const u = 1 - e;
  camera.position.set(
    u * u * fly.a.x + 2 * u * e * fly.c.x + e * e * fly.b.x,
    u * u * fly.a.y + 2 * u * e * fly.c.y + e * e * fly.b.y,
    u * u * fly.a.z + 2 * u * e * fly.c.z + e * e * fly.b.z
  );
  controls.target.lerpVectors(fly.ta, fly.tb, e);
  camera.lookAt(controls.target);
  if (fly.t >= 1) { fly.on = false; controls.enabled = true; }
  return true;
}

/* ── 图层 ─────────────────────────────────────────────────────────────── */
const layers = { track: true, foot: false, label: true };
let trackProgress = 0;

function setLayer(k, v) {
  layers[k] = v;
  document.querySelectorAll('#seg-layer button').forEach((b) => {
    b.classList.toggle('on', !!layers[b.dataset.layer]);
  });
  labelsEl.classList.toggle('hide', !layers.label);
}

/* ── 聚焦某一处 ───────────────────────────────────────────────────────── */
let activeSpot = -1;

function focusSpot(i) {
  const s = SPOTS[i];
  activeSpot = i;
  flyTo(s.view.pos, s.view.target, 1.9);
  openCard('原文 · 我与地坛', s.quote, s.note);
  labelEls.forEach((el, k) => el.classList.toggle('on', k === i));
  if (s.id === 'track') setLayer('foot', true);
}

/* ── 章节 ─────────────────────────────────────────────────────────────── */
let activeChapter = -1;
const chaptersEl = $('#chapters');
const chapterEls = CHAPTERS.map((c, i) => {
  const b = document.createElement('button');
  b.className = 'ch';
  b.innerHTML = `<span class="ch-no">${c.no}</span><span class="ch-body"><span class="ch-t">${c.name}</span><span class="ch-s">${c.sub}</span></span>`;
  b.addEventListener('click', () => applyChapter(i));
  chaptersEl.appendChild(b);
  return b;
});

function updateChapterUI() {
  chapterEls.forEach((el, i) => el.classList.toggle('on', i === activeChapter));
}

function applyChapter(i, dur = 2.8) {
  const c = CHAPTERS[i];
  activeChapter = i;
  updateChapterUI();
  flyTo(c.view.pos, c.view.target, dur);
  if (c.spot >= 0) {
    const s = SPOTS[c.spot];
    activeSpot = c.spot;
    openCard(`第${c.no}章 · ${c.name}`, s.quote, s.note);
    labelEls.forEach((el, k) => el.classList.toggle('on', k === c.spot));
    if (s.id === 'track') setLayer('foot', true);
  } else {
    activeSpot = -1;
    closeCard();
    labelEls.forEach((el) => el.classList.remove('on'));
  }
}

/* ── 三维拾取：直接点碑 ───────────────────────────────────────────────── */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let downX = 0, downY = 0;

canvas.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
  ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
  ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(steleHits, false);
  if (hits.length) focusSpot(hits[0].object.userData.idx);
});

/* ── 键盘 ─────────────────────────────────────────────────────────────── */
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k >= '1' && k <= '9') { applyChapter(+k - 1); return; }
  if (k === 'l') setLayer('label', !layers.label);
  else if (k === 'f') setLayer('foot', !layers.foot);
  else if (k === 'i') { $('#index').classList.contains('open') ? closeIndex() : openIndex(); }
  else if (k === 'r') {
    activeChapter = -1; activeSpot = -1;
    updateChapterUI(); closeCard();
    labelEls.forEach((el) => el.classList.remove('on'));
    flyTo([128, 62, 112], [0, 4, 0], 2.4);
  } else if (k === 'escape') { closeCard(); closeIndex(); }
});

document.querySelectorAll('#seg-layer button').forEach((b) => {
  b.addEventListener('click', () => setLayer(b.dataset.layer, !layers[b.dataset.layer]));
});

/* ── 标注投影 ─────────────────────────────────────────────────────────── */
const projV = new THREE.Vector3();
function stepLabels() {
  if (!layers.label) return;
  const w = window.innerWidth, h = window.innerHeight;
  const camPos = camera.position;
  for (let i = 0; i < SPOTS.length; i++) {
    const s = SPOTS[i];
    projV.set(s.labelPos[0], s.labelPos[1], s.labelPos[2]);
    const d = camPos.distanceTo(projV);
    projV.project(camera);
    const el = labelEls[i];
    if (projV.z > 1 || d > 240) { el.style.opacity = '0'; continue; }
    const x = (projV.x * 0.5 + 0.5) * w;
    const y = (-projV.y * 0.5 + 0.5) * h;
    if (x < -60 || x > w + 60 || y < -40 || y > h + 40) { el.style.opacity = '0'; continue; }
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-4px,-50%)`;
    el.style.opacity = String(clamp(1.2 - d / 260, 0.3, 1));
  }
}

/* ── 小物件的运动 ─────────────────────────────────────────────────────── */
const dummyM = new THREE.Matrix4();
const dummyQ = new THREE.Quaternion();
const dummyE = new THREE.Euler();
const dummyP = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

function stepCritters(dt, t) {
  for (let i = 0; i < ANT_N; i++) {
    const a = antState[i];
    a.t = (a.t + a.speed * dt) % 1;
    const tt = Math.min(0.99998, Math.max(0, a.t));
    const p = ringCurve.getPointAt(tt);
    const tan = ringCurve.getTangentAt(tt);
    const l = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / l, nz = tan.x / l;
    const wob = Math.sin(t * 1.7 + a.wob) * 0.18;
    dummyP.set(p.x + nx * (a.off + wob), 0.075, p.z + nz * (a.off + wob));
    dummyE.set(0, Math.atan2(tan.x, tan.z) + Math.sin(t * 8 + a.wob) * 0.35, 0);
    dummyQ.setFromEuler(dummyE);
    dummyM.compose(dummyP, dummyQ, ONE);
    antMesh.setMatrixAt(i, dummyM);
  }
  antMesh.instanceMatrix.needsUpdate = true;

  for (const b of birds) {
    b.t = (b.t + b.sp * dt) % 1;
    const ang = b.t * Math.PI * 2;
    b.g.position.set(Math.cos(ang) * b.r, b.h + Math.sin(ang * 3 + b.ph) * 1.2, Math.sin(ang) * b.r);
    b.g.rotation.y = -ang + Math.PI / 2;
    const flap = Math.sin(t * 9 + b.ph) * 0.55;
    b.g.children[1].rotation.y = Math.PI / 2 + flap;
    b.g.children[2].rotation.y = Math.PI / 2 - flap;
  }
}

/* ── 主循环 ───────────────────────────────────────────────────────────── */
let last = performance.now();
let frame = 0;

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  windUniforms.uTime.value = t;
  dustUniforms.uTime.value = t;

  stepCritters(dt, t);

  // 车辙渐次显现
  if (layers.track && trackProgress < 1) trackProgress = Math.min(1, trackProgress + dt * 0.14);
  trackMat.uniforms.uProgress.value = trackProgress;
  trackMat.uniforms.uOpacity.value = damp(trackMat.uniforms.uOpacity.value, layers.track ? 1 : 0, 3, dt);
  trackGroup.visible = trackMat.uniforms.uOpacity.value > 0.01;

  footMat.opacity = damp(footMat.opacity, layers.foot ? 0.26 : 0, 2.4, dt);
  footMesh.visible = footMat.opacity > 0.005;

  const flying = stepFly(dt);
  if (!flying) {
    controls.update(dt);
    controls.target.x = clamp(controls.target.x, -300, 280);
    controls.target.z = clamp(controls.target.z, -300, 290);
    controls.target.y = clamp(controls.target.y, 0, 80);
  }

  sky.position.copy(camera.position);

  stepLabels();
  renderer.render(scene, camera);

  // 静态场景：前 4 帧烘好阴影之后关掉自动更新
  frame++;
  if (frame === 4) sun.shadow.autoUpdate = false;

  
requestAnimationFrame(tick);
}

/* ── 尺寸 ─────────────────────────────────────────────────────────────── */
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', onResize);

/* ── 入园 ─────────────────────────────────────────────────────────────── */
camera.position.set(430, 320, 560);
controls.target.set(-10, 0, 0);
camera.lookAt(controls.target);

const enterBtn = $('#enter');
enterBtn.disabled = false;
enterBtn.textContent = '入园';
statusEl.textContent = '园中十二处立有原文碑刻 · 拖拽环视 · 点碑读文';

let entered = false;
enterBtn.addEventListener('click', () => {
  if (entered) return;
  entered = true;
  $('#veil').classList.add('gone');
  setTimeout(() => { $('#veil').style.display = 'none'; }, 1100);
  trackProgress = 0;
  applyChapter(0, 3.8);
});

/* 调试钩子 */
window.__DITAN__ = { scene, camera, renderer, THREE, SPOTS, CHAPTERS, controls, focusSpot, applyChapter };

/* ── 免交互入口（截图与课堂预设用） ─────────────────────────────────────
   ?c=2            直接进第 2 章
   ?cam=x,y,z&look=x,y,z   指定机位
   ?off=1          不显示界面（纯场景）                                    */
{
  const q = new URLSearchParams(location.search);
  if (q.has('c') || q.has('cam')) {
    entered = true;
    $('#veil').style.display = 'none';
    $('#veil').classList.add('gone');
    const c = parseInt(q.get('c') ?? '1', 10) - 1;   // ?c=1 为第一章
    if (q.has('cam')) {
      const cam = q.get('cam').split(',').map(Number);
      const look = (q.get('look') ?? '0,0,0').split(',').map(Number);
      camera.position.set(cam[0], cam[1], cam[2]);
      controls.target.set(look[0], look[1], look[2]);
      camera.lookAt(controls.target);
      const sp = parseInt(q.get('spot') ?? '-1', 10);
      if (sp >= 0) {
        openCard('原文 · 我与地坛', SPOTS[sp].quote, SPOTS[sp].note);
      }
    } else if (c >= 0 && c < CHAPTERS.length) {
      camera.position.set(...CHAPTERS[c].view.pos);
      controls.target.set(...CHAPTERS[c].view.target);
      camera.lookAt(controls.target);
      updateChapterUI();
      const sp = CHAPTERS[c].spot;
      if (sp >= 0) {
        activeSpot = sp;
        openCard(`第${CHAPTERS[c].no}章 · ${CHAPTERS[c].name}`, SPOTS[sp].quote, SPOTS[sp].note);
      }
    }
    trackProgress = 1;
    if (q.get('off')) {
      document.querySelectorAll('#brand,#dock,#chapters,#hint,.frame,.credit,#labels').forEach((el) => {
        if (el) el.style.display = 'none';
      });
    }
  }
}

requestAnimationFrame(tick);
