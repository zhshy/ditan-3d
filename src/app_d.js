/* =========================================================================
   古柏林 · 银杏大道 · 荒草 · 车辙与脚印 · 园中小物
   ========================================================================= */

/* ── 已铺园路的采样，用于避让 ─────────────────────────────────────────── */
const ROAD_SAMPLES = [];
{
  const curves = [];
  // RING 与其他路径的采样在 app_c 中已生成网格；这里按同一条思路重建采样即可
  // 直接用场景里所有园路网格的顶点做近似避让点
  scene.traverse((o) => {
    if (o.isMesh && o.material === ROAD_MAT) curves.push(o.geometry);
  });
  for (const g of curves) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 6) ROAD_SAMPLES.push([p.getX(i), p.getZ(i)]);
  }
}

function distToRoad(x, z) {
  let best = 1e9;
  for (let i = 0; i < ROAD_SAMPLES.length; i++) {
    const s = ROAD_SAMPLES[i];
    const d = (s[0] - x) * (s[0] - x) + (s[1] - z) * (s[1] - z);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/* 建筑与院落占位，不种树 */
const KEEP_OUT = [
  { x0: -69, x1: 69, z0: -69, z1: 69 },       // 外壝以内（方泽坛不植草木）
  { x0: -37, x1: 37, z0: 82, z1: 148 },       // 皇祇室院
  { x0: -141, x1: -67, z0: -39, z1: 39 },     // 神库院
  { x0: -174, x1: -146, z0: -14, z1: 36 },    // 宰牲亭
  { x0: -227, x1: -163, z0: -222, z1: -147 }, // 斋宫
  { x0: -210, x1: -182, z0: -246, z1: -234 }, // 神马殿
  { x0: -158, x1: -142, z0: -150, z1: -134 }, // 钟楼
  { x0: -113, x1: -103, z0: -211, z1: -201 }, // 铜钟
];
function blocked(x, z) {
  for (const k of KEEP_OUT) {
    if (x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1) return true;
  }
  // 碑前留出可站可读的空地
  for (const s of SPOTS) {
    if ((s.x - x) ** 2 + (s.z - z) ** 2 < 34) return true;
  }
  return false;
}

/* ── 柏树 ─────────────────────────────────────────────────────────────── */
const trunkParts = [];
const leafParts = [];

function cypress(x, z, h, seed, blobs = 6) {
  const rr = rng(seed);
  const trunkH = h * 0.68;
  const botR = 0.30 * (h / 12) + rr() * 0.07;
  const topR = botR * 0.40;

  const tg = new THREE.CylinderGeometry(topR, botR, trunkH, 6, 4, true);
  const pos = tg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const t = clamp((py + trunkH / 2) / trunkH, 0, 1);
    const flare = 1 + Math.pow(Math.max(0, 1 - t), 3.2) * 0.8;
    const tw = t * (0.7 + rr() * 0.5) + Math.sin(t * 3.2 + seed) * 0.3;
    const c = Math.cos(tw), s = Math.sin(tw);
    pos.setXYZ(i, (px * c - pz * s) * flare, py, (px * s + pz * c) * flare);
  }
  tg.computeVertexNormals();
  tg.translate(x, trunkH / 2, z);
  trunkParts.push(tg);

  // 枯枝
  const nb = 1 + Math.floor(rr() * 2);
  for (let i = 0; i < nb; i++) {
    const bh = trunkH * (0.55 + rr() * 0.35);
    const bl = 1.2 + rr() * 1.8;
    const bg = new THREE.CylinderGeometry(0.03, 0.075, bl, 4, 1, true);
    bg.translate(0, bl / 2, 0);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, bh, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0.9, 1.3), rr() * 6.28, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    bg.applyMatrix4(m);
    trunkParts.push(bg);
  }

  // 树冠：一列压扁的多面体，做出柏树的水滴轮廓
  const cBot = new THREE.Color(0x3a4b2c);
  const cTop = new THREE.Color(0x7d9159);
  for (let i = 0; i < blobs; i++) {
    const t = i / (blobs - 1);
    const y = h * 0.40 + t * h * 0.66;
    const rad = (0.95 + Math.pow(1 - t, 0.75) * 1.25) * (0.66 + rr() * 0.30) * (h / 13) * 1.45;
    const g = new THREE.IcosahedronGeometry(rad, 1);
    const gp = g.attributes.position;
    for (let k = 0; k < gp.count; k++) {
      gp.setXYZ(k,
        gp.getX(k) * (1 + (rr() - 0.5) * 0.18),
        gp.getY(k) * (1 + (rr() - 0.5) * 0.16) * 1.30,
        gp.getZ(k) * (1 + (rr() - 0.5) * 0.18));
    }
    g.computeVertexNormals();
    const cols = new Float32Array(gp.count * 3);
    const base = cBot.clone().lerp(cTop, clamp(t * 0.8 + rr() * 0.25, 0, 1));
    for (let k = 0; k < gp.count; k++) {
      const f = 0.86 + rr() * 0.34;
      cols[k * 3] = base.r * f;
      cols[k * 3 + 1] = base.g * f;
      cols[k * 3 + 2] = base.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.translate(x + (rr() - 0.5) * 0.8 * (h / 13), y, z + (rr() - 0.5) * 0.8 * (h / 13));
    leafParts.push(g);
  }
}

/* ── 银杏 ─────────────────────────────────────────────────────────────── */
const ginkgoTrunks = [];
const ginkgoParts = [];

function ginkgo(x, z, h, seed) {
  const rr = rng(seed);
  const trunkH = h * 0.46;
  const tg = new THREE.CylinderGeometry(0.30 * (h / 12), 0.58 * (h / 12), trunkH, 8, 3, true);
  tg.translate(x, trunkH / 2, z);
  ginkgoTrunks.push(tg);

  // 主枝
  for (let i = 0; i < 3; i++) {
    const bl = h * (0.24 + rr() * 0.18);
    const bg = new THREE.CylinderGeometry(0.05, 0.11, bl, 4, 1, true);
    bg.translate(0, bl / 2, 0);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, trunkH * (0.7 + rr() * 0.2), z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0.35, 0.8), rr() * 6.28, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    bg.applyMatrix4(m);
    ginkgoTrunks.push(bg);
  }

  // 树冠：一枚主冠 + 四枚侧冠，整体呈横展的卵形
  const cA = new THREE.Color(0xe0aa2e);
  const cB = new THREE.Color(0xfae3a0);
  const N = 3;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const ang = rr() * 6.28;
    const spread = i === 0 ? 0 : (0.34 + rr() * 0.40) * h * 0.15;
    const y = h * (i === 0 ? 0.66 : 0.50 + rr() * 0.40);
    const rad = (i === 0 ? 1.95 : 1.30 + rr() * 0.26) * (h / 13);
    /* 分段给足，再按顶点做不规则扰动——球面分界才不会看成一串糖葫芦 */
    const g = new THREE.SphereGeometry(rad, 14, 10);
    const gp = g.attributes.position;
    for (let k = 0; k < gp.count; k++) {
      const jx = 1 + (rr() - 0.5) * 0.34;
      const jy = 1 + (rr() - 0.5) * 0.28;
      const jz = 1 + (rr() - 0.5) * 0.34;
      gp.setXYZ(k, gp.getX(k) * jx, gp.getY(k) * 0.86 * jy, gp.getZ(k) * jz);
    }
    g.computeVertexNormals();
    const cols = new Float32Array(gp.count * 3);
    const base = cA.clone().lerp(cB, clamp(0.35 + t * 0.5 + rr() * 0.2, 0, 1));
    for (let k = 0; k < gp.count; k++) {
      const f = 0.84 + rr() * 0.32;
      cols[k * 3] = Math.min(1, base.r * f);
      cols[k * 3 + 1] = Math.min(1, base.g * f);
      cols[k * 3 + 2] = base.b * f * 0.92;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.translate(x + Math.cos(ang) * spread, y, z + Math.sin(ang) * spread);
    ginkgoParts.push(g);
  }
}

