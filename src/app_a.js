/* =========================================================================
   我与地坛 · 三维实体（真实形制版）  Three.js r160
   ─────────────────────────────────────────────────────────────────────────
   世界坐标：X 东、Z 南、Y 上。方泽坛坛心为原点。

   形制数据（据《地坛史略》王仲奋实测、北京市文物局公开资料）：
     方泽坛   北向，平面正方，二层
              上层边长 20.28m，高 1.28m；下层边长 35.2m，高 1.25m
              上下各八级踏跺，下层踏跺宽 3.8m，上层 3.4m
              坛面墁艾叶青石，侧面贴黄琉璃面砖
     泽渠     外缘方 39.66m，宽 2.3m，深 2.7m，西南有白石龙头
     内壝墙   边长 86m，高 1.9m，厚 0.63m
     外壝墙   边长 133m，高 2.6m，厚 0.76m，均七样黄琉璃瓦顶、丹红墙身
     棂星门   北面内外壝各六柱三间，东西南三面各两柱一间，汉白玉
     望灯杆   内外壝东北角，高约 34m
     内坛墙   周长 1816m（边长约 454m），四天门
     外坛墙   周长 2560m（边长 640m），仅西面辟门，外有牌楼
   全部几何体由代码生成，不依赖外部模型与贴图。
   ========================================================================= */

const $ = (s) => document.querySelector(s);
const statusEl = $('#veil-status');

/* ── 加载 Three.js：优先本地文件，其次多个镜像 ─────────────────────────── */
const CDN_LIST = [
  './three.module.js',
  'https://unpkg.com/three@0.160.0/build/three.module.js',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
  'https://fastly.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
  'https://esm.sh/three@0.160.0',
  'https://cdn.skypack.dev/three@0.160.0',
];

let THREE = null;
for (const url of CDN_LIST) {
  try {
    statusEl.textContent = url.startsWith('./') ? '载入 Three.js r160 · 本地' : `载入 Three.js r160 · ${new URL(url).host}`;
    THREE = await import(/* @vite-ignore */ url);
    break;
  } catch (e) {
    THREE = null;
  }
}
if (!THREE) {
  statusEl.className = 'veil-status err';
  statusEl.textContent = 'Three.js 加载失败：本地文件与五个镜像都不可用。请确认 three.module.js 与本页放在同一目录。';
  throw new Error('three.js load failed');
}

/* ── 小工具 ───────────────────────────────────────────────────────────── */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = rng(20261203);
const rnd = (a = 0, b = 1) => a + (b - a) * R();

const FONT_SONG = '"Songti SC","STSong","SimSun","Noto Serif CJK SC","Source Han Serif SC",serif';
const FONT_KAI = '"Kaiti SC","KaiTi","STKaiti","SimSun","Noto Serif CJK SC",serif';

/* ── 渲染器 / 场景 / 相机 ─────────────────────────────────────────────── */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const QS = new URLSearchParams(location.search);
const DPR = QS.has('sd') ? 1 : Math.min(window.devicePixelRatio || 1, 1.6);
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;

const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xdccbb0, 0.00082);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.2, 2200);
camera.position.set(90, 70, 170);

/* ── 轻量轨道控制 ─────────────────────────────────────────────────────── */
const _v1 = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _sph = new THREE.Spherical();

class OrbitLite {
  constructor(cam, dom) {
    this.camera = cam;
    this.dom = dom;
    this.target = new THREE.Vector3(0, 4, 0);
    this.enabled = true;
    this.enableDamping = true;
    this.damping = 11;
    this.rotateSpeed = 0.62;
    this.panSpeed = 0.9;
    this.zoomSpeed = 0.9;
    this.minDistance = 4;
    this.maxDistance = 720;
    this.minPolarAngle = 0.10;
    this.maxPolarAngle = Math.PI * 0.497;
    this.dTheta = 0; this.dPhi = 0; this.zoomK = 1;
    this.panDelta = new THREE.Vector3();
    this.pointers = new Map();
    this.lastPinch = 0;
    this._bind();
  }

