/* =========================================================================
   我与地坛 · Three.js r160
   ─────────────────────────────────────────────────────────────────────────
   世界坐标：X 东、Z 南（+Z 朝观者）、Y 上。方泽坛在原点。
   全部几何体由代码生成，没有外部模型 / 贴图依赖。
   ========================================================================= */

const $ = (s) => document.querySelector(s);
const statusEl = $('#veil-status');

/* ── 加载 Three.js：多个镜像依次尝试，任一可用即可 ───────────────────── */
const CDN_LIST = [
  'https://unpkg.com/three@0.160.0/build/three.module.js',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
  'https://fastly.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
  'https://esm.sh/three@0.160.0',
  'https://cdn.skypack.dev/three@0.160.0',
];

let THREE = null;
for (const url of CDN_LIST) {
  try {
    statusEl.textContent = `载入 Three.js r160 · ${new URL(url).host}`;
    THREE = await import(/* @vite-ignore */ url);
    break;
  } catch (e) {
    THREE = null;
  }
}
if (!THREE) {
  statusEl.className = 'veil-status err';
  statusEl.textContent = 'Three.js 下载失败：五个镜像都连不上。请检查网络后刷新，或把 three.module.js 放到本地服务器。';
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

/* ── 渲染器 / 场景 / 相机 ─────────────────────────────────────────────── */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, 1.6);
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xd8b28c, 0.0115);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 1400);
camera.position.set(34, 17, 56);

/* ── 轻量轨道控制（约 90 行，替代 OrbitControls） ────────────────────────
   左键拖拽环绕 / 滚轮推拉 / 右键或双指平移。每帧从相机实际位置反推球坐标，
   所以和"镜头飞行"共存时不会打架。 */
const _v1 = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _sph = new THREE.Spherical();

class OrbitLite {
  constructor(cam, dom) {
    this.camera = cam;
    this.dom = dom;
    this.target = new THREE.Vector3(0, 3.2, 0);
    this.enabled = true;
    this.enableDamping = true;
    this.damping = 11;          // 越大越跟手
    this.rotateSpeed = 0.62;
    this.panSpeed = 0.85;
    this.zoomSpeed = 0.85;
    this.minDistance = 3;
    this.maxDistance = 165;
    this.minPolarAngle = 0.12;
    this.maxPolarAngle = Math.PI * 0.495;
    this.dTheta = 0; this.dPhi = 0; this.zoomK = 1;
    this.panDelta = new THREE.Vector3();
    this.pointers = new Map();
    this.lastPinch = 0;
    this._bind();
  }

