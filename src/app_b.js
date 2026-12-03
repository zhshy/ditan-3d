/* =========================================================================
   植被 / 道路 / 足迹 / 天气
   ========================================================================= */

/* ── 园路：绕坛一圈的土路 ─────────────────────────────────────────────── */
const pathPts = [];
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2;
  const r = 40.5 + Math.sin(a * 3 + 0.9) * 3.4 + Math.cos(a * 5 + 0.4) * 1.6;
  pathPts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
}
const pathCurve = new THREE.CatmullRomCurve3(pathPts, true, 'catmullrom', 0.5);

/* 采样，用于碰撞判断 */
const PATH_N = 420;
const pathSamples = [];
for (let i = 0; i < PATH_N; i++) pathSamples.push(pathCurve.getPointAt(i / PATH_N));

function distToPath(x, z) {
  let best = 1e9;
  for (let i = 0; i < PATH_N; i += 2) {
    const p = pathSamples[i];
    const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/* 土路贴图：中间实、两边虚 */
function roadTexture() {
  const c = cvs(256, 256), x = c.getContext('2d');
  x.clearRect(0, 0, 256, 256);
  x.fillStyle = '#b6a68a';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    x.fillStyle = R() > 0.5 ? `rgba(74,64,46,${rnd(0.03, 0.13)})` : `rgba(214,202,172,${rnd(0.04, 0.14)})`;
    x.beginPath();
    x.ellipse(rnd(0, 256), rnd(0, 256), rnd(2, 26), rnd(2, 18), rnd(0, 3), 0, 7);
    x.fill();
  }
  // 两道车辙
  for (const cx of [88, 168]) {
    const g = x.createLinearGradient(cx - 16, 0, cx + 16, 0);
    g.addColorStop(0, 'rgba(70,58,40,0)');
    g.addColorStop(0.5, 'rgba(70,58,40,.42)');
    g.addColorStop(1, 'rgba(70,58,40,0)');
    x.fillStyle = g;
    x.fillRect(cx - 16, 0, 32, 256);
  }
  // 边缘羽化
  x.globalCompositeOperation = 'destination-in';
  const g2 = x.createLinearGradient(0, 0, 256, 0);
  g2.addColorStop(0, 'rgba(0,0,0,0)');
  g2.addColorStop(0.14, 'rgba(0,0,0,1)');
  g2.addColorStop(0.86, 'rgba(0,0,0,1)');
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g2;
  x.fillRect(0, 0, 256, 256);
  return c;
}
const roadTex = mkTex(roadTexture(), 1, 74);
const roadMat = new THREE.MeshStandardMaterial({
  map: roadTex, color: 0xcfc4a8, roughness: 1, transparent: true,
  depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
});

{
  const segs = 340, pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const tt = i === segs ? 0.999999 : t;
    const p = pathCurve.getPointAt(tt);
    const tan = pathCurve.getTangentAt(tt);
    const l = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / l, nz = tan.x / l;
    const w = (1.75 + Math.sin(t * 19) * 0.22);
    pos.push(p.x + nx * w, 0.035, p.z + nz * w);
    pos.push(p.x - nx * w, 0.035, p.z - nz * w);
    uv.push(1, t * 1); uv.push(0, t * 1);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const road = new THREE.Mesh(g, roadMat);
  road.receiveShadow = true;
  road.renderOrder = 1;
  scene.add(road);
}

/* ── 甬道：南门外的神路，把视线引进园子 ───────────────────────────────── */
{
  const c = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 33),
    new THREE.Vector3(0.8, 0, 46),
    new THREE.Vector3(-0.6, 0, 62),
    new THREE.Vector3(0.4, 0, 80),
    new THREE.Vector3(0, 0, 112),
  ]);
  const tex = roadTex.clone();
  tex.needsUpdate = true;
  tex.repeat.set(1, 14);
  const mat = roadMat.clone();
  mat.map = tex;
  mat.color = new THREE.Color(0xf2e8cd);

  const segs = 90, pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const tt = Math.min(0.9999, t);
    const p = c.getPointAt(tt), tan = c.getTangentAt(tt);
    const l = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / l, nz = tan.x / l;
    const w = 1.95 - Math.sin(t * Math.PI) * 0.24;
    pos.push(p.x + nx * w, 0.04, p.z + nz * w, p.x - nx * w, 0.04, p.z - nz * w);
    uv.push(1, t, 0, t);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.renderOrder = 1;
  scene.add(m);
}