  _bind() {
    const el = this.dom;
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.target.closest && e.target.closest('#dock,#chapters,#card,#veil,#brand,.credit,#hint,#index')) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2) this.lastPinch = this._pinchDist();
    });

    window.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p || !this.enabled) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;

      if (this.pointers.size === 1) {
        if (e.buttons === 2 || e.shiftKey) this._pan(dx, dy);
        else {
          const h = el.clientHeight || 1;
          this.dTheta -= (dx / h) * Math.PI * 2 * this.rotateSpeed * 0.42;
          this.dPhi -= (dy / h) * Math.PI * 2 * this.rotateSpeed * 0.42;
        }
      } else if (this.pointers.size === 2) {
        const d = this._pinchDist();
        if (this.lastPinch > 0) this.zoomK *= d / this.lastPinch;
        this.lastPinch = d;
        this._pan(dx * 0.5, dy * 0.5);
      }
    });

    const up = (e) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.lastPinch = 0;
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', () => this.pointers.clear());

    el.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      const k = Math.exp(clamp(e.deltaY, -120, 120) * 0.0011 * this.zoomSpeed);
      this.zoomK *= k;
    }, { passive: false });
  }

  _pinchDist() {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  _pan(dx, dy) {
    const h = this.dom.clientHeight || 1;
    const dist = this.camera.position.distanceTo(this.target);
    const k = (2 * dist * Math.tan((this.camera.fov * Math.PI) / 360)) / h * this.panSpeed;
    _right.setFromMatrixColumn(this.camera.matrix, 0);
    _up.setFromMatrixColumn(this.camera.matrix, 1);
    this.panDelta.addScaledVector(_right, -dx * k).addScaledVector(_up, dy * k);
  }

  update(dt = 0.016) {
    const f = this.enableDamping ? 1 - Math.exp(-this.damping * dt) : 1;
    _v1.copy(this.camera.position).sub(this.target);
    _sph.setFromVector3(_v1);

    _sph.theta += this.dTheta * f;
    _sph.phi = clamp(_sph.phi + this.dPhi * f, this.minPolarAngle, this.maxPolarAngle);
    _sph.radius = clamp(_sph.radius * (1 + (this.zoomK - 1) * f), this.minDistance, this.maxDistance);

    this.dTheta *= 1 - f;
    this.dPhi *= 1 - f;
    this.zoomK = 1 + (this.zoomK - 1) * (1 - f);

    this.target.addScaledVector(this.panDelta, f);
    this.panDelta.multiplyScalar(1 - f);

    _v1.setFromSpherical(_sph);
    this.camera.position.copy(this.target).add(_v1);
    this.camera.lookAt(this.target);
  }
}

const controls = new OrbitLite(camera, renderer.domElement);

