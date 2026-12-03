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
function openIndex() { openPanel('#index'); }
function closeIndex() { closePanel('#index'); }
$('#index-btn').addEventListener('click', () => togglePanel('#index'));
$('#index-x').addEventListener('click', closeIndex);

/* ── 引文卡：原文 + 三段考点 ──────────────────────────────────────────── */
const cardEl = $('#card');

function openCard(kicker, s) {
  $('#card-kicker').textContent = kicker;
  $('#card-quote').textContent = s.quote;
  cardEl.classList.add('open');
  cardEl.scrollTop = 0;
  refreshCardVoice(s);
}
function closeCard() { cardEl.classList.remove('open'); }
$('#card-x').addEventListener('click', closeCard);

/* ── 右侧面板的统一开关（结构 / 检测 / 碑目 互斥） ────────────────────── */
const PANELS = ['#index', '#voice'];
function openPanel(sel) {
  PANELS.forEach((p) => { if (p !== sel) $(p).classList.remove('open'); });
  closeCard();                 // 右侧同位置，引文卡让位
  $(sel).classList.add('open');
}
function closePanel(sel) { $(sel).classList.remove('open'); }
function togglePanel(sel) {
  $(sel).classList.contains('open') ? closePanel(sel) : openPanel(sel);
}

/* ── 史铁生原声 ───────────────────────────────────────────────────────── */
const playerEl = $('#player');
const plFrame = $('#pl-frame');

function playerSrc(clip) {
  const p = new URLSearchParams({
    bvid: VOICE.bvid,
    cid: VOICE.cid,
    aid: VOICE.aid,
    autoplay: '1',
    t: String(clip.at),
    danmaku: '0',
    high_quality: '1',
    as_wide: '1',
  });
  return `https://player.bilibili.com/player.html?${p.toString()}`;
}

let clipTimer = 0, clipRAF = 0, clipGuard = 0;

function stopClip() {
  clearTimeout(clipTimer); clipTimer = 0;
  clearTimeout(clipGuard); clipGuard = 0;
  cancelAnimationFrame(clipRAF); clipRAF = 0;
}

/* 播到该段落结束点：只能靠卸载 iframe 停声，B 站播放器不让外部暂停 */
function finishClip(clip) {
  stopClip();
  $('#pl-prog').style.width = '100%';
  plFrame.innerHTML =
    `<div class="pl-done"><button id="pl-again">▶ 重播</button>`
    + `<span>本段 ${clip.dur} 秒 · 已播完</span></div>`;
  const again = $('#pl-again');
  if (again) again.addEventListener('click', () => playClip(clip));
}

/* 播放器起来之后才开始计时，否则切片会把加载时间也算进去 */
function beginClock(clip) {
  clearTimeout(clipGuard); clipGuard = 0;
  const t0 = performance.now();
  const tick = () => {
    const e = (performance.now() - t0) / 1000;
    const p = Math.min(1, e / clip.dur);
    $('#pl-prog').style.width = `${(p * 100).toFixed(1)}%`;
    if (p < 1) clipRAF = requestAnimationFrame(tick);
  };
  clipRAF = requestAnimationFrame(tick);
  clipTimer = setTimeout(() => finishClip(clip), clip.dur * 1000);
}

function playClip(clip) {
  if (!navigator.onLine) { openPanel('#voice'); return; }
  stopClip();
  $('#pl-t').textContent = `${clip.name} · ${mmss(clip.at)}–${mmss(clip.at + clip.dur)}`;
  plFrame.innerHTML = '<div class="pl-loading" id="pl-loading">正在载入播放器</div>';
  {
    const ifr = document.createElement('iframe');
    ifr.src = playerSrc(clip);
    ifr.setAttribute('allow', 'autoplay; fullscreen; encrypted-media');
    ifr.setAttribute('allowfullscreen', '');
    ifr.setAttribute('scrolling', 'no');
    ifr.setAttribute('frameborder', '0');
    ifr.title = '史铁生原声';
    ifr.addEventListener('load', () => {
      const l = $('#pl-loading');
      if (l) l.remove();
    });
    plFrame.appendChild(ifr);
  }
  $('#pl-prog').style.width = '0%';
  $('#pl-foot').innerHTML =
    `本段 ${clip.dur} 秒，播完自动停 · UP 主 ${VOICE.up} · `
    + `<a href="https://www.bilibili.com/video/${VOICE.bvid}/?t=${clip.at}" target="_blank" rel="noopener">原视频</a>`;
  playerEl.classList.add('open');
  cardEl.classList.add('shift');
  closePanel('#voice');

  clipGuard = setTimeout(() => beginClock(clip), 2400);
}

