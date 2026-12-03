/* =========================================================================
   时辰 / 章节 / 引文 / 相机 / 主循环
   ========================================================================= */

/* ── 四时 ─────────────────────────────────────────────────────────────── */
function preset(o) {
  return {
    sunDir: new THREE.Vector3(...o.sun).normalize(),
    sunColor: new THREE.Color(o.sunColor),
    sunI: o.sunI,
    hemiSky: new THREE.Color(o.hemiSky),
    hemiGround: new THREE.Color(o.hemiGround),
    hemiI: o.hemiI,
    rimColor: new THREE.Color(o.rimColor),
    rimI: o.rimI,
    skyTop: new THREE.Color(o.skyTop),
    skyHor: new THREE.Color(o.skyHor),
    skyBot: new THREE.Color(o.skyBot),
    fog: new THREE.Color(o.fog),
    fogD: o.fogD,
    exposure: o.exposure,
    dust: o.dust,
    star: o.star,
    fire: o.fire,
    sunPower: o.sunPower,
  };
}

const PRESETS = {
  dawn: preset({
    sun: [52, 15, -34], sunColor: 0xffd3a4, sunI: 1.55,
    hemiSky: 0xa6bccd, hemiGround: 0x6b6151, hemiI: 0.78,
    rimColor: 0x9fb4c6, rimI: 0.34,
    skyTop: 0x8ea4b6, skyHor: 0xf3dec2, skyBot: 0xb6a991,
    fog: 0xd6ccb7, fogD: 0.0152, exposure: 1.04,
    dust: 0.55, star: 0, fire: 0, sunPower: 0.65,
  }),
  noon: preset({
    sun: [26, 88, 30], sunColor: 0xfff6e4, sunI: 2.15,
    hemiSky: 0xc2d6e2, hemiGround: 0x7a705c, hemiI: 0.72,
    rimColor: 0xb6c8d6, rimI: 0.2,
    skyTop: 0x8aa8bd, skyHor: 0xe4e6d8, skyBot: 0xc0b9a6,
    fog: 0xdfdbca, fogD: 0.0088, exposure: 0.92,
    dust: 0.22, star: 0, fire: 0, sunPower: 0.9,
  }),
  dusk: preset({
    sun: [-66, 30, 38], sunColor: 0xffb877, sunI: 2.45,
    hemiSky: 0xcdb096, hemiGround: 0x7a6a52, hemiI: 0.95,
    rimColor: 0xa9bccb, rimI: 0.28,
    skyTop: 0x6b6c85, skyHor: 0xf0b273, skyBot: 0xa88d70,
    fog: 0xd8b791, fogD: 0.0072, exposure: 1.12,
    dust: 1.0, star: 0, fire: 0, sunPower: 1.0,
  }),
  night: preset({
    sun: [40, 52, -46], sunColor: 0xafc8e8, sunI: 0.95,
    hemiSky: 0x33455a, hemiGround: 0x24211d, hemiI: 0.72,
    rimColor: 0x7d95b2, rimI: 0.3,
    skyTop: 0x0d1521, skyHor: 0x2b3949, skyBot: 0x191f26,
    fog: 0x1e2833, fogD: 0.015, exposure: 1.28,
    dust: 0.08, star: 0.85, fire: 0.9, sunPower: 0.3,
  }),
};

const state = {
  sunDir: PRESETS.dusk.sunDir.clone(),
  sunColor: PRESETS.dusk.sunColor.clone(),
  sunI: PRESETS.dusk.sunI,
  hemiSky: PRESETS.dusk.hemiSky.clone(),
  hemiGround: PRESETS.dusk.hemiGround.clone(),
  hemiI: PRESETS.dusk.hemiI,
  rimColor: PRESETS.dusk.rimColor.clone(),
  rimI: PRESETS.dusk.rimI,
  skyTop: PRESETS.dusk.skyTop.clone(),
  skyHor: PRESETS.dusk.skyHor.clone(),
  skyBot: PRESETS.dusk.skyBot.clone(),
  fog: PRESETS.dusk.fog.clone(),
  fogD: PRESETS.dusk.fogD,
  exposure: PRESETS.dusk.exposure,
  dust: PRESETS.dusk.dust,
  star: PRESETS.dusk.star,
  fire: PRESETS.dusk.fire,
  sunPower: PRESETS.dusk.sunPower,
};