/* ── 银杏大道：北门内，两列行道树 ─────────────────────────────────────── */
{
  const zStart = -304, zEnd = -80, step = 6.8;
  const n = Math.round((zEnd - zStart) / step);
  let seed = 4000;
  for (let i = 0; i <= n; i++) {
    const z = zStart + i * step;
    for (const sx of [-1, 1]) {
      ginkgo(sx * (7.4 + rnd(-0.3, 0.3)), z + rnd(-0.6, 0.6), rnd(11.5, 15.5), seed++);
    }
  }
}

/* ── 古柏林：坛墙之外、环坛路以里，成片栽植 ───────────────────────────── */
{
  const spots = [];
  // 环坛一带（坛外壝与外环路之间的带状地）
  for (let i = 0; i < 260; i++) {
    const a = R() * Math.PI * 2;
    const r = rnd(70, 104);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 69 && Math.abs(z) < 69) continue;
    if (x > -40 && x < 40 && z > 60) continue;   // 南面留出皇祇室轴线
    if (distToRoad(x, z) < 6.5) continue;
    if (blocked(x, z)) continue;
    spots.push([x, z]);
  }
  // 北面大片古柏林（银杏大道两侧）
  for (let i = 0; i < 300; i++) {
    const x = rnd(-215, 200);
    const z = rnd(-222, -76);
    if (Math.abs(x) < 13.5) continue;            // 银杏大道让开
    if (distToRoad(x, z) < 6.5) continue;
    if (blocked(x, z)) continue;
    spots.push([x, z]);
  }
  // 东西两侧林带
  for (let i = 0; i < 220; i++) {
    const x = rnd(-228, 208);
    const z = rnd(-70, 210);
    if (Math.abs(x) < 70 && Math.abs(z) < 70) continue;
    if (x > -40 && x < 40 && z > 60 && z < 160) continue;
    if (distToRoad(x, z) < 6.5) continue;
    if (blocked(x, z)) continue;
    spots.push([x, z]);
  }

  // 去重（最小间距）
  const kept = [];
  for (const s of spots) {
    let ok = true;
    for (const k of kept) {
      if ((k[0] - s[0]) ** 2 + (k[1] - s[1]) ** 2 < 49) { ok = false; break; }
    }
    if (ok) kept.push(s);
  }

  // 坛外东北角的"将军柏"：三株特别粗的古柏
  const heroes = [
    { x: 74, z: -72, h: 19.5 },
    { x: 78.5, z: -64.5, h: 18 },
    { x: 68, z: -80, h: 17 },
  ];
  for (const h of heroes) cypress(h.x, h.z, h.h, 9001 + h.x, 9);

  kept.forEach((s, i) => cypress(s[0], s[1], rnd(9.5, 18), 7000 + i * 97, 6));
  console.log('[地坛] 柏树', kept.length + heroes.length, '株');
}