/* ── 程序化贴图 ───────────────────────────────────────────────────────── */
function cvs(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function mkTex(canvasEl, rx = 1, ry = 1, srgb = true) {
  const t = new THREE.CanvasTexture(canvasEl);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = MAX_ANISO;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function noiseFill(x, w, h, count, colors, maxR) {
  for (let i = 0; i < count; i++) {
    x.fillStyle = colors[(Math.random() * colors.length) | 0];
    x.beginPath();
    x.ellipse(Math.random() * w, Math.random() * h, Math.random() * maxR, Math.random() * maxR, 0, 0, 7);
    x.fill();
  }
}

/* 土地：干土 + 苔痕 + 碎石子 */
function earthTexture() {
  const c = cvs(512, 512), x = c.getContext('2d');
  x.fillStyle = '#9d9077';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 190; i++) {
    const px = rnd(0, 512), py = rnd(0, 512), r = rnd(14, 90);
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, R() > 0.45 ? 'rgba(150,130,96,.24)' : 'rgba(110,104,78,.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 90; i++) {
    const px = rnd(0, 512), py = rnd(0, 512), r = rnd(8, 34);
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(92,104,72,.26)');
    g.addColorStop(1, 'rgba(92,104,72,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 11000; i++) {
    const px = rnd(0, 512), py = rnd(0, 512), s = rnd(0.5, 1.7);
    x.fillStyle = R() > 0.5 ? `rgba(78,70,54,${rnd(0.05, 0.2)})` : `rgba(206,196,170,${rnd(0.05, 0.2)})`;
    x.fillRect(px, py, s, s);
  }
  return c;
}

/* 艾叶青石：细密的青灰，坛面用 */
function eiyeTexture() {
  const c = cvs(256, 256), x = c.getContext('2d');
  x.fillStyle = '#a8a89b';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = R() > 0.5 ? `rgba(120,122,112,${rnd(0.05, 0.2)})` : `rgba(210,210,198,${rnd(0.05, 0.18)})`;
    x.fillRect(rnd(0, 256), rnd(0, 256), rnd(0.6, 2.4), rnd(0.6, 2.4));
  }
  // 石缝
  x.strokeStyle = 'rgba(96,98,90,.4)';
  x.lineWidth = 2;
  x.strokeRect(1, 1, 254, 254);
  return c;
}

/* 城砖墁地 */
function pavingTexture() {
  const c = cvs(512, 512), x = c.getContext('2d');
  x.fillStyle = '#8a8478';
  x.fillRect(0, 0, 512, 512);
  const rows = 8, rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 64;
    for (let b = -1; b < 5; b++) {
      const bx = b * 128 + off, by = r * rh;
      const v = rnd(-10, 10);
      x.fillStyle = `rgb(${196 + v},${189 + v},${170 + v})`;
      x.fillRect(bx + 2, by + 2, 124, rh - 4);
      for (let k = 0; k < 22; k++) {
        x.fillStyle = `rgba(${R() > 0.5 ? '88,82,68' : '206,198,178'},${rnd(0.02, 0.08)})`;
        x.beginPath();
        x.ellipse(bx + rnd(6, 122), by + rnd(4, rh - 4), rnd(3, 20), rnd(2, 8), rnd(0, 3), 0, 7);
        x.fill();
      }
    }
  }
  x.strokeStyle = 'rgba(58,54,44,.55)';
  x.lineWidth = 3;
  for (let r = 0; r <= rows; r++) {
    x.beginPath(); x.moveTo(0, r * rh); x.lineTo(512, r * rh); x.stroke();
    const off = (r % 2) * 64;
    for (let b = -1; b < 5; b++) {
      x.beginPath(); x.moveTo(b * 128 + off, r * rh); x.lineTo(b * 128 + off, r * rh + rh); x.stroke();
    }
  }
  return c;
}

/* 汉白玉：白里透一点米黄，带细纹 */
function marbleTexture() {
  const c = cvs(256, 256), x = c.getContext('2d');
  x.fillStyle = '#e6e1d4';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    x.strokeStyle = `rgba(${R() > 0.5 ? '170,166,152' : '250,248,240'},${rnd(0.05, 0.16)})`;
    x.lineWidth = rnd(0.4, 1.6);
    x.beginPath();
    let px = rnd(0, 256), py = rnd(0, 256);
    x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { px += rnd(-52, 52); py += rnd(-52, 52); x.lineTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < 1400; i++) {
    x.fillStyle = `rgba(150,146,132,${rnd(0.02, 0.08)})`;
    x.fillRect(rnd(0, 256), rnd(0, 256), rnd(0.5, 1.8), rnd(0.5, 1.8));
  }
  return c;
}