let activeTime = 'dusk';
let activeWeather = 'clear';

const prevSun = new THREE.Vector3().copy(PRESETS.dusk.sunDir);
let prevSunI = PRESETS.dusk.sunI;

function setTime(key, silent) {
  if (!PRESETS[key]) return;
  activeTime = key;
  if (!silent) {
    document.querySelectorAll('#seg-time button').forEach((b) => {
      b.classList.toggle('on', b.dataset.time === key);
    });
  }
}

function stepTime(dt) {
  const t = PRESETS[activeTime];
  const k = 1 - Math.exp(-1.9 * dt);
  const kc = 1 - Math.exp(-1.5 * dt);

  state.sunDir.lerp(t.sunDir, k).normalize();
  state.sunColor.lerp(t.sunColor, kc);
  state.hemiSky.lerp(t.hemiSky, kc);
  state.hemiGround.lerp(t.hemiGround, kc);
  state.rimColor.lerp(t.rimColor, kc);
  state.skyTop.lerp(t.skyTop, kc);
  state.skyHor.lerp(t.skyHor, kc);
  state.skyBot.lerp(t.skyBot, kc);
  state.fog.lerp(t.fog, kc);

  state.sunI = damp(state.sunI, t.sunI, 2.2, dt);
  state.hemiI = damp(state.hemiI, t.hemiI, 2.2, dt);
  state.rimI = damp(state.rimI, t.rimI, 2.2, dt);
  state.fogD = damp(state.fogD, t.fogD, 1.6, dt);
  state.exposure = damp(state.exposure, t.exposure, 1.8, dt);
  state.dust = damp(state.dust, t.dust, 1.4, dt);
  state.star = damp(state.star, t.star, 1.4, dt);
  state.fire = damp(state.fire, t.fire, 1.4, dt);
  state.sunPower = damp(state.sunPower, t.sunPower, 1.4, dt);

  // 光照变化时才重烘阴影，省掉每帧一遍 shadow pass
  if (prevSun.angleTo(state.sunDir) > 0.0004 || Math.abs(prevSunI - state.sunI) > 0.012) {
    sun.shadow.needsUpdate = true;
    prevSun.copy(state.sunDir);
    prevSunI = state.sunI;
  }
  sun.position.copy(state.sunDir).multiplyScalar(95);
  sun.color.copy(state.sunColor);
  if (weather.cold > 0.01) sun.color.lerp(COLD_SUN, weather.cold * 0.6);
  sun.intensity = state.sunI * (weather.dim || 1);
  sun.target.position.set(0, 0, 0);

  hemi.color.copy(state.hemiSky);
  if (weather.cold > 0.01) hemi.color.lerp(COLD_SKY, weather.cold * 0.65);
  hemi.groundColor.copy(state.hemiGround);
  hemi.intensity = state.hemiI;

  rim.color.copy(state.rimColor);
  rim.intensity = state.rimI;

  skyUniforms.topColor.value.copy(state.skyTop);
  skyUniforms.horColor.value.copy(state.skyHor);
  skyUniforms.botColor.value.copy(state.skyBot);
  skyUniforms.sunColor.value.copy(state.sunColor);
  skyUniforms.sunDir.value.copy(state.sunDir);
  skyUniforms.sunPower.value = state.sunPower;

  scene.fog.color.copy(state.fog);
  scene.fog.density = state.fogD;
  if (weather.cold > 0.01) {
    scene.fog.color.lerp(COLD_FOG, weather.cold * 0.8);
    scene.fog.density += weather.cold * 0.004;
  }

  renderer.toneMappingExposure = state.exposure;

  starMat.opacity = state.star;
  stars.visible = state.star > 0.01;
  fireflies.mat.uniforms.uOpacity.value = state.fire;
  fireflies.obj.visible = state.fire > 0.01;

  if (window.__dustMat) {
    window.__dustMat.uniforms.uOpacity.value = state.dust;
  }
}