/* ── 远景林带：把地平线垫住 ───────────────────────────────────────────── */
{
  const parts = [];
  for (let i = 0; i < 320; i++) {
    const a = (i / 320) * Math.PI * 2 + rnd(-0.03, 0.03);
    const r = rnd(345, 430);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = rnd(11, 20);
    const g = new THREE.IcosahedronGeometry(1, 1);
    g.scale(h * 0.30, h * 0.44, h * 0.30);
    g.translate(x, h * 0.5, z);
    const gp = g.attributes.position;
    const cols = new Float32Array(gp.count * 3);
    for (let k = 0; k < gp.count; k++) {
      const f = 0.75 + R() * 0.4;
      cols[k * 3] = 0.17 * f; cols[k * 3 + 1] = 0.21 * f; cols[k * 3 + 2] = 0.13 * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(g);
  }
  const m = new THREE.Mesh(mergeGeoms(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  scene.add(m);
}

/* 合并：全园柏树、银杏各 2 个 draw call */
{
  const trunkMesh = new THREE.Mesh(mergeGeoms(trunkParts), MAT.bark);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  scene.add(trunkMesh);

  const leafMesh = new THREE.Mesh(mergeGeoms(leafParts), MAT.leaf);
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;
  scene.add(leafMesh);

  const gTrunk = new THREE.Mesh(mergeGeoms(ginkgoTrunks), MAT.barkGold);
  gTrunk.castShadow = true;
  gTrunk.receiveShadow = true;
  scene.add(gTrunk);

  const gLeaf = new THREE.Mesh(mergeGeoms(ginkgoParts), MAT.leafSoft);
  gLeaf.castShadow = true;
  gLeaf.receiveShadow = true;
  scene.add(gLeaf);

  console.log('[地坛] 三角面约',
    Math.round((trunkMesh.geometry.attributes.position.count + leafMesh.geometry.attributes.position.count
      + gTrunk.geometry.attributes.position.count + gLeaf.geometry.attributes.position.count) / 3));
}

/* ── 荒草 ─────────────────────────────────────────────────────────────── */
const windUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };

function bladeGeometry() {
  const segs = 3;
  const pos = [], col = [], idx = [];
  const cBase = new THREE.Color(0x42452f);
  const cTip = new THREE.Color(0x9a8d62);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w = 0.05 * (1 - t * 0.92);
    const bend = Math.pow(t, 2) * 0.24;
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

const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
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
      float ph = uTime * 1.4 + iPos.x * 0.30 + iPos.z * 0.24;
      float gust = sin(iPos.x * 0.08 + iPos.z * 0.06 + uTime * 0.4) * 0.5 + 0.5;
      float amp = pow(max(transformed.y, 0.0), 1.6) * 0.34 * (0.3 + gust) * uWind;
      transformed.x += sin(ph) * amp;
      transformed.z += cos(ph * 0.83) * amp * 0.7;`);
};

const GRASS_N = 21000;
{
  const g = bladeGeometry();
  const inst = new THREE.InstancedMesh(g, grassMat, GRASS_N);
  inst.frustumCulled = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), s = new THREE.Vector3();
  let i = 0, guard = 0;
  while (i < GRASS_N && guard < GRASS_N * 16) {
    guard++;
    const x = rnd(-240, 215), z = rnd(-230, 225);
    if (Math.abs(x) < 69 && Math.abs(z) < 69) continue;    // 坛内不植草木
    if (blocked(x, z)) continue;
    if (distToRoad(x, z) < 3.2) continue;
    if (Math.abs(x) < 13 && z < -70) continue;
    // 越靠近建筑越稀
    p.set(x, 0, z);
    e.set(rnd(-0.16, 0.16), R() * 6.28, rnd(-0.16, 0.16));
    q.setFromEuler(e);
    const sc = rnd(0.28, 0.66);
    s.set(rnd(0.8, 1.25), sc, 1);
    m.compose(p, q, s);
    inst.setMatrixAt(i++, m);
  }
  inst.count = i;
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
}

/* ── 车辙：环坛路上两道轮椅的轨迹 ─────────────────────────────────────── */
function offsetCurve(curve, d, n = 420) {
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
      float a = (0.32 + edge * 0.9) * uOpacity;
      vec3 c = uColor * (0.8 + edge * 1.5);
      gl_FragColor = vec4(c, a);
    }`,
});

const ringCurve = RING_CURVE;

const trackGroup = new THREE.Group();
for (const d of [0.46, -0.46]) {
  const c = offsetCurve(ringCurve, d, 460);
  const core = new THREE.Mesh(new THREE.TubeGeometry(c, 520, 0.1, 5, true), trackMat);
  core.frustumCulled = false;
  core.renderOrder = 4;
  trackGroup.add(core);
}
scene.add(trackGroup);

/* ── 母亲的脚印 ───────────────────────────────────────────────────────── */
const footCurve = offsetCurve(ringCurve, 1.45, 460);
const footCount = 420;
const footMat = new THREE.MeshBasicMaterial({
  map: TEX.foot, transparent: true, opacity: 0.0,
  color: 0xe6e0cf, depthWrite: false,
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
    const t = (i * 0.92 + rnd(0, 0.3)) / total;
    if (t >= 1) break;
    const pc = footCurve.getPointAt(t);
    const tan = footCurve.getTangentAt(t);
    const l = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / l, nz = tan.x / l;
    const side = (i % 2 === 0 ? 0.16 : -0.16) + rnd(-0.06, 0.06);
    p.set(pc.x + nx * side + rnd(-0.07, 0.07), 0.058, pc.z + nz * side + rnd(-0.07, 0.07));
    e.set(0, Math.atan2(-tan.x, -tan.z) + rnd(-0.1, 0.1), 0);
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

/* ── 蚂蚁 ─────────────────────────────────────────────────────────────── */
const ANT_N = 48;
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
  antState.push({ t: R(), speed: rnd(0.004, 0.012), off: rnd(-1.6, 1.6), wob: R() * 6.28 });
}

/* ── 麻雀 ─────────────────────────────────────────────────────────────── */
const birds = [];
{
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x6d6252, roughness: 1 });
  for (let i = 0; i < 5; i++) {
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
    birds.push({ g: b, t: R(), r: 60 + R() * 70, h: 16 + R() * 12, sp: rnd(0.03, 0.07), ph: R() * 6.28 });
  }
}