/* 丹红墙：褪色的红 + 剥落的白灰 + 竖向雨痕 */
function redWallTexture() {
  const c = cvs(512, 512), x = c.getContext('2d');
  x.fillStyle = '#9a4b3b';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 150; i++) {
    const px = rnd(0, 512), py = rnd(0, 512), r = rnd(10, 70);
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, R() > 0.5 ? 'rgba(122,58,44,.26)' : 'rgba(186,112,86,.20)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 120; i++) {
    x.fillStyle = `rgba(68,34,28,${rnd(0.03, 0.11)})`;
    x.fillRect(rnd(0, 512), rnd(0, 512), rnd(0.6, 2.6), rnd(20, 180));
  }
  for (let i = 0; i < 70; i++) {
    x.fillStyle = `rgba(196,186,166,${rnd(0.04, 0.16)})`;
    x.beginPath();
    x.ellipse(rnd(0, 512), rnd(0, 512), rnd(2, 15), rnd(2, 9), rnd(0, 3), 0, 7);
    x.fill();
  }
  const g = x.createLinearGradient(0, 350, 0, 512);
  g.addColorStop(0, 'rgba(58,46,38,0)');
  g.addColorStop(1, 'rgba(58,46,38,.32)');
  x.fillStyle = g;
  x.fillRect(0, 350, 512, 162);
  return c;
}

/* 城砖：地坛坛墙内外包砌的城墙砖 48×24×12 */
function brickTexture() {
  const c = cvs(256, 256), x = c.getContext('2d');
  x.fillStyle = '#8a8478';
  x.fillRect(0, 0, 256, 256);
  const bh = 32;
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 32;
    for (let b = -1; b < 5; b++) {
      const v = rnd(-12, 12);
      x.fillStyle = `rgb(${152 + v},${146 + v},${134 + v})`;
      x.fillRect(b * 64 + off + 1, r * bh + 1, 62, bh - 2);
    }
  }
  x.fillStyle = 'rgba(56,50,42,.16)';
  for (let i = 0; i < 320; i++) x.fillRect(rnd(0, 256), rnd(0, 256), rnd(0.5, 2), rnd(0.5, 2));
  return c;
}

/* 琉璃：八垄筒瓦 + 四道横缝，远看是瓦，近看是琉璃砖 */
function glazeTexture(tint) {
  const c = cvs(256, 256), x = c.getContext('2d');
  const deep = tint === 'yellow' ? '#7d5718' : '#25382d';
  const lit = tint === 'yellow' ? '#f4cb63' : '#79a884';
  const mid = tint === 'yellow' ? '#d5a233' : '#4f7859';
  x.fillStyle = deep;
  x.fillRect(0, 0, 256, 256);

  const N = 8, w = 256 / N;
  for (let i = 0; i < N; i++) {
    const px = i * w;
    const g = x.createLinearGradient(px, 0, px + w, 0);
    g.addColorStop(0, deep);
    g.addColorStop(0.34, lit);
    g.addColorStop(0.62, mid);
    g.addColorStop(1, '#221a10');
    x.fillStyle = g;
    x.fillRect(px, 0, w, 256);
    // 垄背的一道高光
    x.fillStyle = 'rgba(255,240,200,.18)';
    x.fillRect(px + w * 0.36, 0, 1.6, 256);
  }
  // 四道横缝
  for (let r = 1; r < 4; r++) {
    x.fillStyle = 'rgba(26,18,10,.34)';
    x.fillRect(0, (256 / 4) * r - 1.5, 256, 3);
    x.fillStyle = 'rgba(255,244,214,.10)';
    x.fillRect(0, (256 / 4) * r + 1.5, 256, 1.2);
  }
  return c;
}

/* 琉璃砖墙面：横砖层、错缝砌、砖面带釉光。
   坛壁是砖砌的，不是瓦；只有屋顶才用筒瓦垄。 */