/* ── 车辙（轮椅的两道轨迹，可沿长度渐次显现） ─────────────────────────── */
function offsetCurve(curve, d, n = 260) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const p = curve.getPointAt(t % 1);
    const tan = curve.getTangentAt(t % 1);
    const l = Math.hypot(tan.x, tan.z) || 1;
    pts.push(new THREE.Vector3(p.x - tan.z / l * d, 0.05, p.z + tan.x / l * d));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
}

const trackMat = new THREE.ShaderMaterial({
  uniforms: {
    uProgress: { value: 0 },
    uOpacity: { value: 1 },
    uColor: { value: new THREE.Color(0xd8a05a) },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main(){
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform float uProgress, uOpacity;
    uniform vec3 uColor;
    varying vec2 vUv;
    void main(){
      if (vUv.x > uProgress) discard;
      float edge = smoothstep(uProgress - 0.05, uProgress, vUv.x);
      float a = (0.34 + edge * 0.9) * uOpacity;
      vec3 c = uColor * (0.8 + edge * 1.5);
      gl_FragColor = vec4(c, a);
    }`,
});

const trackGroup = new THREE.Group();
for (const d of [0.46, -0.46]) {
  const c = offsetCurve(pathCurve, d, 300);
  const core = new THREE.Mesh(new THREE.TubeGeometry(c, 420, 0.1, 5, true), trackMat);
  core.frustumCulled = false;
  core.renderOrder = 4;          // 必须画在土路之后，否则被路面盖住
  trackGroup.add(core);
}
scene.add(trackGroup);

/* ── 母亲的脚印 ───────────────────────────────────────────────────────── */
const footCurve = offsetCurve(pathCurve, 1.35, 300);
const footCount = 330;
const footMat = new THREE.MeshBasicMaterial({
  map: TEX.foot, transparent: true, opacity: 0.0,
  color: 0xe6e0cf, depthWrite: false, blending: THREE.NormalBlending,
});
const footMesh = (() => {
  const g = new THREE.PlaneGeometry(0.34, 0.5);
  g.rotateX(-Math.PI / 2);
  const inst = new THREE.InstancedMesh(g, footMat, footCount);
  inst.renderOrder = 2;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), s = new THREE.Vector3();
  const total = footCurve.getLength();
  let idx = 0;
  for (let i = 0; i < footCount; i++) {
    const t = (i * 0.86 + rnd(0, 0.3)) / total;
    if (t >= 1) break;
    const pc = footCurve.getPointAt(t);
    const tan = footCurve.getTangentAt(t);
    const l = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / l, nz = tan.x / l;
    const side = (i % 2 === 0 ? 0.16 : -0.16) + rnd(-0.06, 0.06);
    p.set(pc.x + nx * side + rnd(-0.07, 0.07), 0.055, pc.z + nz * side + rnd(-0.07, 0.07));
    const ang = Math.atan2(-tan.x, -tan.z) + rnd(-0.1, 0.1);
    e.set(0, ang, 0);
    q.setFromEuler(e);
    const sc = rnd(0.88, 1.12);
    s.set(sc, 1, sc);
    m.compose(p, q, s);
    inst.setMatrixAt(idx++, m);
  }
  inst.count = idx;
  inst.instanceMatrix.needsUpdate = true;
  return inst;
})();
scene.add(footMesh);

/* ── 古柏 ─────────────────────────────────────────────────────────────── */
const trunkParts = [];
const leafParts = [];

function cypress(x, z, h, seed, simple = false) {
  const rr = rng(seed);
  const trunkH = h * 0.74;
  const botR = 0.30 * (h / 12) + rr() * 0.08;
  const topR = botR * 0.36;

  const tg = new THREE.CylinderGeometry(topR, botR, trunkH, 7, 10, true);
  const pos = tg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const t = clamp((py + trunkH / 2) / trunkH, 0, 1);
    const flare = 1 + Math.pow(Math.max(0, 1 - t), 3.4) * 0.85;
    const tw = t * (0.8 + rr() * 0.5) + Math.sin(t * 3.4 + seed) * 0.35;
    const c = Math.cos(tw), s = Math.sin(tw);
    pos.setXYZ(i, (px * c - pz * s) * flare, py, (px * s + pz * c) * flare);
  }
  tg.computeVertexNormals();
  tg.translate(x, trunkH / 2, z);
  trunkParts.push(tg);

  // 枯枝
  const nb = simple ? 0 : 2 + Math.floor(rr() * 3);
  for (let i = 0; i < nb; i++) {
    const bh = trunkH * (0.55 + rr() * 0.4);
    const bl = 1.4 + rr() * 2.2;
    const bg = new THREE.CylinderGeometry(0.035, 0.09, bl, 4, 1, true);
    bg.translate(0, bl / 2, 0);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rnd(0.9, 1.35), rr() * 6.28, 0)
    );
    m.compose(new THREE.Vector3(x, bh, z), q, new THREE.Vector3(1, 1, 1));
    bg.applyMatrix4(m);
    trunkParts.push(bg);
  }

  // 树冠：一列压扁的多面体，做出柏树的水滴形轮廓
  const n = simple ? 5 : 9;
  const cBot = new THREE.Color(0x28331f);
  const cTop = new THREE.Color(0x5c6d42);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const y = h * 0.42 + t * h * 0.64;
    const rad = (0.9 + Math.pow(1 - t, 0.8) * 1.3) * (0.70 + rr() * 0.30) * (h / 13) * 0.86;
    const g = new THREE.IcosahedronGeometry(rad, 1);
    const gp = g.attributes.position;
    for (let k = 0; k < gp.count; k++) {
      gp.setXYZ(
        k,
        gp.getX(k) * (1 + (rr() - 0.5) * 0.16),
        gp.getY(k) * (1 + (rr() - 0.5) * 0.16) * 1.22,
        gp.getZ(k) * (1 + (rr() - 0.5) * 0.16)
      );
    }
    g.computeVertexNormals();

    // 顶点色：下暗上亮，模拟柏树受光
    const cols = new Float32Array(gp.count * 3);
    const base = cBot.clone().lerp(cTop, clamp(t * 0.85 + rr() * 0.25, 0, 1));
    for (let k = 0; k < gp.count; k++) {
      const f = 0.82 + rr() * 0.36;
      cols[k * 3] = base.r * f;
      cols[k * 3 + 1] = base.g * f;
      cols[k * 3 + 2] = base.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));

    const ox = (rr() - 0.5) * 0.85 * (h / 13);
    const oz = (rr() - 0.5) * 0.85 * (h / 13);
    g.translate(x + ox, y, z + oz);
    leafParts.push(g);
  }
}

/* 主配：环坛一圈的老柏 + 远处林带 */
const CAM_CLEAR = [[0, 71], [-44, 16], [-20.5, -42.4], [-16, 54], [34, 44]];
const treeSpots = [];
{
  // 手工点位：保证几处构图与"老柏树"锚点
  treeSpots.push({ x: -45, z: -29, h: 20.5, hero: true });   // 老柏树锚点
  treeSpots.push({ x: -50, z: -19, h: 17.5 });
  treeSpots.push({ x: -43, z: -40, h: 16 });
  treeSpots.push({ x: 42, z: -26, h: 17 });
  treeSpots.push({ x: 48, z: -8, h: 14.5 });
  treeSpots.push({ x: -44, z: 18, h: 15.5 });
  treeSpots.push({ x: 43, z: 27, h: 14 });
  treeSpots.push({ x: -40, z: 34, h: 16.5 });

  const tries = 900;
  let guard = 0;
  while (treeSpots.length < 62 && guard++ < tries) {
    const a = R() * Math.PI * 2;
    const r = 37 + Math.pow(R(), 0.7) * 44;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 36.5 && Math.abs(z) < 36.5) continue;      // 广场里不种
    if (CAM_CLEAR.some((c) => Math.hypot(c[0] - x, c[1] - z) < 9)) continue;  // 机位周围留空
    if (x > -62 && x < -26 && z > -10 && z < 22) continue;       // 颓墙观景窗
    if (distToPath(x, z) < 4.4) continue;                        // 不占路
    if (Math.abs(x) < 9.5 && z > 33) continue;                   // 甬道两侧留出夹道
    if (x > 30 && z > 14 && x < 58 && z < 34) continue;          // 西南残垣一带留空
    if (Math.hypot(x - 0, z + 50) < 14) continue;                // 殿堂
    let ok = true;
    for (const t of treeSpots) if (Math.hypot(t.x - x, t.z - z) < 6.4) { ok = false; break; }
    if (!ok) continue;
    treeSpots.push({ x, z, h: 10 + R() * 8 });
  }
}
// 远景林带：只做剪影，把地平线垫住
for (let i = 0; i < 44; i++) {
  const a = (i / 44) * Math.PI * 2 + rnd(-0.05, 0.05);
  const r = rnd(88, 126);
  treeSpots.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, h: rnd(13, 22), far: true });
}

// 统一再筛一遍：机位 14 米内、颓墙观景窗内，一律不种
const kept = treeSpots.filter((t) => {
  if (t.far) return true;
  if (t.hero) return true;
  if (CAM_CLEAR.some((c) => Math.hypot(c[0] - t.x, c[1] - t.z) < 14)) return false;
  if (t.x > -62 && t.x < -26 && t.z > -10 && t.z < 22) return false;
  return true;
});
for (let i = 0; i < kept.length; i++) {
  const t = kept[i];
  cypress(t.x, t.z, t.h, 1000 + i * 37, t.far);
}


/* 灌木：墙根与林下的暗色团块 */
for (let i = 0; i < 34; i++) {
  const a = R() * Math.PI * 2;
  const r = 36 + R() * 26;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (Math.abs(x) < 35 && Math.abs(z) < 35) continue;
  if (distToPath(x, z) < 4.8) continue;
  if (CAM_CLEAR.some((c) => Math.hypot(c[0] - x, c[1] - z) < 11)) continue;
  const rad = 0.6 + R() * 0.95;
  const g = new THREE.IcosahedronGeometry(rad, 0);
  const gp = g.attributes.position;
  for (let k = 0; k < gp.count; k++) {
    gp.setXYZ(k, gp.getX(k) * (1 + (R() - 0.5) * 0.5), gp.getY(k) * 0.62, gp.getZ(k) * (1 + (R() - 0.5) * 0.5));
  }
  g.computeVertexNormals();
  const cols = new Float32Array(gp.count * 3);
  for (let k = 0; k < gp.count; k++) {
    const f = 0.7 + R() * 0.5;
    cols[k * 3] = 0.12 * f; cols[k * 3 + 1] = 0.155 * f; cols[k * 3 + 2] = 0.095 * f;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.translate(x, rad * 0.42, z);
  leafParts.push(g);
}

/* 合并：全园柏树 = 2 个 draw call */
{
  const trunkGeo = mergeGeoms(trunkParts);
  const trunkMesh = new THREE.Mesh(trunkGeo, MAT.bark);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  scene.add(trunkMesh);

  const leafGeo = mergeGeoms(leafParts);
  const leafMesh = new THREE.Mesh(leafGeo, MAT.leaf);
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;
  scene.add(leafMesh);

  trunkParts.length = 0;
  leafParts.length = 0;
}

/* 树下接地阴影（省一遍阴影计算，也让树"落地"） */
{
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({
    map: TEX.blob, transparent: true, opacity: 0.5, depthWrite: false, color: 0x2a2214,
  });
  const inst = new THREE.InstancedMesh(g, m, treeSpots.length);
  const mm = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  treeSpots.forEach((t, i) => {
    const sc = t.h * 0.62;
    mm.compose(new THREE.Vector3(t.x, 0.04, t.z), q, new THREE.Vector3(sc, 1, sc));
    inst.setMatrixAt(i, mm);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.renderOrder = 1;
  scene.add(inst);
}

/* ── 荒草 ─────────────────────────────────────────────────────────────── */
const windUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };

function bladeGeometry() {
  const segs = 3;
  const pos = [], col = [], idx = [];
  const cBase = new THREE.Color(0x454832);
  const cTip = new THREE.Color(0x9d9166);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w = 0.048 * (1 - t * 0.92);
    const bend = Math.pow(t, 2) * 0.22;
    pos.push(-w, t, bend, w, t, bend);
    const c = cBase.clone().lerp(cTip, Math.pow(t, 0.7));
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const grassMat = new THREE.MeshLambertMaterial({
  vertexColors: true, side: THREE.DoubleSide,
});
grassMat.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = windUniforms.uTime;
  shader.uniforms.uWind = windUniforms.uWind;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      uniform float uTime; uniform float uWind;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 iPos = instanceMatrix[3].xyz;
      #else
        vec3 iPos = vec3(0.0);
      #endif
      float ph = uTime * 1.45 + iPos.x * 0.32 + iPos.z * 0.26;
      float gust = sin(iPos.x * 0.09 + iPos.z * 0.07 + uTime * 0.42) * 0.5 + 0.5;
      float amp = pow(max(transformed.y, 0.0), 1.6) * 0.34 * (0.3 + gust) * uWind;
      transformed.x += sin(ph) * amp;
      transformed.z += cos(ph * 0.83) * amp * 0.7;`);
};

const GRASS_N = 18500;
{
  const g = bladeGeometry();
  const inst = new THREE.InstancedMesh(g, grassMat, GRASS_N);
  inst.frustumCulled = false;
  inst.receiveShadow = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), s = new THREE.Vector3();
  let i = 0, guard = 0;
  while (i < GRASS_N && guard < GRASS_N * 14) {
    guard++;
    const a = R() * Math.PI * 2;
    const r = R() < 0.55 ? rnd(33, 58) : 18 + Math.pow(R(), 0.55) * 62;
    const x = Math.cos(a) * r + rnd(-2, 2);
    const z = Math.sin(a) * r + rnd(-2, 2);
    // 广场内不长草（墙根留一窄条）
    if (Math.abs(x) < 35.2 && Math.abs(z) < 35.2) {
      if (!(Math.max(Math.abs(x), Math.abs(z)) > 32.6 && R() < 0.12)) continue;
    }
    if (distToPath(x, z) < 2.5) continue;
    // 越靠近坛，草越稀
    const near = Math.max(Math.abs(x), Math.abs(z));
    if (near < 42 && R() < 0.55) continue;

    p.set(x, 0, z);
    e.set(rnd(-0.16, 0.16), R() * 6.28, rnd(-0.16, 0.16));
    q.setFromEuler(e);
    const sc = rnd(0.30, 0.72) * (0.75 + Math.min(1, distToPath(x, z) / 14) * 0.45);
    s.set(rnd(0.8, 1.25), sc, 1);
    m.compose(p, q, s);
    inst.setMatrixAt(i++, m);
  }
  inst.count = i;
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
}

/* ── 蚂蚁：沿路爬行 ───────────────────────────────────────────────────── */
const ANT_N = 42;
const antMesh = (() => {
  const g = new THREE.SphereGeometry(0.055, 5, 4);
  g.scale(1.7, 0.8, 0.9);
  const m = new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 0.9 });
  const inst = new THREE.InstancedMesh(g, m, ANT_N);
  inst.frustumCulled = false;
  return inst;
})();
scene.add(antMesh);
const antState = [];
for (let i = 0; i < ANT_N; i++) {
  antState.push({ t: R(), speed: rnd(0.004, 0.012), off: rnd(-1.4, 1.4), wob: R() * 6.28 });
}