/* ── 引文锚点 ─────────────────────────────────────────────────────────── */
const SPOTS = [
  {
    id: 'gate', name: '园门', pos: [0, 5.4, 34], ring: [0, 34],
    view: { pos: [0, 3.4, 60], target: [0, 3.6, 32] },
    quote: '十五年前的一个下午，我摇着轮椅进入园中，它为一个失魂落魄的人把一切都准备好了。',
    note: '整篇文章的入口。注意"准备好了"三个字——园子不是背景，它像一个提前到场的人，把阴凉、荒草、落日都摆好了。',
  },
  {
    id: 'altar', name: '方泽坛', pos: [0, 5.2, 6], ring: [0, 0],
    view: { pos: [24, 13, 30], target: [0, 2.6, 0] },
    quote: '四百多年里，它剥蚀了古殿檐头浮夸的琉璃，淡褪了门壁上炫耀的朱红，坍圮了一段段高墙又散落了玉砌雕栏。',
    note: '"剥蚀""淡褪""坍圮""散落"四个动词一路往下走，写的是建筑的衰败，落点却在"荒芜但并不衰败"。',
  },
  {
    id: 'cypress', name: '老柏树', pos: [-45, 15.2, -29], ring: [-45, -29],
    view: { pos: [-32, 3.4, -14], target: [-45, 13, -29] },
    quote: '祭坛四周的老柏树愈见苍幽，到处的野草荒藤也都茂盛得自在坦荡。',
    note: '"苍幽"是颜色也是时间。柏树没被修整，反而越长越深，和"自在坦荡"的荒藤一起，构成园子的另一种秩序。',
  },
  {
    id: 'wall', name: '颓墙', pos: [-57, 4.8, 3], ring: [-57, 3],
    view: { pos: [-44, 3.2, 16], target: [-58, 4.4, 1] },
    quote: '园墙在金晃晃的空气中斜切下一溜阴凉。',
    note: '"斜切"是这句的诗眼：光被墙切成两半，一半金晃晃，一半是阴凉——也是他心里那两半。',
  },
  {
    id: 'weeds', name: '荒草', pos: [-44, 1.7, 26], ring: [-44, 26],
    view: { pos: [-31, 2.2, 31], target: [-45, 0.7, 26] },
    quote: '园子荒芜但并不衰败。',
    note: '全文的题眼。荒芜是无人打理，衰败是生机断绝——地坛只是前者。草在长，虫在动，所以它活着。',
  },
  {
    id: 'life', name: '蜂蚁', pos: [-25, 1.15, -47], ring: [-25, -47],
    view: { pos: [-20.5, 0.72, -42.4], target: [-26, 1.35, -48.4] },
    quote: '蜂儿如一朵小雾稳稳地停在半空；蚂蚁摇头晃脑捋着触须，猛然间想透了什么，转身疾行而去。',
    note: '把镜头压到草叶高度，园子才真正出现：一个失魂落魄的人，是靠看一只蚂蚁才重新和世界接上线的。',
  },
  {
    id: 'track', name: '车辙', pos: [-4.2, 1.1, 41], ring: [-4.2, 41],
    view: { pos: [-8.5, 3.4, 50], target: [-3.4, 0.5, 40] },
    quote: '这园中不单是处处都有过我的车辙，有过我的车辙的地方也都有过母亲的脚印。',
    note: '两句"有过"，把两条轨迹叠在同一片土上。打开"脚印"图层，你会看见两条线始终平行、从不相交。',
  },
  {
    id: 'sunset', name: '落日', pos: [-50, 15, 26], ring: null,
    view: { pos: [-24, 7, 38], target: [-58, 7, 8] },
    quote: '太阳，它每时每刻都是夕阳也都是旭日。',
    note: '他写落日，不写悲凉。同一颗太阳在别处正升起——这是地坛教给他的时间观，也是全文最亮的一笔。',
  },
];

