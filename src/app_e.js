/* =========================================================================
   碑刻 · 章节 · 相机 · 界面
   —— 《我与地坛》原文以竖排碑刻的形式立在园中对应的地点上
   ========================================================================= */

/* ── 木牍面：深木底、浅字阴刻 ───────────────────────────────────────────── */
/**
 * 把一段原文排到木牍面上：顶额（地名横排）+ 正文（右起竖排）+ 落款朱印。
 * 返回 canvas，直接做贴图用。
 */
function boardCanvas({ place, text, source }, W = 1024, H = 1360) {
  const c = cvs(W, H), x = c.getContext('2d');

  /* 木面：深棕，竖木纹 */
  const g = x.createLinearGradient(0, 0, W * 0.7, H);
  g.addColorStop(0, '#4a3627');
  g.addColorStop(0.42, '#5c4430');
  g.addColorStop(1, '#402d1f');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);

  for (let i = 0; i < 240; i++) {
    const px0 = rnd(0, W);
    x.strokeStyle = `rgba(${R() > 0.55 ? '24,16,9' : '142,112,78'},${rnd(0.03, 0.12)})`;
    x.lineWidth = rnd(0.6, 2.4);
    x.beginPath();
    x.moveTo(px0, 0);
    for (let y = 0; y <= H; y += H / 7) x.lineTo(px0 + rnd(-6, 6), y);
    x.stroke();
  }
  /* 四边压深，像被手摸旧了 */
  const vg = x.createRadialGradient(W / 2, H / 2, H * 0.30, W / 2, H / 2, H * 0.82);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.32)');
  x.fillStyle = vg;
  x.fillRect(0, 0, W, H);

  /* 一道细内边——是牌记的边，不是碑框 */
  x.strokeStyle = 'rgba(198,160,108,.26)';
  x.lineWidth = 2.5;
  x.strokeRect(30, 30, W - 60, H - 60);

  x.textAlign = 'center';
  x.textBaseline = 'top';

  /* 顶额：地名横排 */
  const pfs = Math.round(W * 0.100);
  x.font = `600 ${pfs}px ${FONT_KAI}`;
  x.fillStyle = 'rgba(0,0,0,.52)';
  x.fillText(place, W / 2 + 2, 74 + 3);
  x.fillStyle = '#f6e4ba';
  x.fillText(place, W / 2, 74);

  const ruleY = 68 + pfs * 1.46;
  x.strokeStyle = 'rgba(200,162,110,.34)';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(W * 0.22, ruleY);
  x.lineTo(W * 0.78, ruleY);
  x.stroke();

  /* 正文：右起竖排，字号从大往小试，取能排满的最大号 */
  const bodyTop = ruleY + 34;
  const bodyBottom = H - 106;
  const bodyLeft = 62;
  const bodyRight = W - 62;
  const availW = bodyRight - bodyLeft;
  const availH = bodyBottom - bodyTop;

  const chars = [...text].filter((ch) => ch !== '\n');
  let fs = Math.round(W * 0.150);
  let rows = 1;
  for (; fs >= 26; fs -= 2) {
    const lineH = fs * 1.14;
    rows = Math.floor(availH / lineH);
    if (rows < 7) continue;
    const cols = Math.ceil(chars.length / rows);
    if (cols * fs * 1.28 <= availW) break;
  }
  const lineH = fs * 1.14;
  const pitch = fs * 1.28;
  const cols = Math.ceil(chars.length / rows);
  const totalW = cols * pitch;
  const startX = (W + totalW) / 2 - pitch / 2;
  const startY = bodyTop + Math.max(0, (availH - rows * lineH) / 2);

  x.font = `500 ${fs}px ${FONT_KAI}`;
  for (let i = 0; i < chars.length; i++) {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const px = startX - col * pitch;
    const py = startY + row * lineH;
    /* 阴刻：先压深色凹痕，再落浅色字口 */
    x.fillStyle = 'rgba(0,0,0,.58)';
    x.fillText(chars[i], px + 2.4, py + 2.8);
    x.fillStyle = '#f2e6c8';
    x.fillText(chars[i], px, py);
  }

  /* 落款：底部一行，右对齐 */
  const sfs = Math.max(26, Math.round(fs * 0.44));
  const baseY = H - 88;
  x.textAlign = 'right';
  x.font = `500 ${sfs}px ${FONT_KAI}`;
  x.fillStyle = 'rgba(224,198,152,.88)';
  x.fillText(source, W - 136, baseY - sfs * 0.6);

  /* 朱印：右下 */
  const seal = Math.round(sfs * 1.55);
  const sx0 = W - 108 - seal, sy0 = baseY - sfs * 0.75 - seal * 0.55;
  x.fillStyle = 'rgba(152,54,38,.86)';
  x.fillRect(sx0, sy0, seal, seal);
  x.fillStyle = 'rgba(248,240,226,.94)';
  x.textAlign = 'center';
  x.font = `600 ${Math.round(seal * 0.46)}px ${FONT_KAI}`;
  x.fillText('地', sx0 + seal / 2, sy0 + seal * 0.04);
  x.fillText('坛', sx0 + seal / 2, sy0 + seal * 0.50);

  return c;
}

/* ── 一块木牍题刻 ─────────────────────────────────────────────────────────
   不做碑额、不做须弥座：一块上缘略斜、四边微参差的立木，底部插进土里。
   */
const steleHits = [];  /* 木牍本体，供射线拾取 */