/* ── 麻雀 ─────────────────────────────────────────────────────────────── */
const birds = [];
{
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x6d6252, roughness: 1 });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), bodyMat);
    body.scale.set(1, 0.9, 1.9);
    b.add(body);
    const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.2), bodyMat);
    wingL.position.set(-0.22, 0.02, 0);
    wingL.rotation.y = Math.PI / 2;
    b.add(wingL);
    const wingR = wingL.clone();
    wingR.position.x = 0.22;
    b.add(wingR);
    scene.add(b);
    birds.push({ g: b, t: R(), r: 26 + R() * 18, h: 12 + R() * 8, sp: rnd(0.05, 0.09), ph: R() * 6.28 });
  }
}

/* ── 空气里的尘埃（"金晃晃的空气"） ───────────────────────────────────── */
const dustUniforms = { uTime: { value: 0 }, uOpacity: { value: 1 }, uSize: { value: 34 } };
{
  const N = 1100;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), sd = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = rnd(-62, 62);
    pos[i * 3 + 1] = rnd(0.2, 19);
    pos[i * 3 + 2] = rnd(-62, 62);
    sd[i] = R();
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 120);

  const mat = new THREE.ShaderMaterial({
    uniforms: { ...dustUniforms, uMap: { value: TEX.glow }, uColor: { value: new THREE.Color(0xffdfae) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime, uSize, uOpacity;
      varying float vA;
      void main(){
        vec3 p = position;
        float t = uTime * 0.22 + aSeed * 6.28;
        p.x += sin(t * 1.3) * 1.6 + sin(t * 0.4) * 3.2;
        p.y += sin(t * 0.9 + 1.7) * 0.9;
        p.z += cos(t * 1.1) * 1.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (0.28 + aSeed * 0.8) / max(-mv.z, 1.0);
        vA = uOpacity * (0.25 + 0.75 * aSeed);

        // 只让背光处的尘埃亮起来
        float d = clamp(0.55 - dot(normalize(p - vec3(0.0)), vec3(-0.6, 0.25, 0.4)) * 0.5, 0.0, 1.0);
        vA *= 0.45 + d * 0.9;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec3 uColor;
      varying float vA;
      void main(){
        vec4 t = texture2D(uMap, gl_PointCoord);
        if (t.a < 0.02) discard;
        gl_FragColor = vec4(uColor, t.a * vA * 0.7);
      }`,
  });
  const dust = new THREE.Points(g, mat);
  dust.frustumCulled = false;
  scene.add(dust);
  window.__dustMat = mat;
}

/* ── 天气：雨 / 雪 / 落叶 ─────────────────────────────────────────────── */
const weather = {
  rain: null, snow: null, leaves: null, current: 'clear', target: { rain: 0, snow: 0, leaf: 0 },
};

/* 雨：GPU 里循环下落，两顶点共享 seed，段不会断 */
{
  const N = 2200, H = 42, len = 0.8;
  const pos = new Float32Array(N * 2 * 3);
  const seed = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const x = rnd(-70, 70), z = rnd(-70, 70), s = R();
    pos[i * 6 + 0] = x; pos[i * 6 + 1] = 0; pos[i * 6 + 2] = z;
    pos[i * 6 + 3] = x; pos[i * 6 + 4] = len; pos[i * 6 + 5] = z;
    seed[i * 2] = s; seed[i * 2 + 1] = s;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 0), 120);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uH: { value: H } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime, uH;
      void main(){
        vec3 p = position;
        float y = mod(aSeed * uH - uTime * 26.0, uH);
        p.y = y + position.y;
        p.x += (uH - y) * 0.045;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uOpacity;
      void main(){ gl_FragColor = vec4(0.66, 0.72, 0.78, 0.26 * uOpacity); }`,
  });
  const lines = new THREE.LineSegments(g, mat);
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);
  weather.rain = { obj: lines, mat };
}

/* 雪 */
{
  const N = 3000, H = 34;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), sd = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = rnd(-70, 70); pos[i * 3 + 1] = R() * H; pos[i * 3 + 2] = rnd(-70, 70);
    sd[i] = R();
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 17, 0), 120);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: 0 }, uH: { value: H },
      uMap: { value: TEX.glow }, uSize: { value: 190 },
    },
    transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime, uH, uSize;
      void main(){
        vec3 p = position;
        float y = mod(aSeed * uH - uTime * 1.55, uH);
        p.y = y;
        p.x += sin(uTime * 0.5 + aSeed * 12.0) * 2.4;
        p.z += cos(uTime * 0.42 + aSeed * 9.0) * 2.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (0.35 + aSeed) / max(-mv.z, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform float uOpacity;
      void main(){
        vec4 t = texture2D(uMap, gl_PointCoord);
        if (t.a < 0.02) discard;
        gl_FragColor = vec4(0.97, 0.97, 0.95, t.a * 0.8 * uOpacity);
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.visible = false;
  scene.add(pts);
  weather.snow = { obj: pts, mat };
}

/* 落叶 */
{
  const N = 260;
  const g = new THREE.PlaneGeometry(0.42, 0.62);
  const mat = new THREE.MeshStandardMaterial({
    map: TEX.leaf, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide,
    roughness: 1, opacity: 0,
  });
  const inst = new THREE.InstancedMesh(g, mat, N);
  inst.frustumCulled = false;
  inst.castShadow = false;
  const st = [];
  for (let i = 0; i < N; i++) {
    st.push({
      x: rnd(-62, 62), y: rnd(2, 24), z: rnd(-62, 62),
      vy: rnd(0.5, 1.3), ph: R() * 6.28, sp: rnd(0.6, 1.8),
      rx: R() * 6.28, ry: R() * 6.28, rz: R() * 6.28,
      wx: rnd(-1.4, 1.4), wy: rnd(-1.2, 1.2), wz: rnd(-1.4, 1.4),
      s: rnd(0.7, 1.35),
    });
  }
  inst.visible = false;
  scene.add(inst);
  weather.leaves = { obj: inst, mat, st };
}

/* 萤火（夜） */
const fireflies = (() => {
  const N = 150;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), sd = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = R() * 6.28, r = 20 + R() * 44;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = rnd(0.4, 3.4);
    pos[i * 3 + 2] = Math.sin(a) * r;
    sd[i] = R();
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 90);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uMap: { value: TEX.glow } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime;
      varying float vA;
      void main(){
        vec3 p = position;
        float t = uTime * 0.6 + aSeed * 6.28;
        p.x += sin(t * 0.9) * 2.2;
        p.y += sin(t * 1.3 + 1.0) * 0.6;
        p.z += cos(t * 0.8) * 2.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = 26.0 / max(-mv.z, 1.0);
        vA = pow(max(sin(uTime * 1.6 + aSeed * 24.0), 0.0), 2.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform float uOpacity;
      varying float vA;
      void main(){
        vec4 t = texture2D(uMap, gl_PointCoord);
        if (t.a < 0.02) discard;
        gl_FragColor = vec4(0.86, 0.95, 0.62, t.a * vA * uOpacity);
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return { obj: pts, mat };
})();

/* 雨天的湿地反光：把地面粗糙度压低一点 */
function applyWeatherVisual(kind) {
  const wet = kind === 'rain';
  MAT.earth.roughness = wet ? 0.55 : 1;
  MAT.plaza.roughness = wet ? 0.6 : 0.95;
  MAT.earth.color.set(wet ? 0xb9b09b : 0xd9d0bb);
  MAT.plaza.color.set(wet ? 0xc9c4b6 : 0xe8e2d2);
  MAT.earth.needsUpdate = true;
  MAT.plaza.needsUpdate = true;
}