function glazedBrickTexture(tint) {
  const c = cvs(256, 256), x = c.getContext('2d');
  const deep = tint === 'yellow' ? '#6b4a14' : '#1e2f25';
  const mid  = tint === 'yellow' ? '#c5962b' : '#42684d';
  const lit  = tint === 'yellow' ? '#f7d477' : '#93bd9a';
  x.fillStyle = deep;
  x.fillRect(0, 0, 256, 256);

  const COLS = 4, ROWS = 8;
  const bw = 256 / COLS, bh = 256 / ROWS;
  for (let r = 0; r < ROWS; r++) {
    const off = (r % 2) * bw * 0.5;
    for (let i = -1; i <= COLS; i++) {
      const bx = i * bw + off, by = r * bh;
      const g = x.createLinearGradient(bx, by, bx + bw * 0.6, by + bh);
      g.addColorStop(0, lit);
      g.addColorStop(0.44, mid);
      g.addColorStop(1, deep);
      x.fillStyle = g;
      x.fillRect(bx + 1.2, by + 1.4, bw - 2.4, bh - 2.8);
      x.fillStyle = 'rgba(255,246,214,.15)';
      x.fillRect(bx + 2, by + 2, bw - 4, Math.max(1, bh * 0.15));
      x.fillStyle = 'rgba(28,18,8,.20)';
      x.fillRect(bx + 1.2, by + bh - 2.6, bw - 2.4, 1.4);
    }
  }
  // 釉面不均：几处淡淡的深浅斑
  for (let i = 0; i < 70; i++) {
    x.fillStyle = `rgba(${R() > 0.5 ? '0,0,0' : '255,240,200'},${rnd(0.01, 0.045)})`;
    x.fillRect(rnd(0, 256), rnd(0, 256), rnd(8, 56), rnd(4, 20));
  }
  return c;
}

/* 灰布瓦（内坛墙、外坛墙） */
function greyTileTexture() {
  const c = cvs(256, 256), x = c.getContext('2d');
  x.fillStyle = '#4a4d4a';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    const px = i * 16;
    const g = x.createLinearGradient(px, 0, px + 16, 0);
    g.addColorStop(0, '#33352f');
    g.addColorStop(0.42, '#6e716b');
    g.addColorStop(0.62, '#54574f');
    g.addColorStop(1, '#2a2c27');
    x.fillStyle = g;
    x.fillRect(px, 0, 16, 256);
  }
  for (let r = 0; r < 12; r++) {
    x.fillStyle = 'rgba(18,20,16,.36)';
    x.fillRect(0, r * 21, 256, 2);
  }
  return c;
}

/* 木：朱红门窗、梁枋 */
function woodTexture() {
  const c = cvs(256, 256), x = c.getContext('2d');
  x.fillStyle = '#8d3524';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    x.strokeStyle = `rgba(${R() > 0.5 ? '104,38,26' : '170,80,54'},${rnd(0.06, 0.2)})`;
    x.lineWidth = rnd(0.5, 2.2);
    x.beginPath();
    x.moveTo(0, rnd(0, 256));
    x.bezierCurveTo(80, rnd(0, 256), 170, rnd(0, 256), 256, rnd(0, 256));
    x.stroke();
  }
  return c;
}

/* 树皮 */
function barkTexture(base = '#4a4137', hi = '110,98,82') {
  const c = cvs(128, 256), x = c.getContext('2d');
  x.fillStyle = base;
  x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 190; i++) {
    x.strokeStyle = `rgba(${R() > 0.5 ? '32,28,22' : hi},${rnd(0.08, 0.3)})`;
    x.lineWidth = rnd(1, 4);
    x.beginPath();
    const px = rnd(0, 128);
    x.moveTo(px, 0);
    x.bezierCurveTo(px + rnd(-14, 14), 80, px + rnd(-14, 14), 170, px + rnd(-10, 10), 256);
    x.stroke();
  }
  return c;
}

/* 软光点 */
function glowTexture() {
  const c = cvs(64, 64), x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,.62)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return c;
}

/* 树的接地阴影 */
function blobTexture() {
  const c = cvs(128, 128), x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,.55)');
  g.addColorStop(0.5, 'rgba(0,0,0,.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return c;
}