/* ── 空气里的浮尘（"金晃晃的空气"） ───────────────────────────────────── */
const dustUniforms = { uTime: { value: 0 }, uOpacity: { value: 0.85 }, uSize: { value: 40 } };
{
  const N = 1400;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), sd = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = rnd(-200, 190);
    pos[i * 3 + 1] = rnd(0.4, 26);
    pos[i * 3 + 2] = rnd(-200, 190);
    sd[i] = R();
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 340);

  const mat = new THREE.ShaderMaterial({
    uniforms: { ...dustUniforms, uMap: { value: TEX.glow }, uColor: { value: new THREE.Color(0xffdfae) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime, uSize, uOpacity;
      varying float vA;
      void main(){
        vec3 p = position;
        float t = uTime * 0.20 + aSeed * 6.28;
        p.x += sin(t * 1.3) * 1.8 + sin(t * 0.4) * 3.4;
        p.y += sin(t * 0.9 + 1.7) * 1.0;
        p.z += cos(t * 1.1) * 1.8;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (0.28 + aSeed * 0.8) / max(-mv.z, 1.0);
        vA = uOpacity * (0.22 + 0.78 * aSeed);
        float d = clamp(0.55 - dot(normalize(p - vec3(0.0)), vec3(-0.6, 0.25, 0.4)) * 0.5, 0.0, 1.0);
        vA *= 0.4 + d * 0.95;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec3 uColor;
      varying float vA;
      void main(){
        vec4 t = texture2D(uMap, gl_PointCoord);
        if (t.a < 0.02) discard;
        gl_FragColor = vec4(uColor, t.a * vA * 0.62);
      }`,
  });
  const dust = new THREE.Points(g, mat);
  dust.frustumCulled = false;
  scene.add(dust);
  window.__dustMat = mat;
}