function closePlayer() {
  stopClip();
  playerEl.classList.remove('open');
  cardEl.classList.remove('shift');
  // 清空 iframe 才会真正停下声音
  setTimeout(() => {
    if (!playerEl.classList.contains('open')) {
      plFrame.innerHTML = '';
      $('#pl-prog').style.width = '0%';
    }
  }, 420);
}
$('#pl-x').addEventListener('click', closePlayer);

/* 原声清单 */
{
  const listEl = $('#voice-list');
  VOICE.clips.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'vc';
    b.innerHTML = `<span class="vc-n">${c.name}</span><span class="vc-b">${mmss(c.at)}</span><span class="vc-q">${c.text}</span>`;
    b.addEventListener('click', () => playClip(c));
    listEl.appendChild(b);
  });
  $('#voice-note').textContent = VOICE.note;
}
$('#voice-btn').addEventListener('click', () => togglePanel('#voice'));
$('#voice-x').addEventListener('click', () => closePanel('#voice'));

/* 卡片里的播放键：只在该段确有原声时出现 */
function refreshCardVoice(s) {
  const vb = $('#card-voice');
  const idx = s ? SPOTS.indexOf(s) : -1;
  const clip = idx >= 0 ? clipOfSpot(idx) : null;
  if (!clip) {
    vb.className = 'voice-btn none';
    vb.disabled = true;
    vb.textContent = '此段无原声';
    vb.title = '史铁生的原声只留了开篇与结尾数段';
    vb.onclick = null;
    return;
  }
  vb.className = 'voice-btn';
  vb.disabled = !navigator.onLine;
  vb.innerHTML = `<span class="ic">▶</span>史铁生原声<span class="tm">${mmss(clip.at)}–${mmss(clip.at + clip.dur)}</span>`;
  vb.title = navigator.onLine ? `播放本段 ${clip.dur} 秒` : '离线不可用，需联网';
  vb.onclick = () => playClip(clip);
}
window.addEventListener('online', () => { if (cardEl.classList.contains('open')) refreshCardVoice(activeSpotObj()); });
window.addEventListener('offline', () => { if (cardEl.classList.contains('open')) refreshCardVoice(activeSpotObj()); });
function activeSpotObj() { return activeSpot >= 0 ? SPOTS[activeSpot] : null; }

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
  openCard('原文 · 我与地坛', s);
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

/* 章节列表收起 / 展开 */
const chaptersWrap = $('#chapters');
$('#ch-fold').addEventListener('click', () => {
  const min = chaptersWrap.classList.toggle('min');
  $('#ch-fold-ic').textContent = min ? '+' : '−';
});

function applyChapter(i, dur = 2.8) {
  const c = CHAPTERS[i];
  activeChapter = i;
  updateChapterUI();
  flyTo(c.view.pos, c.view.target, dur);
  if (c.spot >= 0) {
    const s = SPOTS[c.spot];
    activeSpot = c.spot;
    openCard(`第${c.no}章 · ${c.name}`, s);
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
  else if (k === 'i') { togglePanel('#index'); }
  else if (k === 'v') { togglePanel('#voice'); }
  else if (k === 'r') {
    activeChapter = -1; activeSpot = -1;
    updateChapterUI(); closeCard();
    labelEls.forEach((el) => el.classList.remove('on'));
    flyTo([128, 62, 112], [0, 4, 0], 2.4);
  } else if (k === 'escape') {
    closeCard(); closePlayer();
    closeIndex(); closePanel('#voice');
  }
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
        openCard('原文 · 我与地坛', SPOTS[sp]);
      }
    } else if (c >= 0 && c < CHAPTERS.length) {
      camera.position.set(...CHAPTERS[c].view.pos);
      controls.target.set(...CHAPTERS[c].view.target);
      camera.lookAt(controls.target);
      updateChapterUI();
      const sp = CHAPTERS[c].spot;
      if (sp >= 0) {
        activeSpot = sp;
        openCard(`第${CHAPTERS[c].no}章 · ${CHAPTERS[c].name}`, SPOTS[sp]);
      }
    }
    trackProgress = 1;
    if (q.get('panel') === 'voice') openPanel('#voice');
    if (q.get('voice')) {
      const vc = VOICE.clips.find((c) => c.id === q.get('voice'));
      if (vc) playClip(vc);
    }
    if (q.get('off')) {
      document.querySelectorAll('#brand,#dock,#chapters,#hint,.frame,.credit,#labels').forEach((el) => {
        if (el) el.style.display = 'none';
      });
    }
  }
}

requestAnimationFrame(tick);