/* 脚印（alpha） */
function footprintTexture() {
  const c = cvs(64, 96), x = c.getContext('2d');
  x.clearRect(0, 0, 64, 96);
  x.fillStyle = '#fff';
  x.beginPath(); x.ellipse(32, 34, 17, 22, 0, 0, 7); x.fill();
  x.beginPath(); x.ellipse(20, 10, 5, 6.5, -0.4, 0, 7); x.fill();
  x.beginPath(); x.ellipse(30, 6, 4.6, 5.6, -0.15, 0, 7); x.fill();
  x.beginPath(); x.ellipse(39, 7, 4.4, 5.4, 0.15, 0, 7); x.fill();
  x.beginPath(); x.ellipse(47, 11, 4, 5, 0.4, 0, 7); x.fill();
  x.beginPath(); x.ellipse(32, 72, 12, 14, 0, 0, 7); x.fill();
  return c;
}

/* 树冠贴片（远景林带用） */
function canopyTexture(tint) {
  const c = cvs(128, 128), x = c.getContext('2d');
  x.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 150; i++) {
    const px = 64 + rnd(-40, 40), py = 64 + rnd(-46, 46);
    const r = rnd(6, 22);
    x.fillStyle = tint === 'gold'
      ? `rgba(${210 + rnd(-26, 30) | 0},${168 + rnd(-30, 26) | 0},${68 + rnd(-24, 30) | 0},.62)`
      : `rgba(${46 + rnd(-14, 26) | 0},${60 + rnd(-14, 26) | 0},${38 + rnd(-12, 20) | 0},.62)`;
    x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  return c;
}

const TEX = {
  earth: mkTex(earthTexture(), 0.05, 0.05),
  eiye: mkTex(eiyeTexture(), 1, 1),
  paving: mkTex(pavingTexture(), 1, 1),
  marble: mkTex(marbleTexture(), 1, 1),
  red: mkTex(redWallTexture(), 1, 1),
  brick: mkTex(brickTexture(), 1, 1),
  yellow: mkTex(glazeTexture('yellow'), 1, 1),
  glazedY: mkTex(glazedBrickTexture('yellow'), 1, 1),
  green: mkTex(glazeTexture('green'), 1, 1),
  glazedG: mkTex(glazedBrickTexture('green'), 1, 1),
  grey: mkTex(greyTileTexture(), 1, 1),
  wood: mkTex(woodTexture(), 1, 1),
  bark: mkTex(barkTexture(), 1, 4),
  barkGold: mkTex(barkTexture('#7b6b5a', '186,166,140'), 1, 4),
  glow: mkTex(glowTexture(), 1, 1),
  blob: mkTex(blobTexture(), 1, 1),
  foot: mkTex(footprintTexture(), 1, 1),
  cypressFar: mkTex(canopyTexture('dark'), 1, 1),
  ginkgoFar: mkTex(canopyTexture('gold'), 1, 1),
};