  _bind() {
    const el = this.dom;
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    // 绑在 window 上：从三维标注上起手也能拖动视角；
    // 但落在面板/卡片/按钮上的按下不接管，免得抢掉点击。
    window.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.target.closest && e.target.closest('#dock,#chapters,#card,#veil,#brand,.credit,#hint')) return;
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

/* 土地：干土 + 苔痕 + 碎石子 */
function earthTexture() {
  const c = cvs(512, 512), x = c.getContext('2d');
  x.fillStyle = '#a2957a';
  x.fillRect(0, 0, 512, 512);

  // 大块色斑
  for (let i = 0; i < 190; i++) {
    const px = rnd(0, 512), py = rnd(0, 512), r = rnd(14, 90);
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    const warm = R() > 0.45;
    g.addColorStop(0, warm ? 'rgba(150,130,96,.22)' : 'rgba(112,106,80,.20)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  // 苔藓
  for (let i = 0; i < 90; i++) {
    const px = rnd(0, 512), py = rnd(0, 512), r = rnd(8, 34);
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(96,108,74,.26)');
    g.addColorStop(1, 'rgba(96,108,74,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  // 砂砾
  for (let i = 0; i < 11000; i++) {
    const px = rnd(0, 512), py = rnd(0, 512), s = rnd(0.5, 1.7);
    x.fillStyle = R() > 0.5 ? `rgba(80,72,56,${rnd(0.05, 0.22)})` : `rgba(205,196,172,${rnd(0.05, 0.2)})`;
    x.fillRect(px, py, s, s);
  }
  return c;
}

/* 石板：错缝铺装 + 水渍 */
function stoneTexture() {
  const c = cvs(512, 512), x = c.getContext('2d');
  x.fillStyle = '#b3aa99';
  x.fillRect(0, 0, 512, 512);

  const rows = 8, rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 64;
    for (let b = -1; b < 5; b++) {
      const bx = b * 128 + off, by = r * rh;
      const v = rnd(-10, 10);
      x.fillStyle = `rgb(${176 + v},${168 + v},${151 + v})`;
      x.fillRect(bx + 1.5, by + 1.5, 128 - 3, rh - 3);
      // 板面斑驳
      for (let k = 0; k < 26; k++) {
        x.fillStyle = `rgba(${R() > 0.5 ? '96,88,72' : '210,202,182'},${rnd(0.02, 0.09)})`;
        x.beginPath();
        x.ellipse(bx + rnd(6, 122), by + rnd(4, rh - 4), rnd(3, 22), rnd(2, 9), rnd(0, 3), 0, 7);
        x.fill();
      }
    }
  }
  // 缝线
  x.strokeStyle = 'rgba(84,76,62,.34)';
  x.lineWidth = 2;
  for (let r = 0; r <= rows; r++) {
    x.beginPath(); x.moveTo(0, r * rh); x.lineTo(512, r * rh); x.stroke();
    const off = (r % 2) * 64;
    for (let b = -1; b < 5; b++) {
      x.beginPath(); x.moveTo(b * 128 + off, r * rh); x.lineTo(b * 128 + off, r * rh + rh); x.stroke();
    }
  }
  return c;
}

/* 朱红墙：褪色的红 + 剥落的白灰 + 竖向雨痕 */
function redWallTexture() {
  const c = cvs(512, 512), x = c.getContext('2d');
  x.fillStyle = '#9d4c3c';
  x.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 150; i++) {
    const px = rnd(0, 512), py = rnd(0, 512), r = rnd(10, 70);
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, R() > 0.5 ? 'rgba(124,60,46,.26)' : 'rgba(186,112,86,.20)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  // 雨痕（竖向）
  for (let i = 0; i < 120; i++) {
    const px = rnd(0, 512), h = rnd(20, 180), w = rnd(0.6, 2.6);
    x.fillStyle = `rgba(70,36,30,${rnd(0.03, 0.12)})`;
    x.fillRect(px, rnd(0, 512), w, h);
  }
  // 剥落
  for (let i = 0; i < 70; i++) {
    const px = rnd(0, 512), py = rnd(0, 512);
    x.fillStyle = `rgba(196,186,166,${rnd(0.05, 0.20)})`;
    x.beginPath();
    x.ellipse(px, py, rnd(2, 15), rnd(2, 9), rnd(0, 3), 0, 7);
    x.fill();
  }
  // 墙脚返潮
  const g = x.createLinearGradient(0, 340, 0, 512);
  g.addColorStop(0, 'rgba(60,48,40,0)');
  g.addColorStop(1, 'rgba(58,46,38,.34)');
  x.fillStyle = g;
  x.fillRect(0, 340, 512, 172);
  return c;
}

/* 灰砖（墙基） */
function brickTexture() {
  const c = cvs(256, 256), x = c.getContext('2d');
  x.fillStyle = '#7d766a';
  x.fillRect(0, 0, 256, 256);
  const bh = 32;
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 32;
    for (let b = -1; b < 5; b++) {
      const v = rnd(-12, 12);
      x.fillStyle = `rgb(${136 + v},${128 + v},${114 + v})`;
      x.fillRect(b * 64 + off + 1, r * bh + 1, 62, bh - 2);
    }
  }
  x.fillStyle = 'rgba(60,54,45,.18)';
  for (let i = 0; i < 300; i++) x.fillRect(rnd(0, 256), rnd(0, 256), rnd(0.5, 2), rnd(0.5, 2));
  return c;
}

/* 绿琉璃筒瓦 */
function tileTexture() {
  const c = cvs(256, 256), x = c.getContext('2d');
  x.fillStyle = '#39483f';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    const px = i * 16;
    const g = x.createLinearGradient(px, 0, px + 16, 0);
    g.addColorStop(0, '#2b372f');
    g.addColorStop(0.42, '#5d7563');
    g.addColorStop(0.6, '#485e4f');
    g.addColorStop(1, '#26312a');
    x.fillStyle = g;
    x.fillRect(px, 0, 16, 256);
  }
  for (let r = 0; r < 12; r++) {
    x.fillStyle = 'rgba(20,26,22,.35)';
    x.fillRect(0, r * 21, 256, 2);
  }
  return c;
}

/* 落叶 */
function leafTexture() {
  const c = cvs(64, 64), x = c.getContext('2d');
  x.clearRect(0, 0, 64, 64);
  const g = x.createLinearGradient(20, 8, 44, 56);
  g.addColorStop(0, '#c9a24f');
  g.addColorStop(0.55, '#a9762f');
  g.addColorStop(1, '#7d5220');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(32, 4);
  x.bezierCurveTo(54, 20, 50, 44, 32, 60);
  x.bezierCurveTo(14, 44, 10, 20, 32, 4);
  x.fill();
  x.strokeStyle = 'rgba(90,58,22,.55)';
  x.lineWidth = 1.4;
  x.beginPath(); x.moveTo(32, 8); x.lineTo(32, 58); x.stroke();
  return c;
}

/* 脚印（alpha） */
function footprintTexture() {
  const c = cvs(64, 96), x = c.getContext('2d');
  x.clearRect(0, 0, 64, 96);
  x.fillStyle = '#fff';
  // 掌
  x.beginPath();
  x.ellipse(32, 34, 17, 22, 0, 0, 7);
  x.fill();
  // 趾
  x.beginPath(); x.ellipse(20, 10, 5, 6.5, -0.4, 0, 7); x.fill();
  x.beginPath(); x.ellipse(30, 6, 4.6, 5.6, -0.15, 0, 7); x.fill();
  x.beginPath(); x.ellipse(39, 7, 4.4, 5.4, 0.15, 0, 7); x.fill();
  x.beginPath(); x.ellipse(47, 11, 4, 5, 0.4, 0, 7); x.fill();
  // 跟
  x.beginPath(); x.ellipse(32, 72, 12, 14, 0, 0, 7); x.fill();
  return c;
}

/* 软光点（尘埃 / 雪 / 萤火） */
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

const TEX = {
  earth: mkTex(earthTexture(), 26, 26),
  plaza: mkTex(stoneTexture(), 24, 24),
  stone: mkTex(stoneTexture(), 1, 1),
  red: mkTex(redWallTexture(), 1, 1),
  brick: mkTex(brickTexture(), 1, 1),
  tile: mkTex(tileTexture(), 1, 1),
  leaf: mkTex(leafTexture(), 1, 1),
  foot: mkTex(footprintTexture(), 1, 1),
  glow: mkTex(glowTexture(), 1, 1),
  blob: mkTex(blobTexture(), 1, 1),
};

/* ── 通用几何工具 ─────────────────────────────────────────────────────── */
function slab(w, h, d, segs = [1, 1, 1]) {
  return new THREE.BoxGeometry(w, h, d, segs[0], segs[1], segs[2]);
}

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

/* 合并几何体：统一转非索引，逐属性拼接（替代 BufferGeometryUtils） */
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

/* ── 材质 ─────────────────────────────────────────────────────────────── */
const MAT = {
  stone: new THREE.MeshStandardMaterial({ map: TEX.stone, color: 0xd9d3c2, roughness: 0.93, metalness: 0 }),
  stoneLight: new THREE.MeshStandardMaterial({ map: TEX.stone, color: 0xf2ecdd, roughness: 0.9, metalness: 0 }),
  plaza: new THREE.MeshStandardMaterial({ map: TEX.plaza, color: 0xdcd6c6, roughness: 0.95, metalness: 0 }),
  red: new THREE.MeshStandardMaterial({ map: TEX.red, color: 0xf7eee2, roughness: 0.97, metalness: 0 }),
  brick: new THREE.MeshStandardMaterial({ map: TEX.brick, color: 0xcfc9bb, roughness: 1, metalness: 0 }),
  tile: new THREE.MeshStandardMaterial({ map: TEX.tile, color: 0xb9c4b6, roughness: 0.62, metalness: 0.05 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 }),
  earth: new THREE.MeshStandardMaterial({ map: TEX.earth, color: 0xebe4d1, roughness: 1, metalness: 0 }),
  bark: new THREE.MeshLambertMaterial({ color: 0x4b4238, flatShading: true }),
  leaf: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
};

/* ── 天空穹顶 ─────────────────────────────────────────────────────────── */
const skyUniforms = {
  topColor: { value: new THREE.Color(0x6e6f86) },
  horColor: { value: new THREE.Color(0xefb173) },
  botColor: { value: new THREE.Color(0xa38d72) },
  sunColor: { value: new THREE.Color(0xffb066) },
  sunDir: { value: new THREE.Vector3(-0.72, 0.16, 0.42).normalize() },
  sunPower: { value: 1 },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(600, 48, 32),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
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
      uniform float sunPower;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horColor, topColor, pow(clamp(h,0.0,1.0), 0.55));
        col = mix(col, botColor, pow(clamp(-h,0.0,1.0), 0.45));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        col += sunColor * pow(s, 900.0) * 6.0 * sunPower;         // 日轮
        col += sunColor * pow(s, 12.0) * 0.30 * sunPower;         // 近日光晕
        col += sunColor * pow(s, 2.4) * 0.11 * sunPower;          // 大范围霞光
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
);
sky.frustumCulled = false;
scene.add(sky);

/* 星（只在夜里显形） */
const starGeo = new THREE.BufferGeometry();
{
  const N = 900, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = R() * Math.PI * 2, v = Math.acos(clamp(R() * 0.92, 0, 1));
    const r = 560;
    pos[i * 3] = Math.sin(v) * Math.cos(u) * r;
    pos[i * 3 + 1] = Math.cos(v) * r;
    pos[i * 3 + 2] = Math.sin(v) * Math.sin(u) * r;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
}
const starMat = new THREE.PointsMaterial({
  map: TEX.glow, size: 2.4, sizeAttenuation: false, transparent: true,
  opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: 0xdfe8ff,
});
const stars = new THREE.Points(starGeo, starMat);
stars.frustumCulled = false;
scene.add(stars);

/* ── 光照 ─────────────────────────────────────────────────────────────── */
const hemi = new THREE.HemisphereLight(0xc9d6e2, 0x6b5f4b, 0.55);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffb066, 2.4);
sun.position.set(-58, 22, 34);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -58;
sun.shadow.camera.right = 58;
sun.shadow.camera.top = 58;
sun.shadow.camera.bottom = -58;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 220;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.12;
// 场景是静态的：只在光照变化时重算阴影贴图
sun.shadow.autoUpdate = false;
sun.shadow.needsUpdate = true;
scene.add(sun);
scene.add(sun.target);

