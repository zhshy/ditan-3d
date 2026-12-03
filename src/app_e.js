/* =========================================================================
   碑刻 · 章节 · 相机 · 界面
   —— 《我与地坛》原文以竖排碑刻的形式立在园中对应的地点上
   ========================================================================= */

/* ── 竖排碑面 ─────────────────────────────────────────────────────────── */
/**
 * 把一段原文排成竖排碑面：碑额（地名）+ 正文（右起竖排）+ 落款。
 * 返回 canvas，直接做贴图用。
 */
function steleCanvas({ place, text, source }, W = 1024, H = 1536) {
  const c = cvs(W, H), x = c.getContext('2d');

  /* 石面：青白石，带细纹与斑 */
  const g = x.createLinearGradient(0, 0, W * 0.7, H);
  g.addColorStop(0, '#dfd9c7');
  g.addColorStop(0.45, '#e8e3d3');
  g.addColorStop(1, '#d2cbb6');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);

  for (let i = 0; i < 150; i++) {
    x.strokeStyle = `rgba(${R() > 0.5 ? '166,158,140' : '252,250,242'},${rnd(0.03, 0.11)})`;
    x.lineWidth = rnd(0.4, 1.8);
    x.beginPath();
    let px = rnd(0, W), py = rnd(0, H);
    x.moveTo(px, py);
    for (let k = 0; k < 4; k++) { px += rnd(-90, 90); py += rnd(-90, 90); x.lineTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < 1400; i++) {
    x.fillStyle = `rgba(${R() > 0.5 ? '138,130,112' : '250,248,238'},${rnd(0.02, 0.08)})`;
    x.fillRect(rnd(0, W), rnd(0, H), rnd(0.8, 3.2), rnd(0.8, 3.2));
  }

  /* 碑框 */
  x.strokeStyle = 'rgba(126,116,96,.34)';
  x.lineWidth = 7;
  x.strokeRect(26, 26, W - 52, H - 52);
  x.lineWidth = 2;
  x.strokeRect(44, 44, W - 88, H - 88);

  x.textAlign = 'center';
  x.textBaseline = 'top';

  /* 碑额：地名，竖排居中 */
  const placeChars = [...place];
  const pfs = Math.min(112, Math.floor((W * 0.62) / Math.max(1, placeChars.length) * 1.1));
  const pTop = 108;
  const pLine = pfs * 1.16;
  placeChars.forEach((ch, i) => {
    x.font = `600 ${pfs}px ${FONT_KAI}`;
    x.fillStyle = 'rgba(255,255,255,.55)';
    x.fillText(ch, W / 2 + 2, pTop + i * pLine + 2);
    x.fillStyle = '#3a3128';
    x.fillText(ch, W / 2, pTop + i * pLine);
  });

  /* 碑额下的横线 */
  const ruleY = pTop + placeChars.length * pLine + 26;
  x.strokeStyle = 'rgba(126,116,96,.4)';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(W * 0.30, ruleY);
  x.lineTo(W * 0.70, ruleY);
  x.stroke();

  /* 正文：右起竖排，自动缩放 */
  const bodyTop = ruleY + 52;
  const bodyBottom = H - 190;
  const bodyRight = W - 118;
  const bodyLeft = 118;          // 左边留给落款
  const availW = bodyRight - bodyLeft;
  const availH = bodyBottom - bodyTop;

  const chars = [...text];
  let fs = 70, rows = 1, cols = 1;
  for (; fs >= 24; fs -= 2) {
    const lineH = fs * 1.13;
    rows = Math.floor(availH / lineH);
    if (rows < 6) rows = 6;
    cols = Math.ceil(chars.length / rows);
    if (cols * fs * 1.34 <= availW) break;
  }

  const lineH = fs * 1.13;
  const pitch = fs * 1.34;
  const startX = bodyRight - fs * 0.5;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '\n') continue;
    const col = Math.floor(i / rows);
    const row = i % rows;
    const px = startX - col * pitch;
    const py = bodyTop + row * lineH;
    if (px < bodyLeft - 4) break;

    x.font = `500 ${fs}px ${FONT_KAI}`;
    // 刻痕：先压一道亮边，再落墨
    x.fillStyle = 'rgba(255,255,255,.62)';
    x.fillText(ch, px + 1.6, py + 1.8);
    x.fillStyle = '#2f2a22';
    x.fillText(ch, px, py);
  }

  /* 落款：左侧竖排小字 */
  const srcChars = [...source];
  const sfs = Math.max(24, Math.floor(fs * 0.46));
  const sTop = bodyBottom - srcChars.length * sfs * 1.24;
  srcChars.forEach((ch, i) => {
    x.font = `500 ${sfs}px ${FONT_KAI}`;
    x.fillStyle = 'rgba(86,76,62,.82)';
    x.fillText(ch, bodyLeft - sfs * 0.9, sTop + i * sfs * 1.24);
  });

  /* 碑脚一小方朱印 */
  x.fillStyle = 'rgba(150,52,36,.72)';
  x.fillRect(bodyLeft - sfs * 1.75, bodyBottom - sfs * 1.9, sfs * 1.35, sfs * 1.35);
  x.fillStyle = 'rgba(248,240,226,.92)';
  x.font = `600 ${Math.floor(sfs * 0.5)}px ${FONT_KAI}`;
  x.fillText('地', bodyLeft - sfs * 1.08, bodyBottom - sfs * 1.78);
  x.fillText('坛', bodyLeft - sfs * 1.08, bodyBottom - sfs * 1.42);

  return c;
}