/* ── 通用几何工具 ─────────────────────────────────────────────────────── */
/* 按法线方向做世界尺度 UV，保证石块尺寸一致、不拉伸 */
function worldUV(geo, tile = 2.4) {
  geo.computeVertexNormals();
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    let u, v;
    if (ny >= nx && ny >= nz) { u = pos.getX(i); v = pos.getZ(i); }
    else if (nx >= nz) { u = pos.getZ(i); v = pos.getY(i); }
    else { u = pos.getX(i); v = pos.getY(i); }
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/* 合并几何体：统一转非索引，逐属性拼接 */
function mergeGeoms(list) {
  const geos = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const keys = ['position', 'normal', 'uv', 'color'].filter((k) => geos.every((g) => g.attributes[k]));
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const k of keys) {
    const size = geos[0].attributes[k].itemSize;
    const arr = new Float32Array(total * size);
    let off = 0;
    for (const g of geos) {
      arr.set(g.attributes[k].array, off);
      off += g.attributes[k].array.length;
    }
    out.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

const slab = (w, h, d, segs = [1, 1, 1]) => new THREE.BoxGeometry(w, h, d, segs[0], segs[1], segs[2]);

/* 把一个几何体按世界坐标平移后登记到合批数组 */
function push(list, g, x, y, z, tile = 2.4) {
  g.translate(x, y, z);
  list.push(worldUV(g, tile));
}

/* ── 材质 ─────────────────────────────────────────────────────────────── */
const MAT = {
  earth: new THREE.MeshStandardMaterial({ map: TEX.earth, color: 0xcabfa6, roughness: 1, metalness: 0 }),
  eiye: new THREE.MeshStandardMaterial({ map: TEX.eiye, color: 0xcfd0c6, roughness: 0.9, metalness: 0 }),
  paving: new THREE.MeshStandardMaterial({ map: TEX.paving, color: 0xe2dac6, roughness: 0.95, metalness: 0 }),
  marble: new THREE.MeshStandardMaterial({ map: TEX.marble, color: 0xe6e1d2, roughness: 0.84, metalness: 0 }),
  marbleDim: new THREE.MeshStandardMaterial({ map: TEX.marble, color: 0xcbc5b3, roughness: 0.9, metalness: 0 }),
  red: new THREE.MeshStandardMaterial({ map: TEX.red, color: 0xf6ece0, roughness: 0.96, metalness: 0 }),
  brick: new THREE.MeshStandardMaterial({ map: TEX.brick, color: 0xcdc7b9, roughness: 1, metalness: 0 }),
  yellow: new THREE.MeshStandardMaterial({ map: TEX.yellow, color: 0xf0d9a8, roughness: 0.54, metalness: 0.06 }),
  glazedWall: new THREE.MeshStandardMaterial({ map: TEX.glazedY, color: 0xf4e4b8, roughness: 0.44, metalness: 0.07 }),
  glazedWallG: new THREE.MeshStandardMaterial({ map: TEX.glazedG, color: 0xdfeade, roughness: 0.46, metalness: 0.06 }),
  green: new THREE.MeshStandardMaterial({ map: TEX.green, color: 0xb9ccb6, roughness: 0.56, metalness: 0.05 }),
  grey: new THREE.MeshStandardMaterial({ map: TEX.grey, color: 0xc8c9c2, roughness: 0.72, metalness: 0.04 }),
  wood: new THREE.MeshStandardMaterial({ map: TEX.wood, color: 0xc9a094, roughness: 0.82, metalness: 0 }),
  darkWood: new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 }),
  board: new THREE.MeshStandardMaterial({ map: TEX.wood, color: 0x9d8a66, roughness: 0.80, metalness: 0 }),
  bark: new THREE.MeshLambertMaterial({ map: TEX.bark, color: 0xd8c9b4 }),
  barkGold: new THREE.MeshLambertMaterial({ map: TEX.barkGold, color: 0xc9b89f }),
  leaf: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  leafSoft: new THREE.MeshLambertMaterial({ vertexColors: true }),
  bronze: new THREE.MeshStandardMaterial({ color: 0x4e6b52, roughness: 0.62, metalness: 0.55 }),
};