const rim = new THREE.DirectionalLight(0x9fb4c8, 0.35);
rim.position.set(46, 28, -52);
scene.add(rim);

const amb = new THREE.AmbientLight(0xffffff, 0.22);
scene.add(amb);

/* ── 地面 ─────────────────────────────────────────────────────────────── */
const ground = new THREE.Mesh(new THREE.PlaneGeometry(520, 520, 1, 1), MAT.earth);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

/* 壝墙内石板广场 */
const plazaSize = 70;
const plaza = new THREE.Mesh(new THREE.PlaneGeometry(plazaSize, plazaSize), MAT.plaza);
plaza.rotation.x = -Math.PI / 2;
plaza.position.y = 0.05;
plaza.receiveShadow = true;
scene.add(plaza);

/* ── 方泽坛（两层方台 + 四面踏跺） ───────────────────────────────────── */
const altarGroup = new THREE.Group();
{
  const bodyParts = [], topParts = [];
  const add = (arr, g, x, y, z, tile = 2.4) => { g.translate(x, y, z); arr.push(worldUV(g, tile)); };

  const T1 = 26, T2 = 18, H1 = 2.0, H2 = 1.6;
  const capH = 0.3;

  // 下层的墙身与白石压面
  add(bodyParts, slab(T1, H1 - capH, T1, [13, 1, 13]), 0, (H1 - capH) / 2, 0);
  add(topParts, slab(T1 + 0.46, capH, T1 + 0.46, [14, 1, 14]), 0, H1 - capH / 2, 0, 3.0);

  // 上层
  add(bodyParts, slab(T2, H2 - capH, T2, [9, 1, 9]), 0, H1 + (H2 - capH) / 2, 0);
  add(topParts, slab(T2 + 0.46, capH, T2 + 0.46, [10, 1, 10]), 0, H1 + H2 - capH / 2, 0, 3.0);

  // 四面踏跺
  const stair = (dir, z0, from, to, w, steps, run) => {
    const rise = (to - from) / steps;
    for (let i = 0; i < steps; i++) {
      const y = from + rise * (i + 0.5);
      const off = z0 + run * (steps - i) - run / 2;
      if (dir === 'z+' || dir === 'z-') {
        const g = slab(w, rise + 0.02, run, [3, 1, 1]);
        add(bodyParts, g, 0, y, dir === 'z+' ? off : -off);
      } else {
        const g = slab(run, rise + 0.02, w, [1, 1, 3]);
        add(bodyParts, g, dir === 'x+' ? off : -off, y, 0);
      }
    }
  };
  for (const d of ['z+', 'z-', 'x+', 'x-']) {
    stair(d, T1 / 2, 0, H1, 5.4, 7, 0.62);
    stair(d, T2 / 2, H1, H1 + H2, 4.4, 4, 0.52);
  }

  // 坛顶石座
  add(topParts, slab(1.6, 0.95, 1.6, [2, 1, 2]), 0, H1 + H2 + 0.47, 0, 1.6);
  add(topParts, slab(2.1, 0.18, 2.1, [2, 1, 2]), 0, H1 + H2 + 1.03, 0, 1.6);

  const body = new THREE.Mesh(mergeGeoms(bodyParts), MAT.stone);
  body.castShadow = true; body.receiveShadow = true;
  const top = new THREE.Mesh(mergeGeoms(topParts), MAT.stoneLight);
  top.castShadow = true; top.receiveShadow = true;
  altarGroup.add(body, top);
}
scene.add(altarGroup);