function makeStele(s, idx) {
  const chars = [...s.quote].length;
  const w = chars > 82 ? 2.42 : chars > 56 ? 2.06 : 1.72;
  const h = chars > 82 ? 3.08 : chars > 56 ? 2.74 : 2.34;
  const t = 0.13;
  const hw = w / 2;

  const g = new THREE.Group();

  /* 轮廓：矩形立木，顶端斜切，左下微微缺角 */
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, h * 0.86);
  shape.lineTo(hw * 0.80, h * 0.995);      /* 右上斜切 */
  shape.lineTo(-hw * 0.90, h * 0.982);     /* 顶边略斜 */
  shape.lineTo(-hw, h * 0.76);             /* 左上斜切 */
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: t, curveSegments: 4,
    bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1,
  });
  geo.translate(0, 0, -t / 2);
  worldUV(geo, 1.0);

  const body = new THREE.Mesh(geo, MAT.board);
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData.idx = idx;
  g.add(body);
  steleHits.push(body);

  /* 木面：比例跟着牌面走，字才不会被拉扁 */
  const tex = new THREE.CanvasTexture(boardCanvas(
    { place: s.name, text: s.quote, source: '史铁生《我与地坛》' },
    1024, Math.round(1024 * (h * 0.82) / (w * 0.80))
  ));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = MAX_ANISO;
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex, roughness: 0.86, metalness: 0,
    transparent: true, alphaTest: 0.02,
    polygonOffset: true, polygonOffsetFactor: -2,
  });
  const fw = w * 0.76, fh = h * 0.80;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), faceMat);
  face.position.set(0, h * 0.44, t / 2 + 0.026);   /* 离牌身留足间隙，否则被深度精度吃掉 */
  g.add(face);

  /* 两根夹脚的短木桩 + 三块土石，让它像从地里长出来 */
  const rr = rng(900 + idx);
  for (const sx of [-1, 1]) {
    const pg = new THREE.CylinderGeometry(0.05, 0.062, 0.46, 6);
    const pm = new THREE.Mesh(pg, MAT.darkWood);
    pm.position.set(sx * w * 0.33, 0.07, 0.05);
    pm.rotation.x = sx * 0.04;
    pm.castShadow = true;
    g.add(pm);
  }
  for (let i = 0; i < 3; i++) {
    const sg = new THREE.IcosahedronGeometry(0.10 + rr() * 0.11, 0);
    sg.scale(1.45, 0.55, 1.1);
    const sm = new THREE.Mesh(sg, MAT.marbleDim);
    sm.position.set((rr() - 0.5) * w * 1.25, 0.02 + rr() * 0.04, (rr() - 0.5) * 0.62);
    sm.rotation.y = rr() * 6.28;
    sm.castShadow = true;
    sm.receiveShadow = true;
    g.add(sm);
  }

  g.position.set(s.x, -0.11, s.z);            /* 埋进土里一截 */
  g.rotation.y = s.rotY || 0;
  g.rotation.z = (idx % 2 ? 1 : -1) * (0.008 + (idx % 3) * 0.006);
  scene.add(g);

  s.labelPos = [s.x, h * 0.92 + 0.45, s.z];
  s.facePos = [s.x, h * 0.5, s.z];
  return g;
}

/* ── 园里的一段颓墙（"坍圮了一段段高墙"） ─────────────────────────────── */
function ruinWall(x, z, len, rotY, seed = 7) {
  const h = 4.6, thick = 1.15;
  const rr = rng(seed);
  const geo = slab(len, h, thick, [Math.max(6, Math.round(len / 2)), 6, 1]);
  const pos = geo.attributes.position;
  const gap = len * 0.34;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const t = (py + h / 2) / h;
    if (t > 0.97) {
      const d = Math.abs(px);
      const half = gap / 2;
      let k = d < half ? 0.05 + rr() * 0.05 : clamp((d - half) / 3.0, 0.1, 1);
      if (d > half && d < half + 2.4) k *= 0.5 + rr() * 0.55;
      k *= 1 + Math.sin(px * 1.2 + seed) * 0.04;
      pos.setY(i, -h / 2 + h * clamp(k, 0.06, 1));
      pos.setZ(i, pz + (rr() - 0.5) * 0.18);
    } else if (t > 0.5 && Math.abs(px) < gap / 2 + 1.2) {
      pos.setZ(i, pz + (rr() - 0.5) * 0.22);
    }
  }
  worldUV(geo, 3.0);
  const m = new THREE.Mesh(geo, MAT.red);
  m.position.set(x, h / 2, z);
  m.rotation.y = rotY;
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);

  // 塌落的砖
  const brickGeo = worldUV(slab(0.9, 0.26, 0.44), 1.0);
  const N = 90;
  const inst = new THREE.InstancedMesh(brickGeo, MAT.brick, N);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < N; i++) {
    const off = rnd(-len * 0.26, len * 0.26);
    const dist = Math.pow(R(), 0.6) * 4;
    const bx = x + Math.cos(rotY) * off + Math.sin(rotY) * (thick / 2 + dist);
    const bz = z - Math.sin(rotY) * off + Math.cos(rotY) * (thick / 2 + dist);
    e.set(rnd(-0.5, 0.5), rnd(0, 6.28), rnd(-0.5, 0.5));
    q.setFromEuler(e);
    mm.compose(
      new THREE.Vector3(bx, 0.13 + R() * 1.6, bz),
      q,
      new THREE.Vector3(rnd(0.7, 1.1), rnd(0.7, 1.1), rnd(0.7, 1.15))
    );
    inst.setMatrixAt(i, mm);
  }
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
}

/* ── 建碑 ─────────────────────────────────────────────────────────────── */
SPOTS.forEach((s, i) => {
  if (s.noStele) return;
  makeStele(s, i);
});

/* ── 园西的一段颓墙（"坍圮了一段段高墙"） ─────────────────────────────── */
ruinWall(-88, 50, 36, 0, 13);