/* 地面上的锚点圆环 */
const markerMat = new THREE.MeshBasicMaterial({
  color: 0xe0b070, transparent: true, opacity: 0.8, depthWrite: false,
  blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});

const ringGeo = new THREE.RingGeometry(0.5, 0.62, 40);
ringGeo.rotateX(-Math.PI / 2);
const dotGeo = new THREE.CircleGeometry(0.085, 16);
dotGeo.rotateX(-Math.PI / 2);

const markerGroup = new THREE.Group();
const markerItems = [];
SPOTS.forEach((s) => {
  if (!s.ring) { markerItems.push(null); return; }
  const g = new THREE.Group();
  const ring = new THREE.Mesh(ringGeo, markerMat);
  ring.position.y = 0.07;
  const dot = new THREE.Mesh(dotGeo, markerMat);
  dot.position.y = 0.08;
  g.add(ring, dot);
  g.position.set(s.ring[0], 0, s.ring[1]);
  g.renderOrder = 3;
  markerGroup.add(g);
  markerItems.push({ g, ring, dot });
});
scene.add(markerGroup);

/* ── DOM 标注 ─────────────────────────────────────────────────────────── */
const labelsEl = $('#labels');
const labelEls = SPOTS.map((s, i) => {
  const b = document.createElement('button');
  b.className = 'hs';
  b.dataset.i = i;
  b.innerHTML = `<span class="hs-dot"></span><span class="hs-txt">${s.name}</span>`;
  b.addEventListener('click', () => focusSpot(i));
  labelsEl.appendChild(b);
  return b;
});

/* ── 章节 ─────────────────────────────────────────────────────────────── */
const CHAPTERS = [
  {
    no: '一', name: '进园', sub: '十五年前的一个下午',
    time: 'dusk', weather: 'clear', foot: false,
    view: { pos: [0, 7.6, 71], target: [0, 5.2, 10] },
    quote: '十五年前的一个下午，我摇着轮椅进入园中，它为一个失魂落魄的人把一切都准备好了。',
    note: '先不急着看细节。站在南门外，把整座园子当成一个人来看——它已经在这里等了很多年。',
  },
  {
    no: '二', name: '祭坛', sub: '剥蚀了琉璃，淡褪了朱红',
    time: 'noon', weather: 'clear', foot: false,
    view: { pos: [27, 15, 33], target: [0, 2.4, 0] },
    quote: '四百多年里，它剥蚀了古殿檐头浮夸的琉璃，淡褪了门壁上炫耀的朱红，坍圮了一段段高墙又散落了玉砌雕栏。',
    note: '四个动词一级一级往下走：剥蚀、淡褪、坍圮、散落。建筑在坏下去，文章的语气却在放松。',
  },
  {
    no: '三', name: '颓墙', sub: '斜切下一溜阴凉',
    time: 'dusk', weather: 'clear', foot: false,
    view: { pos: [-44, 3.2, 16], target: [-58, 4.4, 1] },
    quote: '园墙在金晃晃的空气中斜切下一溜阴凉。',
    note: '把相机放低到人的高度。墙不是背景板，它是一把刀，把光切开；"金晃晃"和"阴凉"是同一个下午的两面。',
  },
  {
    no: '四', name: '草木', sub: '蜂儿如一朵小雾',
    time: 'dawn', weather: 'clear', foot: false,
    view: { pos: [-20.5, 0.72, -42.4], target: [-26, 1.35, -48.4] },
    quote: '蜂儿如一朵小雾稳稳地停在半空；蚂蚁摇头晃脑捋着触须，猛然间想透了什么，转身疾行而去。',
    note: '镜头压到草叶高度，园子才真正活过来。一个"想透了什么"的蚂蚁，是全文最幽默也最温柔的一笔。',
  },
  {
    no: '五', name: '母亲', sub: '有过车辙的地方都有过她的脚印',
    time: 'night', weather: 'clear', foot: true,
    view: { pos: [-16, 8.5, 54], target: [-2, 0.4, 40] },
    quote: '这园中不单是处处都有过我的车辙，有过我的车辙的地方也都有过母亲的脚印。',
    note: '打开"脚印"图层：两条轨迹一直平行，却从不相交。她不敢跟得太近，又不敢走远——这就是那句"有过"的分量。',
  },
];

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
  fly.c.y += Math.min(18, Math.max(2, d * 0.16));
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