/* ── 墙体工具 ─────────────────────────────────────────────────────────── */
/**
 * 一道墙：红墙身 + 灰砖墙基 + 琉璃压顶。
 * ruinGap > 0 时，中部塌出一个缺口（顶边下坠、参差）。
 */
function wallPiece({ len, h, thick, ruin = false, seed = 1, gap = 0, coping = true, base = true }) {
  const g = new THREE.Group();
  const segs = Math.max(2, Math.round(len / 2));
  const body = slab(len, h, thick, [segs, 4, 1]);

  const pos = body.attributes.position;
  const rr = rng(seed);
  const baseY = base ? 0.55 : 0;
  const full = h - baseY;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = (y + h / 2) / h;
    if (t > 0.985) {
      let k = 1;
      if (ruin) {
        const d = Math.abs(x);
        if (gap > 0) {
          const half = gap * 0.5;
          // 缺口之内只剩墙脚，缺口之外 3.2 米内迅速回到全高 —— 断口才像"坍圮"
          k = d < half
            ? 0.045 + rr() * 0.05
            : clamp((d - half) / 3.2, 0.08, 1);
          if (d > half && d < half + 2.6) k *= 0.55 + rr() * 0.5;   // 断口处的碎齿
        } else {
          k = 0.75;
        }
        k *= 1 + Math.sin(x * 1.31 + seed) * 0.035 + (rr() - 0.5) * 0.05;
      }
      pos.setY(i, -h / 2 + baseY + full * clamp(k, 0.05, 1));
      pos.setZ(i, z + (rr() - 0.5) * (ruin ? 0.16 : 0.015));
    } else if (t > 0.5 && ruin) {
      // 缺口边缘的砖块参差
      const d = Math.abs(x);
      if (gap > 0 && d < gap * 0.5 + 1.2) {
        pos.setZ(i, z + (rr() - 0.5) * 0.2);
      }
    }
  }
  worldUV(body, 3.2);
  const bodyMesh = new THREE.Mesh(body, MAT.red);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  g.add(bodyMesh);

  if (base) {
    const bw = thick + 0.16;
    const baseG = worldUV(slab(len, baseY, bw, [segs, 1, 1]), 1.6);
    const baseMesh = new THREE.Mesh(baseG, MAT.brick);
    baseMesh.position.y = -h / 2 + baseY / 2;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    g.add(baseMesh);
  }
  if (coping) {
    const cap = new THREE.Mesh(
      worldUV(slab(len, 0.2, thick + 0.34, [segs, 1, 1]), 1.4),
      MAT.tile
    );
    cap.position.y = h / 2 - 0.05;
    cap.castShadow = true;
    g.add(cap);
  }
  return g;
}