/* ── 天空穹顶（单一固定天光，不分时辰） ───────────────────────────────── */
const SKY_U = {
  topColor: { value: new THREE.Color(0x5c7f9d) },
  horColor: { value: new THREE.Color(0xeed3a6) },
  botColor: { value: new THREE.Color(0x9c8869) },
  sunColor: { value: new THREE.Color(0xffc98b) },
  sunDir: { value: new THREE.Vector3(-0.78, 0.40, 0.30).normalize() },
};

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 48, 32),
  new THREE.ShaderMaterial({
    uniforms: SKY_U,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){
        vDir = (modelMatrix * vec4(position,1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 topColor, horColor, botColor, sunColor, sunDir;
      varying vec3 vDir;

      /* 值噪声 + 四层叠加，用来做一层很淡的高云 */
      float hash13(vec3 p){
        return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      }
      float vnoise(vec3 p){
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x),
                      mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y);
        float b = mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
                      mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y);
        return mix(a, b, f.z);
      }
      float fbm(vec3 p){
        float v = 0.0, a = 0.54;
        for (int i = 0; i < 4; i++) { v += a * vnoise(p); p *= 2.07; a *= 0.5; }
        return v;
      }

      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horColor, topColor, pow(clamp(h,0.0,1.0), 0.62));
        col = mix(col, botColor, pow(clamp(-h,0.0,1.0), 0.42));

        /* 云层：把视线投到一层云平面上取样，越靠地平线越薄 */
        if (h > 0.004) {
          vec2 cp = d.xz / (h + 0.16) * 0.95;
          float c = fbm(vec3(cp * 1.15, 0.0));
          c = smoothstep(0.50, 0.88, c);
          float band = smoothstep(0.01, 0.26, h) * (0.55 + 0.45 * smoothstep(0.05, 0.55, h));
          vec3 cloudLit = mix(vec3(0.90, 0.85, 0.78), vec3(1.0, 0.98, 0.93), c);
          col = mix(col, cloudLit, c * band * 0.62);
        }

        float s = max(dot(d, normalize(sunDir)), 0.0);
        col += sunColor * pow(s, 1400.0) * 3.2;      // 日轮
        col += sunColor * pow(s, 14.0) * 0.22;       // 近日光晕
        col += sunColor * pow(s, 2.6) * 0.08;        // 大范围霞光
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
);
sky.frustumCulled = false;
scene.add(sky);

/* ── 光照：一套固定的斜阳 ─────────────────────────────────────────────── */
const hemi = new THREE.HemisphereLight(0xa9c4d6, 0x6a5c45, 0.46);
scene.add(hemi);

const SUN_DIR = new THREE.Vector3(-0.78, 0.40, 0.30).normalize();
const sun = new THREE.DirectionalLight(0xffc98f, 3.15);
sun.position.copy(SUN_DIR).multiplyScalar(320);
sun.castShadow = true;
const SD = QS.has('sd') ? Math.max(512, +QS.get('sd')) : 4096;
sun.shadow.mapSize.set(SD, SD);
sun.shadow.camera.left = -168;
sun.shadow.camera.right = 168;
sun.shadow.camera.top = 168;
sun.shadow.camera.bottom = -168;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 760;
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.035;
sun.shadow.autoUpdate = true;      // 前几帧烘一次，之后关掉
scene.add(sun);
scene.add(sun.target);

/* 补光：太阳在西，从东南看坛子时正面全是暗部。
   这盏放在东南上方，只提暗部、不夺主光，琉璃砖才看得清。 */
const rim = new THREE.DirectionalLight(0xffd9ae, 0.46);
rim.position.set(150, 96, 168);
scene.add(rim);

/* 冷色反侧微光，给暗部一点空气色，避免死黑 */
const fill = new THREE.DirectionalLight(0x9db6cc, 0.16);
fill.position.set(-170, 80, -150);
scene.add(fill);

const amb = new THREE.AmbientLight(0xfff2e0, 0.10);
scene.add(amb);

/* ── 地面 ─────────────────────────────────────────────────────────────────
   泽渠要往下挖 2.7m，所以地面必须给坛子留一个方孔，否则会像一层盖子把渠封住。 */
{
  const G = 900;                 // 地面半边长
  const HOLE = 19.96;            // 泽渠外缘（39.66/2 取整）
  const shp = new THREE.Shape();
  shp.moveTo(-G, -G); shp.lineTo(G, -G); shp.lineTo(G, G); shp.lineTo(-G, G); shp.closePath();
  const hp = new THREE.Path();
  hp.moveTo(-HOLE, -HOLE); hp.lineTo(-HOLE, HOLE); hp.lineTo(HOLE, HOLE); hp.lineTo(HOLE, -HOLE); hp.closePath();
  shp.holes.push(hp);
  const geo = new THREE.ShapeGeometry(shp, 1);
  geo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(geo, MAT.earth);
  ground.receiveShadow = true;
  scene.add(ground);
}