/* ── 图层与视角 ───────────────────────────────────────────────────────── */
const layers = { track: true, foot: false, label: true };
let trackProgress = 0;

function setLayer(k, v) {
  layers[k] = v;
  document.querySelectorAll('#seg-layer button').forEach((b) => {
    b.classList.toggle('on', !!layers[b.dataset.layer]);
  });
  labelsEl.classList.toggle('hide', !layers.label);
}

function focusSpot(i) {
  const s = SPOTS[i];
  flyTo(s.view.pos, s.view.target, 1.9);
  openCard('原文 · 我与地坛', s.quote, s.note);
  labelEls.forEach((el, k) => el.classList.toggle('on', k === i));
  if (s.id === 'sunset') setTime('dusk');
  if (s.id === 'track') setLayer('foot', true);
  if (s.id === 'life') setLayer('label', true);
}

function applyChapter(i, dur = 2.6) {
  const c = CHAPTERS[i];
  activeChapter = i;
  updateChapterUI();
  setTime(c.time);
  setWeather(c.weather);
  setLayer('foot', c.foot);
  flyTo(c.view.pos, c.view.target, dur);
  openCard(`章节 · ${c.no}`, c.quote, c.note);
}

/* ── 天气 ─────────────────────────────────────────────────────────────── */
weather.target.dim = 1;
weather.dim = 1;
weather.fogBoost = 0;
weather.target.fogBoost = 0;
weather.cold = 0;
weather.target.cold = 0;
const COLD_FOG = new THREE.Color(0xccd6de);
const COLD_SKY = new THREE.Color(0xc6d4e0);
const COLD_SUN = new THREE.Color(0xf4f1e8);

function setWeather(kind) {
  activeWeather = kind;
  weather.target.rain = kind === 'rain' ? 1 : 0;
  weather.target.snow = kind === 'snow' ? 1 : 0;
  weather.target.leaf = kind === 'leaf' ? 1 : 0;
  weather.target.dim = kind === 'rain' ? 0.52 : kind === 'snow' ? 0.8 : 1;
  weather.target.fogBoost = kind === 'rain' ? 0.006 : kind === 'snow' ? 0.005 : 0;
  weather.target.cold = kind === 'snow' ? 1 : 0;
  applyWeatherVisual(kind);
  document.querySelectorAll('#seg-weather button').forEach((b) => {
    b.classList.toggle('on', b.dataset.weather === kind);
  });
}

function stepWeather(dt) {
  const w = weather;
  const ru = w.rain.mat.uniforms.uOpacity;
  const su = w.snow.mat.uniforms.uOpacity;
  ru.value = damp(ru.value, w.target.rain, 2.2, dt);
  su.value = damp(su.value, w.target.snow, 2.0, dt);
  w.leaves.mat.opacity = damp(w.leaves.mat.opacity, w.target.leaf * 0.95, 2.0, dt);
  w.rain.obj.visible = ru.value > 0.01;
  w.snow.obj.visible = su.value > 0.01;
  w.leaves.obj.visible = w.leaves.mat.opacity > 0.01;
  w.dim = damp(w.dim, w.target.dim, 1.8, dt);
  w.fogBoost = damp(w.fogBoost, w.target.fogBoost, 1.4, dt);
  w.cold = damp(w.cold, w.target.cold, 1.2, dt);

  // 落叶（CPU 更新，数量不大）
  if (w.leaves.obj.visible) {
    const inst = w.leaves.obj;
    const st = w.leaves.st;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const p = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let i = 0; i < st.length; i++) {
      const o = st[i];
      o.y -= o.vy * dt * 1.6;
      o.ph += dt * o.sp;
      o.rx += o.wx * dt; o.ry += o.wy * dt; o.rz += o.wz * dt;
      if (o.y < 0.15) {
        o.y = rnd(18, 26);
        o.x = camera.position.x + rnd(-34, 34);
        o.z = camera.position.z + rnd(-34, 34);
      }
      p.set(
        o.x + Math.sin(o.ph) * 1.5,
        o.y,
        o.z + Math.cos(o.ph * 0.8) * 1.5
      );
      e.set(o.rx, o.ry, o.rz);
      q.setFromEuler(e);
      sc.setScalar(o.s);
      m.compose(p, q, sc);
      inst.setMatrixAt(i, m);
    }
    inst.instanceMatrix.needsUpdate = true;
  }
}