/* ── 壝墙（内墙，四方各留门） ─────────────────────────────────────────── */
const WALL_R = 34;      // 半边长
const GATE_W = 9.4;     // 门洞宽
const wallSegLen = WALL_R - GATE_W / 2;

function addRingWall() {
  const grp = new THREE.Group();
  const h = 2.65, thick = 0.95;
  const mid = GATE_W / 2 + wallSegLen / 2;
  for (const s of [1, -1]) {
    // 南北墙
    let w = wallPiece({ len: wallSegLen, h, thick, seed: 11 + s, coping: true });
    w.position.set(s * mid, h / 2, WALL_R);
    grp.add(w);

    w = wallPiece({ len: wallSegLen, h, thick, seed: 21 + s, coping: true });
    w.position.set(s * mid, h / 2, -WALL_R);
    grp.add(w);

    // 东西墙
    w = wallPiece({ len: wallSegLen, h, thick, seed: 31 + s, coping: true });
    w.rotation.y = Math.PI / 2;
    w.position.set(WALL_R, h / 2, s * mid);
    grp.add(w);

    w = wallPiece({ len: wallSegLen, h, thick, seed: 41 + s, coping: true });
    w.rotation.y = Math.PI / 2;
    w.position.set(-WALL_R, h / 2, s * mid);
    grp.add(w);
  }
  return grp;
}
scene.add(addRingWall());