/* ── 一块碑 ───────────────────────────────────────────────────────────── */
const steleHits = [];

function makeStele(s, idx) {
  const chars = [...s.quote].length;
  const w = chars > 82 ? 2.5 : chars > 56 ? 2.15 : 1.85;
  const h = chars > 82 ? 3.5 : chars > 56 ? 3.15 : 2.85;
  const t = 0.34;

  const g = new THREE.Group();

  /* 碑座：两层 */
  const b1 = new THREE.Mesh(worldUV(slab(w + 0.9, 0.34, 1.5), 1.4), MAT.marbleDim);
  b1.position.y = 0.17;
  b1.castShadow = true; b1.receiveShadow = true;
  g.add(b1);

  const b2 = new THREE.Mesh(worldUV(slab(w + 0.5, 0.3, 1.1), 1.4), MAT.marbleDim);
  b2.position.y = 0.49;
  b2.castShadow = true; b2.receiveShadow = true;
  g.add(b2);

  /* 碑身 */
  const bodyGeo = worldUV(slab(w, h, t), 1.8);
  const body = new THREE.Mesh(bodyGeo, MAT.marbleDim);
  body.position.y = 0.64 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData.idx = idx;
  g.add(body);
  steleHits.push(body);

  /* 圭首碑额 */
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2, 0.16);
  shape.lineTo(0, 0.42);
  shape.lineTo(-w / 2, 0.16);
  shape.closePath();
  const capGeo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false });
  capGeo.translate(0, 0, -t / 2);
  worldUV(capGeo, 1.6);
  const cap = new THREE.Mesh(capGeo, MAT.marbleDim);
  cap.position.y = 0.64 + h;
  cap.castShadow = true;
  g.add(cap);

  /* 碑面：把排好的原文贴上去 */
  const tex = new THREE.CanvasTexture(steleCanvas({
    place: s.name, text: s.quote, source: '史铁生《我与地坛》',
  }));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = MAX_ANISO;
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex, roughness: 0.86, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: -1,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.95), faceMat);
  face.position.set(0, 0.64 + h / 2, t / 2 + 0.004);
  g.add(face);

  g.position.set(s.x, 0, s.z);
  g.rotation.y = s.rotY || 0;
  scene.add(g);

  s.labelPos = [s.x, 0.64 + h + 0.6, s.z];
  s.facePos = [s.x, 0.64 + h * 0.55, s.z];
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