/* ── 交互绑定 ─────────────────────────────────────────────────────────── */
document.querySelectorAll('#seg-time button').forEach((b) => {
  b.addEventListener('click', () => setTime(b.dataset.time));
});
document.querySelectorAll('#seg-weather button').forEach((b) => {
  b.addEventListener('click', () => setWeather(b.dataset.weather));
});
document.querySelectorAll('#seg-layer button').forEach((b) => {
  b.addEventListener('click', () => setLayer(b.dataset.layer, !layers[b.dataset.layer]));
});

const TIME_ORDER = ['dawn', 'noon', 'dusk', 'night'];
const WEATHER_ORDER = ['clear', 'rain', 'snow', 'leaf'];

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k >= '1' && k <= '5') { applyChapter(+k - 1); return; }
  if (k === 't') {
    setTime(TIME_ORDER[(TIME_ORDER.indexOf(activeTime) + 1) % 4]);
  } else if (k === 'w') {
    setWeather(WEATHER_ORDER[(WEATHER_ORDER.indexOf(activeWeather) + 1) % 4]);
  } else if (k === 'l') {
    setLayer('label', !layers.label);
  } else if (k === 'r') {
    activeChapter = -1;
    updateChapterUI();
    closeCard();
    flyTo([36, 15, 50], [0, 3.6, 0], 2.2);
  } else if (k === 'escape') {
    closeCard();
  }
});