/* ── 棂星门（白石四柱 + 额枋） ─────────────────────────────────────────── */
function lingxingGate(rotY, x, z) {
  const g = new THREE.Group();
  const H = 4.55, tallOff = 4.15, shortOff = 1.5;
  const postW = 0.62;

  const post = (px, ph) => {
    const p = new THREE.Mesh(worldUV(slab(postW, ph, postW, [1, 3, 1]), 1.6), MAT.stoneLight);
    p.position.set(px, ph / 2, 0);
    p.castShadow = true; p.receiveShadow = true;
    g.add(p);
    const cap = new THREE.Mesh(worldUV(slab(postW + 0.16, 0.14, postW + 0.16), 1.2), MAT.stoneLight);
    cap.position.set(px, ph - 0.07, 0);
    cap.castShadow = true;
    g.add(cap);
  };
  post(-tallOff, H); post(tallOff, H);
  post(-shortOff, H * 0.62); post(shortOff, H * 0.62);

  // 额枋
  const beam = new THREE.Mesh(worldUV(slab(tallOff * 2 + 0.9, 0.52, 0.52, [6, 1, 1]), 1.5), MAT.stoneLight);
  beam.position.set(0, H - 0.2, 0);
  beam.castShadow = true;
  g.add(beam);

  // 门槛石
  const sill = new THREE.Mesh(worldUV(slab(tallOff * 2 + 1.6, 0.14, 1.1), 1.2), MAT.stoneLight);
  sill.position.set(0, 0.07, 0);
  sill.receiveShadow = true;
  g.add(sill);

  g.rotation.y = rotY;
  g.position.set(x, 0, z);
  return g;
}
{
  const g = new THREE.Group();
  g.add(lingxingGate(0, 0, WALL_R));
  g.add(lingxingGate(Math.PI, 0, -WALL_R));
  g.add(lingxingGate(Math.PI / 2, WALL_R, 0));
  g.add(lingxingGate(-Math.PI / 2, -WALL_R, 0));
  scene.add(g);
}

/* ── 高墙：一段完整的北墙 + 一段坍圮的西墙 ────────────────────────────── */
const RUIN = { x: -58, z: 1, gap: 9 };
{
  const g = new THREE.Group();

  // 西侧高墙（坍圮）
  const west = wallPiece({ len: 96, h: 5.8, thick: 1.35, ruin: true, gap: RUIN.gap, seed: 77, coping: false });
  west.rotation.y = Math.PI / 2;
  west.position.set(RUIN.x, 2.9, 0);
  g.add(west);

  // 北侧高墙
  const north = wallPiece({ len: 120, h: 5.4, thick: 1.3, ruin: false, seed: 88, coping: true });
  north.position.set(0, 2.7, -56);
  g.add(north);

  // 西墙的琉璃压顶：只在完好的两段上加，断口处断开
  const capLen = 48 - (RUIN.gap / 2 + 3.6);
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(worldUV(slab(capLen, 0.3, 1.35 + 0.42, [10, 1, 1]), 1.4), MAT.tile);
    cap.rotation.y = Math.PI / 2;
    cap.position.set(RUIN.x, 5.66, s * (RUIN.gap / 2 + 3.6 + capLen / 2));
    cap.castShadow = true;
    g.add(cap);
  }

  scene.add(g);
}

/* 塌落的砖石 */
{
  const brickGeo = worldUV(slab(0.92, 0.26, 0.44, [1, 1, 1]), 1.0);
  const N = 190;
  const inst = new THREE.InstancedMesh(brickGeo, MAT.brick, N);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const spread = 9;
    const z = RUIN.z + rnd(-spread, spread) * (0.35 + R() * 0.9);
    const dist = Math.pow(R(), 0.6) * 7.5;
    const x = RUIN.x + 0.6 + dist + rnd(-0.4, 0.4);
    p.set(x, 0.13 + R() * (1 - dist / 9) * 2.6, z);
    e.set(rnd(-0.5, 0.5), rnd(0, 6.28), rnd(-0.5, 0.5));
    q.setFromEuler(e);
    s.set(rnd(0.7, 1.15), rnd(0.7, 1.1), rnd(0.7, 1.2));
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
}

/* ── 殿堂（皇祇室，远处） ─────────────────────────────────────────────── */
function hall(x, z, w, d, h, rotY = 0) {
  const g = new THREE.Group();

  const plinth = new THREE.Mesh(worldUV(slab(w + 3.4, 0.75, d + 3.4, [6, 1, 6]), 2.2), MAT.stone);
  plinth.position.y = 0.375;
  plinth.castShadow = true; plinth.receiveShadow = true;
  g.add(plinth);

  const body = new THREE.Mesh(worldUV(slab(w, h, d, [5, 3, 3]), 3.0), MAT.red);
  body.position.y = 0.75 + h / 2;
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  // 屋顶：三角棱柱，脊沿 X
  const rh = h * 0.52;
  const shape = new THREE.Shape();
  shape.moveTo(-(d / 2 + 1.4), 0);
  shape.lineTo(0, rh);
  shape.lineTo(d / 2 + 1.4, 0);
  shape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: w + 3.0, bevelEnabled: false });
  roofGeo.translate(0, 0, -(w + 3.0) / 2);
  roofGeo.rotateY(Math.PI / 2);
  worldUV(roofGeo, 1.5);
  const roof = new THREE.Mesh(roofGeo, MAT.tile);
  roof.position.y = 0.75 + h;
  roof.castShadow = true; roof.receiveShadow = true;
  g.add(roof);

  // 门
  const door = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.42, h * 0.62), MAT.wood);
  door.position.set(0, 0.75 + h * 0.31, d / 2 + 0.03);
  g.add(door);

  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  return g;
}
scene.add(hall(0, -50, 17, 8.4, 4.6));

/* 一段残垣：园子西南角的断墙（"坍圮了一段段高墙"） */
{
  const g = wallPiece({ len: 22, h: 4.2, thick: 1.1, ruin: true, gap: 5, seed: 133, coping: false });
  g.rotation.y = -0.42;
  g.position.set(44, 2.1, 26);
  scene.add(g);
}