/* ── 标注投影 ─────────────────────────────────────────────────────────── */
const projV = new THREE.Vector3();
function stepLabels() {
  if (!layers.label) return;
  const w = window.innerWidth, h = window.innerHeight;
  const camPos = camera.position;
  for (let i = 0; i < SPOTS.length; i++) {
    const s = SPOTS[i];
    projV.set(s.pos[0], s.pos[1], s.pos[2]);
    const d = camPos.distanceTo(projV);
    projV.project(camera);
    const el = labelEls[i];
    if (projV.z > 1 || d > 130) { el.style.opacity = '0'; continue; }
    const x = (projV.x * 0.5 + 0.5) * w;
    const y = (-projV.y * 0.5 + 0.5) * h;
    if (x < -60 || x > w + 60 || y < -40 || y > h + 40) { el.style.opacity = '0'; continue; }
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-4px,-50%)`;
    el.style.opacity = String(clamp(1.15 - d / 150, 0.28, 1));
  }
}

/* ── 主循环 ───────────────────────────────────────────────────────────── */
const dummyM = new THREE.Matrix4();
const dummyQ = new THREE.Quaternion();
const dummyE = new THREE.Euler();
const dummyP = new THREE.Vector3();

function stepCritters(dt, t) {
  // 蚂蚁
  for (let i = 0; i < ANT_N; i++) {
    const a = antState[i];
    a.t = (a.t + a.speed * dt) % 1;
    const tt = Math.min(0.99998, Math.max(0, a.t));
    const p = pathCurve.getPointAt(tt);
    const tan = pathCurve.getTangentAt(tt);
    const l = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / l, nz = tan.x / l;
    const wob = Math.sin(t * 1.7 + a.wob) * 0.18;
    dummyP.set(p.x + nx * (a.off + wob), 0.075, p.z + nz * (a.off + wob));
    dummyE.set(0, Math.atan2(tan.x, tan.z) + Math.sin(t * 8 + a.wob) * 0.35, 0);
    dummyQ.setFromEuler(dummyE);
    dummyM.compose(dummyP, dummyQ, new THREE.Vector3(1, 1, 1));
    antMesh.setMatrixAt(i, dummyM);
  }
  antMesh.instanceMatrix.needsUpdate = true;

  // 麻雀
  for (const b of birds) {
    b.t = (b.t + b.sp * dt) % 1;
    const ang = b.t * Math.PI * 2;
    b.g.position.set(
      Math.cos(ang) * b.r,
      b.h + Math.sin(ang * 3 + b.ph) * 0.8,
      Math.sin(ang) * b.r
    );
    b.g.rotation.y = -ang + Math.PI / 2;
    const flap = Math.sin(t * 9 + b.ph) * 0.55;
    b.g.children[1].rotation.y = Math.PI / 2 + flap;
    b.g.children[2].rotation.y = Math.PI / 2 - flap;
  }
}

let last = performance.now();

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  windUniforms.uTime.value = t;
  dustUniforms.uTime.value = t;
  weather.rain.mat.uniforms.uTime.value = t;
  weather.snow.mat.uniforms.uTime.value = t;
  fireflies.mat.uniforms.uTime.value = t;

  stepTime(dt);
  scene.fog.density = state.fogD + weather.fogBoost;
  stepWeather(dt);
  stepCritters(dt, t);

  // 车辙渐次显现
  if (layers.track && trackProgress < 1) {
    trackProgress = Math.min(1, trackProgress + dt * 0.16);
  }
  trackMat.uniforms.uProgress.value = trackProgress;
  trackMat.uniforms.uOpacity.value = damp(trackMat.uniforms.uOpacity.value, layers.track ? 1 : 0, 3, dt);
  trackGroup.visible = trackMat.uniforms.uOpacity.value > 0.01;

  footMat.opacity = damp(footMat.opacity, layers.foot ? 0.26 : 0, 2.4, dt);
  footMesh.visible = footMat.opacity > 0.005;

  // 锚点呼吸
  markerMat.opacity = 0.55 + Math.sin(t * 1.8) * 0.18;
  for (let i = 0; i < markerItems.length; i++) {
    const m = markerItems[i];
    if (!m) continue;
    const s = 1 + Math.sin(t * 1.8 + i) * 0.06;
    m.ring.scale.setScalar(s);
    m.dot.scale.setScalar(s);
  }

  const flying = stepFly(dt);
  if (!flying) {
    controls.update(dt);
    controls.target.x = clamp(controls.target.x, -78, 78);
    controls.target.z = clamp(controls.target.z, -78, 78);
    controls.target.y = clamp(controls.target.y, 0, 24);
  }

  sky.position.copy(camera.position);
  stars.position.copy(camera.position);

  stepLabels();
  renderer.render(scene, camera);
  /* 调试钩子：控制台里可以直接摸 scene / camera */
window.__DITAN__ = { scene, camera, renderer, THREE, pathCurve, SPOTS, controls };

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
camera.position.set(64, 50, 112);
controls.target.set(0, 2, 0);
camera.lookAt(controls.target);

const enterBtn = $('#enter');
enterBtn.disabled = false;
enterBtn.textContent = '入园';
statusEl.textContent = '拖拽环视 · 滚轮推近 · 点标注读原文';

let entered = false;
enterBtn.addEventListener('click', () => {
  if (entered) return;
  entered = true;
  $('#veil').classList.add('gone');
  setTimeout(() => { $('#veil').style.display = 'none'; }, 1100);
  trackProgress = 0;
  applyChapter(0, 3.8);
});

/* 调试钩子：控制台里可以直接摸 scene / camera */
window.__DITAN__ = { scene, camera, renderer, THREE, pathCurve, SPOTS, controls };

requestAnimationFrame(tick);

