/* =========================================================
   我的模式之网 v4 — Nocturnal Observatory × Archival Atlas
   3D Celestial Sphere + 2D Six-Layer Matrix + Dig Explorer
   Data source: window.__NET__ (data/patterns.json, untouched)
   Zero external HTTP requests; 100% single-file offline.
   ========================================================= */
(function () {
  'use strict';

  const DATA = window.__NET__ || {};
  const DOTS = DATA.dots || [];
  const GHOSTS = DATA.ghosts || [];
  const CLUSTERS = DATA.clusters || [];
  const PAIRS = DATA.pairs || [];
  const DIG_LIST = DATA.digList || [];
  const CANDIDATES = DATA.candidates || [];
  const SESSIONS = (DATA.meta && DATA.meta.sessions) || [];

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const canvas = $('#scene');
  const railEl = $('#rail');
  const panel = $('#panel');
  const pEyebrow = $('#p-eyebrow');
  const pTitle = $('#p-title');
  const pBody = $('#p-body');
  const pBack = $('#p-back');
  const pLocate = $('#p-locate');
  const tip = $('#tip');
  const toastEl = $('#toast');

  /* ---------- palette & constants ---------- */
  const TYPE_COLORS = {
    '同源': '#e4bc72',
    '同一动作': '#6ec498',
    '互为反面': '#7fa8d4',
    '传递': '#e07a52',
    '同一信念': '#b392c8',
    '情绪同源': '#d49398'
  };
  const DOT_COLORS = {
    attached: '#c7b599',
    belief_only: '#e0b259',
    unconnected: '#8e96a6',
    question: '#e4bc72',
    resource: '#6ec498'
  };
  const STAGE_R = [1.0, 0.862, 0.724, 0.586, 0.448, 0.312];
  const LAYERS = [
    { key: 'trigger', name: '触发', short: '触发' },
    { key: 'act', name: '动作', short: '动作' },
    { key: 'line', name: '台词', short: '台词' },
    { key: 'feel', name: '情绪 · 身体', short: '情绪' },
    { key: 'mask', name: '防御 · 人设', short: '防御' },
    { key: 'anxiety', name: '焦虑', short: '焦虑' }
  ];
  const BELIEF_POS = {
    CB1: new THREE.Vector3(0.0, 0.13, 0.0),
    CB2: new THREE.Vector3(-0.16, -0.075, 0.05),
    CBX: new THREE.Vector3(0.17, -0.085, -0.05)
  };
  const DEFAULT_CAM = { theta: 0.72, phi: 1.24, radius: window.innerWidth < 700 ? 5.2 : 3.55 };

  const stageLayerKey = (i) => (LAYERS[i] || LAYERS[0]).key;
  const dotStatusName = (s) => ({
    attached: '已挂到线上',
    belief_only: '只指向信念',
    unconnected: '尚未连线',
    question: '待挖的问题',
    resource: '反证 · 已经做到'
  })[s] || s;
  const priorityName = (p) => ({ high: '优先', medium: '可以排', low: '先放着' })[p] || '可以排';

  /* ---------- state ---------- */
  const state = {
    view: 'globe', // globe | matrix | list
    hovered: null,
    selected: null,
    selectedKind: null, // node | line | belief | ghost | link | dot | cluster | pair | dotindex | candidates
    activeLine: null,
    activeStage: null,
    activeBelief: null,
    activeDot: null,
    activeCluster: null,
    activePairIdx: null,
    filter: 'all', // life domain filter in globe/rail
    dotFilter: 'all', // dot status filter in globe/rail
    layerFocus: 'all',
    showLinks: true,
    showPairs: false,
    showExit: false,
    showLineNames: true,
    showDots: true,
    autoRotate: true,
    lastInteract: 0,
    focusMode: false,
    matrixDomain: 'all',
    matrixBelief: 'all',
    matrixStrength: 'all',
    listTab: null,
    history: [],
    walkTimer: null
  };

  /* ---------- toast helper ---------- */
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  /* ---------- Three.js setup ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.01, 100);
  const cam = {
    theta: DEFAULT_CAM.theta, phi: DEFAULT_CAM.phi, radius: DEFAULT_CAM.radius,
    tTheta: DEFAULT_CAM.theta, tPhi: DEFAULT_CAM.phi, tRadius: DEFAULT_CAM.radius
  };

  scene.add(new THREE.AmbientLight(0xdce6ff, 0.72));
  const coreLight = new THREE.PointLight(0xffcf88, 2.4, 4.6, 2);
  coreLight.position.set(0, 0.05, 0);
  scene.add(coreLight);
  const keyLight = new THREE.DirectionalLight(0xa6c8ff, 0.65);
  keyLight.position.set(2.4, 2.8, 2.0);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xe07a52, 0.35);
  rimLight.position.set(-2.2, -1.4, -1.8);
  scene.add(rimLight);

  const root = new THREE.Group();
  scene.add(root);
  const sphereGroup = new THREE.Group();
  root.add(sphereGroup);

  const colorOf = (hex) => new THREE.Color(hex);
  const lerpColor = (a, b, t) => a.clone().lerp(b, t);
  const WHITE = new THREE.Color(0xfff5e4);

  function makeGlowTexture() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.22, 'rgba(255,255,255,.6)');
    grd.addColorStop(0.55, 'rgba(255,255,255,.14)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const GLOW = makeGlowTexture();

  function makeTextTexture(text, opt) {
    opt = opt || {};
    const fs = opt.fontSize || 38;
    const weight = opt.weight || 500;
    const family = opt.serif
      ? '"Noto Serif SC","Songti SC","STSong",serif'
      : '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';
    const padX = opt.padX == null ? 18 : opt.padX;
    const padY = opt.padY == null ? 10 : opt.padY;
    const letter = opt.letter == null ? 1.5 : opt.letter;
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = `${weight} ${fs}px ${family}`;
    let w = 0;
    for (const ch of text) w += measure.measureText(ch).width + letter;
    w = Math.ceil(Math.max(10, w - letter));
    const cw = Math.ceil((w + padX * 2) * 2);
    const ch = Math.ceil((fs + padY * 2) * 2);
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const g = c.getContext('2d');
    g.scale(2, 2);

    if (opt.pill) {
      const rw = w + padX * 2 - 2;
      const rh = fs + padY * 2 - 2;
      const rad = rh / 2;
      g.beginPath();
      g.moveTo(1 + rad, 1);
      g.arcTo(1 + rw, 1, 1 + rw, 1 + rh, rad);
      g.arcTo(1 + rw, 1 + rh, 1, 1 + rh, rad);
      g.arcTo(1, 1 + rh, 1, 1, rad);
      g.arcTo(1, 1, 1 + rw, 1, rad);
      g.closePath();
      g.fillStyle = opt.pillBg || 'rgba(7,10,16,0.78)';
      g.fill();
      g.strokeStyle = opt.pillBorder || 'rgba(228,188,114,0.34)';
      g.lineWidth = 1.4;
      g.stroke();
    }

    g.font = `${weight} ${fs}px ${family}`;
    g.textBaseline = 'middle';
    g.fillStyle = opt.color || '#f4efe4';
    if (opt.shadow !== false) {
      g.shadowColor = 'rgba(0,0,0,0.88)';
      g.shadowBlur = 5;
    }
    let x = padX;
    for (const chChar of text) {
      g.fillText(chChar, x, (fs + padY * 2) / 2 + 1);
      x += g.measureText(chChar).width + letter;
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return { tex, aspect: cw / ch };
  }

  function makeLabel(text, opt) {
    opt = opt || {};
    const t = makeTextTexture(text, opt);
    const mat = new THREE.SpriteMaterial({
      map: t.tex, transparent: true, depthWrite: false, depthTest: !opt.onTop,
      opacity: opt.opacity == null ? 0.94 : opt.opacity
    });
    const sp = new THREE.Sprite(mat);
    const h = opt.worldHeight || 0.056;
    sp.scale.set(h * t.aspect, h, 1);
    sp.userData.base = { x: sp.scale.x, y: sp.scale.y };
    sp.userData.baseOpacity = mat.opacity;
    if (opt.onTop) sp.renderOrder = 14;
    return sp;
  }

  /* ---------- core beliefs ---------- */
  const beliefObjs = {};
  if (!(DATA.beliefs || []).length) {
    const seedColor = colorOf('#e4bc72');
    const seedMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.055, 2),
      new THREE.MeshStandardMaterial({
        color: seedColor.clone().multiplyScalar(0.75), emissive: seedColor, emissiveIntensity: 0.55,
        roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.85, wireframe: false
      })
    );
    const seedHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: GLOW, color: seedColor, transparent: true, opacity: 0.52,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    seedHalo.scale.set(0.32, 0.32, 1);
    const seedLbl = makeLabel('观察起点 · 尚在积累', {
      fontSize: 30, worldHeight: 0.052, serif: true, color: '#f5e2ba',
      pill: true, pillBg: 'rgba(7,10,16,0.78)', pillBorder: 'rgba(228,188,114,0.38)', onTop: true
    });
    seedLbl.position.set(0, 0.12, 0);
    sphereGroup.add(seedMesh, seedHalo, seedLbl);
  }
  (DATA.beliefs || []).forEach((b) => {
    const pos = (BELIEF_POS[b.id] || new THREE.Vector3()).clone();
    const color = colorOf(b.color || '#f0c987');
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.048, 2),
      new THREE.MeshStandardMaterial({
        color: color.clone().multiplyScalar(0.88), emissive: color, emissiveIntensity: 0.85,
        roughness: 0.24, metalness: 0.14, flatShading: true
      })
    );
    mesh.position.copy(pos);
    mesh.userData = { kind: 'belief', id: b.id };
    root.add(mesh);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: GLOW, color, transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.scale.set(0.5, 0.5, 1);
    halo.position.copy(pos);
    root.add(halo);

    const label = makeLabel(b.name, {
      fontSize: 42, serif: true, letter: 3, worldHeight: 0.082, color: '#fff0d2',
      onTop: true, pill: true, pillBg: 'rgba(10,14,22,0.86)', pillBorder: 'rgba(228,188,114,0.55)'
    });
    const labelOffset = {
      CB1: new THREE.Vector3(0, 0.25, 0),
      CB2: new THREE.Vector3(-0.34, -0.20, 0.07)
    }[b.id] || new THREE.Vector3(0, 0.14, 0);
    label.position.copy(pos).add(labelOffset);
    label.userData = Object.assign(label.userData || {}, { kind: 'belief', id: b.id });
    root.add(label);

    const lead = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([pos.clone(), label.position.clone()]),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.34, depthWrite: false })
    );
    root.add(lead);

    beliefObjs[b.id] = { data: b, mesh, halo, label, pos, lead };
  });

  /* ---------- ghosts (旧命名) ---------- */
  const ghostObjs = [];
  GHOSTS.forEach((g) => {
    const pos = (BELIEF_POS[g.id] || new THREE.Vector3(0.17, -0.085, -0.05)).clone();
    const color = colorOf(g.color || '#9a9690');
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.044, 0.0055, 10, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 })
    );
    mesh.position.copy(pos);
    mesh.rotation.set(1.1, 0.5, 0.3);
    mesh.userData = { kind: 'ghost', id: g.id };
    root.add(mesh);

    const gHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    gHit.position.copy(pos);
    gHit.userData = { kind: 'ghost', id: g.id };
    root.add(gHit);

    const label = makeLabel(g.name + '（旧命名）', {
      fontSize: 32, serif: true, letter: 2, worldHeight: 0.058, color: '#cdc5b8',
      onTop: true, pill: true, pillBg: 'rgba(10,14,22,0.72)', pillBorder: 'rgba(160,154,145,0.36)'
    });
    label.position.copy(pos).add(new THREE.Vector3(0.22, -0.09, 0));
    label.userData = Object.assign(label.userData || {}, { kind: 'ghost', id: g.id });
    root.add(label);

    const target = beliefObjs[g.target] ? beliefObjs[g.target].pos : new THREE.Vector3();
    const ln = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([pos.clone(), target.clone()]),
      new THREE.LineDashedMaterial({ color, transparent: true, opacity: 0.55, dashSize: 0.015, gapSize: 0.01 })
    );
    ln.computeLineDistances();
    root.add(ln);

    ghostObjs.push({ data: g, mesh, label, pos, color, ln });
  });

  /* ---------- Fibonacci sphere helper ---------- */
  const fib = (n, i) => {
    const gr = (1 + Math.sqrt(5)) / 2;
    const phi = Math.acos(1 - 2 * (i + 0.5) / n);
    const theta = 2 * Math.PI * i / gr;
    return new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
  };

  /* ---------- pattern lines ---------- */
  const lines = [];
  const nodeIndex = {};

  (DATA.lines || []).forEach((line, li) => {
    const base = fib(DATA.lines.length, li);
    const color = colorOf(line.color || '#e07a52');
    const obj = { data: line, color, nodes: [], curve: null, tube: null, particles: [], labelTick: null };
    const pts = [];

    (line.stages || []).forEach((st, si) => {
      const dir = base.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.095 * si + li * 0.015);
      const p = dir.multiplyScalar(STAGE_R[si]);
      const nColor = lerpColor(color, WHITE, 0.04 + si * 0.07);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.019 - si * 0.0014, 18, 14),
        new THREE.MeshStandardMaterial({
          color: nColor.clone().multiplyScalar(0.92), emissive: nColor, emissiveIntensity: 0.58,
          roughness: 0.28, metalness: 0.16, transparent: true
        })
      );
      mesh.position.copy(p);
      mesh.userData = { kind: 'node', id: st.id, lineId: line.id, stage: si };
      root.add(mesh);
      nodeIndex[st.id] = mesh;

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: GLOW, color: nColor, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      halo.scale.set(0.14, 0.14, 1);
      halo.position.copy(p);
      root.add(halo);

      const lbl = makeLabel(st.label, {
        fontSize: 32, letter: 1, worldHeight: 0.046, color: '#f7efe1',
        onTop: true, pill: true, pillBg: 'rgba(8,12,20,0.88)', pillBorder: 'rgba(228,188,114,0.45)'
      });
      lbl.position.copy(p).add(new THREE.Vector3(0, 0.045, 0));
      lbl.visible = false;
      root.add(lbl);

      obj.nodes.push({ data: st, mesh, halo, label: lbl, line, color: nColor, stage: si, pos: p });
      pts.push(p);
    });

    const bpos = (BELIEF_POS[line.belief] || new THREE.Vector3()).clone();
    pts.push(bpos);
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
    obj.curve = curve;

    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 140, 0.0044, 6, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.52, depthWrite: false })
    );
    tube.userData = { kind: 'lineTube', id: line.id };
    root.add(tube);
    obj.tube = tube;

    if (line.belief2 && BELIEF_POS[line.belief2]) {
      const c2 = new THREE.CatmullRomCurve3([pts[pts.length - 2].clone(), BELIEF_POS[line.belief2].clone()], false, 'catmullrom', 0.5);
      const t2 = new THREE.Mesh(
        new THREE.TubeGeometry(c2, 28, 0.0018, 4, false),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false })
      );
      root.add(t2);
      obj.belief2Tube = t2;
    }

    for (let k = 0; k < 3; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: GLOW, color, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      sp.scale.set(0.028, 0.028, 1);
      root.add(sp);
      obj.particles.push({ sp, offset: k / 3 + Math.random() * 0.05, speed: 0.036 + Math.random() * 0.012 });
    }

    // Non-colliding radial outer pill label + hairline tick
    const anchor = pts[0].clone();
    const lblPos = anchor.clone().multiplyScalar(1.165);
    const label = makeLabel(line.name, {
      fontSize: 36, serif: true, letter: 1.8, worldHeight: 0.068,
      color: '#f5ede0', opacity: 0.94, pill: true,
      pillBg: 'rgba(8,12,20,0.82)', pillBorder: '#' + color.getHexString()
    });
    label.position.copy(lblPos);
    label.userData = Object.assign(label.userData || {}, { kind: 'lineLabel', id: line.id, anchor });
    root.add(label);
    obj.label = label;

    const tick = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([anchor.clone().multiplyScalar(1.025), anchor.clone().multiplyScalar(1.115)]),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.42, depthWrite: false })
    );
    root.add(tick);
    obj.labelTick = tick;

    lines.push(obj);
  });

  /* ---------- cross links ---------- */
  const linkObjs = [];
  (DATA.links || []).forEach((lk) => {
    const a = nodeIndex[lk.a], b = nodeIndex[lk.b];
    if (!a || !b) return;
    const pa = a.position.clone(), pb = b.position.clone();
    const mid = pa.clone().add(pb).multiplyScalar(0.5);
    const bulge = Math.max(pa.length(), pb.length()) * 0.16 + 0.06;
    const midOut = mid.clone().normalize().multiplyScalar(mid.length() + bulge * (1 - Math.min(1, mid.length())));
    const curve = new THREE.QuadraticBezierCurve3(pa, midOut, pb);
    const color = colorOf(TYPE_COLORS[lk.type] || '#e4bc72');
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 60, 0.0023, 4, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.30, depthWrite: false })
    );
    mesh.userData = { kind: 'link', id: lk.id };
    root.add(mesh);
    linkObjs.push({ data: lk, mesh, color, a: a.userData.id, b: b.userData.id, baseOpacity: 0.30 });
  });

  /* ---------- exits (clickable golden breakthrough diamonds) ---------- */
  const exitObjs = [];
  (DATA.lines || []).forEach((line) => {
    if (!line.exit) return;
    const obj = lines.find((l) => l.data.id === line.id);
    if (!obj || !obj.nodes[4]) return;
    const anchor = obj.nodes[4].pos.clone();
    const out = anchor.clone().normalize().multiplyScalar(1.09);
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.LineCurve3(anchor, out), 12, 0.0018, 4, false),
      new THREE.MeshBasicMaterial({ color: 0x6ec498, transparent: true, opacity: 0, depthWrite: false })
    );
    mesh.visible = false;
    root.add(mesh);
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.023, 0),
      new THREE.MeshBasicMaterial({ color: 0x7fe0ae, transparent: true, opacity: 0 })
    );
    diamond.position.copy(out);
    diamond.visible = false;
    diamond.userData = { kind: 'exit', id: line.id };
    root.add(diamond);
    exitObjs.push({ line, mesh, diamond, out, anchor });
  });

  /* ---------- dots (195 scatter dots) ---------- */
  const dotObjs = [];
  const dotIndex = {};
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function unitFrom(h) {
    const a = (h % 10000) / 10000;
    const b = ((h >>> 8) % 10000) / 10000;
    const phi = Math.acos(2 * a - 1);
    const theta = 2 * Math.PI * b;
    return new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
  }

  DOTS.forEach((d) => {
    const h = hashStr(d.id + (d.title || ''));
    const dir = unitFrom(h);
    let pos, parent = null, beliefParent = null;
    if (d.attach && nodeIndex[d.attach.line + 'S' + d.attach.stage]) {
      parent = nodeIndex[d.attach.line + 'S' + d.attach.stage];
      pos = parent.position.clone().add(dir.clone().multiplyScalar(0.055));
    } else if (d.belief && beliefObjs[d.belief]) {
      beliefParent = beliefObjs[d.belief];
      pos = beliefParent.pos.clone().add(dir.clone().multiplyScalar(0.135));
    } else if (d.status === 'resource') {
      pos = dir.clone().multiplyScalar(1.095 + ((h >>> 4) % 100) / 100 * 0.055);
    } else {
      pos = dir.clone().multiplyScalar(1.26 + ((h >>> 4) % 100) / 100 * 0.24);
    }
    const color = colorOf(DOT_COLORS[d.status] || '#8e96a6');
    const isQ = d.status === 'question';
    const isRes = d.status === 'resource';
    const geo = isQ
      ? new THREE.OctahedronGeometry(0.013, 0)
      : (isRes ? new THREE.OctahedronGeometry(0.012, 0) : new THREE.SphereGeometry(0.0105, 10, 8));
    const mat = isQ
      ? new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.9 })
      : new THREE.MeshBasicMaterial({ color, transparent: true, opacity: isRes ? 0.88 : 0.66 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.userData = { kind: 'dot', id: d.id };
    root.add(mesh);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 8, 6),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.copy(pos);
    hit.userData = { kind: 'dot', id: d.id };
    root.add(hit);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: GLOW, color, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.scale.set(0.085, 0.085, 1);
    halo.position.copy(pos);
    root.add(halo);

    let lineMesh = null;
    if (parent || beliefParent) {
      const from = parent ? parent.position : beliefParent.pos;
      lineMesh = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([from.clone(), pos.clone()]),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: parent ? 0.24 : 0.18 })
      );
      root.add(lineMesh);
    }

    const rec = {
      data: d, mesh, halo, line: lineMesh, hit, parent,
      pos: pos.clone(), basePos: pos.clone(), color,
      phase: (h % 628) / 100, drift: !parent && !d.belief
    };
    dotObjs.push(rec);
    dotIndex[d.id] = rec;
  });

  /* ---------- 17 Distant Isomorphic Pair Arcs ---------- */
  const pairObjs = [];
  PAIRS.forEach((p, idx) => {
    const ra = dotIndex[p.a], rb = dotIndex[p.b];
    if (!ra || !rb) return;
    const pa = ra.basePos.clone(), pb = rb.basePos.clone();
    const mid = pa.clone().add(pb).multiplyScalar(0.5);
    const len = mid.length() || 0.1;
    const ctrl = mid.clone().normalize().multiplyScalar(Math.max(1.38, len + 0.36));
    const curve = new THREE.QuadraticBezierCurve3(pa, ctrl, pb);
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 52, 0.0022, 4, false),
      new THREE.MeshBasicMaterial({ color: 0xe4bc72, transparent: true, opacity: 0, depthWrite: false })
    );
    mesh.visible = false;
    mesh.userData = { kind: 'pair', id: idx };
    root.add(mesh);
    pairObjs.push({ idx, data: p, a: ra, b: rb, mesh });
  });

  /* ---------- Celestial Starfield & Armillary Rings ---------- */
  const starGeo = new THREE.BufferGeometry();
  const starCount = 1100;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const v = fib(starCount, i).multiplyScalar(2.3 + Math.random() * 4.8);
    starPos[i * 3] = v.x; starPos[i * 3 + 1] = v.y; starPos[i * 3 + 2] = v.z;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xdce5f5, size: 0.011, transparent: true, opacity: 0.48, sizeAttenuation: true, depthWrite: false
  }));
  scene.add(stars);

  (function buildArmillary() {
    const R = 1.18, MER = 24, PAR = 9, SEG = 64;
    const verts = [];
    const push = (a, b) => verts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    for (let m = 0; m < MER; m++) {
      const lon = (m / MER) * Math.PI * 2;
      let prev = null;
      for (let i = 0; i <= SEG; i++) {
        const lat = -Math.PI / 2 + (i / SEG) * Math.PI;
        const v = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).multiplyScalar(R);
        if (prev) push(prev, v);
        prev = v;
      }
    }
    for (let p = 1; p < PAR; p++) {
      const lat = -Math.PI / 2 + (p / PAR) * Math.PI;
      const r = Math.cos(lat) * R, y = Math.sin(lat) * R;
      let prev = null;
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * Math.PI * 2;
        const v = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        if (prev) push(prev, v);
        prev = v;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    sphereGroup.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x8ea3c7, transparent: true, opacity: 0.045, depthWrite: false })));

    const ringMat = new THREE.LineBasicMaterial({ color: 0xe4bc72, transparent: true, opacity: 0.075, depthWrite: false });
    STAGE_R.forEach((r) => {
      const pts = [];
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      }
      sphereGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
    });
  })();

  /* ---------- Camera & framing ---------- */
  const view = { w: window.innerWidth, h: window.innerHeight, shift: -0.04, target: -0.04 };
  function applyCamera() {
    const sp = Math.sin(cam.phi), cp = Math.cos(cam.phi);
    camera.position.set(cam.radius * sp * Math.sin(cam.theta), cam.radius * cp, cam.radius * sp * Math.cos(cam.theta));
    camera.lookAt(0, 0, 0);
  }
  function applyView() {
    if (view.w > 1160) {
      view.target = panel.classList.contains('open') ? -0.14 : -0.04;
    } else {
      camera.clearViewOffset();
    }
  }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view.w = w; view.h = h;
    applyView();
  }
  window.addEventListener('resize', resize);
  resize();
  applyCamera();

  function focusOn(pos, inner) {
    if (!pos || pos.lengthSq() < 1e-6) return;
    const d = pos.clone().normalize();
    state.focusMode = true;
    cam.tPhi = Math.max(0.32, Math.min(Math.PI - 0.32, Math.acos(d.y)));
    cam.tTheta = Math.atan2(d.x, d.z);
    cam.tRadius = inner ? 2.45 : 3.0;
  }

  function resetCamera() {
    cam.tTheta = DEFAULT_CAM.theta;
    cam.tPhi = DEFAULT_CAM.phi;
    cam.tRadius = window.innerWidth < 700 ? 5.2 : 3.55;
    state.focusMode = false;
    state.lastInteract = performance.now();
  }

  /* ---------- Orbit & Raycast ---------- */
  let dragging = false, lastX = 0, lastY = 0, moved = 0, downTime = 0;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; moved = 0; downTime = performance.now();
    lastX = e.clientX; lastY = e.clientY;
    canvas.classList.add('dragging');
    canvas.setPointerCapture(e.pointerId);
    state.lastInteract = performance.now();
    state.focusMode = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      cam.tTheta -= dx * 0.0052;
      cam.tPhi = Math.max(0.18, Math.min(Math.PI - 0.18, cam.tPhi - dy * 0.0048));
      state.lastInteract = performance.now();
    } else {
      onHover(e);
    }
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove('dragging');
    if (moved < 6 && performance.now() - downTime < 600) onClick(e);
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', (e) => {
    if (state.view !== 'globe') return;
    e.preventDefault();
    cam.tRadius = Math.max(1.55, Math.min(5.6, cam.tRadius * (1 + e.deltaY * 0.00085)));
    state.lastInteract = performance.now();
  }, { passive: false });

  let pinch = null;
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) pinch = { d: Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY), r: cam.tRadius };
  }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    if (pinch && e.touches.length === 2) {
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      cam.tRadius = Math.max(1.55, Math.min(5.6, pinch.r * pinch.d / Math.max(1, d)));
      state.lastInteract = performance.now();
    }
  }, { passive: true });
  canvas.addEventListener('touchend', () => { pinch = null; }, { passive: true });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(root.children, true);
    for (const h of hits) {
      const o = h.object;
      if (!o.visible) continue;
      const k = o.userData && o.userData.kind;
      if (!k || k === 'lineTube') continue;
      if (k === 'link' && (!state.showLinks || o.material.opacity < 0.08)) continue;
      if (k === 'pair' && o.material.opacity < 0.08) continue;
      return { obj: o, point: h.point };
    }
    return null;
  }

  let hoverRaf = 0;
  function onHover(e) {
    if (hoverRaf || state.view !== 'globe') return;
    hoverRaf = requestAnimationFrame(() => {
      hoverRaf = 0;
      const hit = pick(e);
      setHover(hit ? hit.obj : null, e);
    });
  }
  function setHover(obj, e) {
    if (state.hovered === obj) { if (obj) moveTip(e); return; }
    state.hovered = obj;
    canvas.style.cursor = obj ? 'pointer' : 'grab';
    if (!obj) { tip.classList.remove('show'); return; }
    const k = obj.userData.kind;
    if (k === 'node') {
      const line = DATA.lines.find((l) => l.id === obj.userData.lineId);
      const st = line.stages[obj.userData.stage];
      showTip(`<span class="tl">${esc(line.name)} · 第 ${obj.userData.stage + 1} 层 · ${esc(LAYERS[obj.userData.stage].name)}</span>${esc(st.label)}`, e);
    } else if (k === 'lineLabel') {
      const line = DATA.lines.find((l) => l.id === obj.userData.id);
      showTip(`<span class="tl">模式线 · ${esc(line.domain)}</span>${esc(line.name)}`, e);
    } else if (k === 'belief') {
      const b = DATA.beliefs.find((x) => x.id === obj.userData.id);
      showTip(`<span class="tl">核心信念</span>${esc(b.name)}`, e);
    } else if (k === 'ghost') {
      const g = GHOSTS.find((x) => x.id === obj.userData.id);
      showTip(`<span class="tl">待复核 · 旧命名</span>${esc(g.name)}`, e);
    } else if (k === 'dot') {
      const d = DOTS.find((x) => x.id === obj.userData.id);
      showTip(`<span class="tl">散点 · ${esc(dotStatusName(d.status))}</span>${esc(d.title)}`, e);
    } else if (k === 'link') {
      const lk = DATA.links.find((x) => x.id === obj.userData.id);
      showTip(`<span class="tl">跨线连接 · ${esc(lk.type)}</span>${esc(nodeTitle(lk.a))} ↔ ${esc(nodeTitle(lk.b))}`, e);
    } else if (k === 'exit') {
      const line = DATA.lines.find((l) => l.id === obj.userData.id);
      showTip(`<span class="tl">缝隙 · 破局新动作</span>${esc(line.name)}`, e);
    } else if (k === 'pair') {
      const p = PAIRS[obj.userData.id];
      showTip(`<span class="tl">远距离同性质</span>${esc(dotTitle(p.a))} ↔ ${esc(dotTitle(p.b))}`, e);
    }
  }
  function showTip(html, e) { tip.innerHTML = html; tip.classList.add('show'); moveTip(e); }
  function moveTip(e) {
    if (!e) return;
    let x = e.clientX + 16, y = e.clientY + 16;
    if (x + 310 > window.innerWidth) x = e.clientX - 310;
    if (y + 90 > window.innerHeight) y = e.clientY - 80;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function onClick(e) {
    const hit = pick(e);
    if (!hit) return;
    const u = hit.obj.userData;
    if (u.kind === 'node') selectNode(u.id, true);
    else if (u.kind === 'lineLabel' || u.kind === 'exit') selectLine(u.id, true);
    else if (u.kind === 'belief') selectBelief(u.id, true);
    else if (u.kind === 'ghost') selectGhost(u.id, true);
    else if (u.kind === 'dot') selectDot(u.id, true);
    else if (u.kind === 'link') selectLink(u.id);
    else if (u.kind === 'pair') selectPair(u.id, true);
  }

  /* ---------- Utilities ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
  function shortPath(p) {
    if (!p) return '';
    const parts = p.split(/[\\/]/);
    if (window.innerWidth < 700) {
      const base = parts[parts.length - 1] || p;
      return base.length > 26 ? base.slice(0, 24) + '…' : base;
    }
    return parts.length > 2 ? '…/' + parts.slice(-2).join('/') : p;
  }
  function srcLine(s) {
    if (!s || !s.source) return '';
    return `<span class="src"><a href="#" data-src="${esc(s.source)}" title="点击复制完整路径：${esc(s.source)}">${esc(shortPath(s.source))}${s.lines ? ':' + esc(s.lines) : ''}</a></span>`;
  }
  function quoteBlock(q, src) {
    if (!q) return '';
    return `<div class="quote">「${esc(q)}」${srcLine(src)}</div>`;
  }
  function lineName(id) { const l = (DATA.lines || []).find((x) => x.id === id); return l ? l.name : id; }
  function stageLabel(lineId, si) { const l = (DATA.lines || []).find((x) => x.id === lineId); return l && l.stages[si - 1] ? l.stages[si - 1].label : ''; }
  function dotTitle(id) { const r = dotIndex[id]; return r ? r.data.title : id; }
  function nodeTitle(id) {
    const n = nodeIndex[id];
    if (!n) return id;
    const line = DATA.lines.find((l) => l.id === n.userData.lineId);
    return line ? `${line.name} · ${line.stages[n.userData.stage].label}` : id;
  }
  function stageText(id) {
    const n = nodeIndex[id];
    if (!n) return '';
    const line = DATA.lines.find((l) => l.id === n.userData.lineId);
    return line ? (line.stages[n.userData.stage].text || '') : '';
  }

  /* ---------- View Switching ---------- */
  function setView(v) {
    state.view = v;
    document.body.setAttribute('data-view', v);
    $$('[data-view-btn]').forEach((b) => {
      const active = b.dataset.viewBtn === v;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    $('#matrixview').setAttribute('aria-hidden', String(v !== 'matrix'));
    $('#listview').setAttribute('aria-hidden', String(v !== 'list'));
    if (v === 'matrix') renderMatrix();
    if (v === 'list') renderList(state.listTab);
    if (v !== 'globe') {
      stopWalk();
      railEl.classList.remove('mobile-open');
    }
    updatePanelHeaderActions();
    applyView();
  }
  $$('[data-view-btn]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.viewBtn)));

  /* ---------- History Stack & Selection ---------- */
  function pushHistory() {
    if (!state.selectedKind) return;
    const snap = { kind: state.selectedKind, id: state.selected };
    const top = state.history[state.history.length - 1];
    if (!top || top.kind !== snap.kind || top.id !== snap.id) {
      state.history.push(snap);
      if (state.history.length > 24) state.history.shift();
    }
  }
  function updatePanelHeaderActions() {
    pBack.hidden = state.history.length === 0;
    const canLocate = state.view !== 'globe' && ['node', 'line', 'belief', 'ghost', 'dot', 'cluster', 'pair'].includes(state.selectedKind);
    pLocate.hidden = !canLocate;
  }
  pBack.addEventListener('click', () => {
    const prev = state.history.pop();
    if (!prev) return;
    restoreSelection(prev.kind, prev.id, true);
  });
  pLocate.addEventListener('click', () => {
    const k = state.selectedKind, id = state.selected;
    setView('globe');
    restoreSelection(k, id, true);
  });
  function restoreSelection(kind, id, skipHistory) {
    if (kind === 'node') selectNode(id, true, skipHistory);
    else if (kind === 'line') selectLine(id, true, skipHistory);
    else if (kind === 'belief') selectBelief(id, true, skipHistory);
    else if (kind === 'ghost') selectGhost(id, true, skipHistory);
    else if (kind === 'dot') selectDot(id, true, skipHistory);
    else if (kind === 'link') selectLink(id, skipHistory);
    else if (kind === 'cluster') selectCluster(id, skipHistory);
    else if (kind === 'pair') selectPair(id, true, skipHistory);
    else if (kind === 'dotindex') openDotIndex(id, skipHistory);
    else if (kind === 'candidates') openCandidateIndex(skipHistory);
  }

  function clearSelection() {
    stopWalk();
    state.selected = null; state.selectedKind = null;
    state.activeLine = null; state.activeStage = null;
    state.activeBelief = null; state.activeDot = null;
    state.activeCluster = null; state.activePairIdx = null;
    state.history = [];
    panel.classList.remove('open');
    updateWalkBar();
    updateStatusPill();
    updatePanelHeaderActions();
    applyView();
    $$('.item.active').forEach((el) => el.classList.remove('active'));
  }

  function openPanelCommon(skipHistory) {
    if (!skipHistory) pushHistory();
    panel.classList.add('open');
    railEl.classList.remove('mobile-open');
    updatePanelHeaderActions();
    updateWalkBar();
    updateStatusPill();
    applyView();
  }

  function selectNode(id, focus, skipHistory) {
    const node = nodeIndex[id];
    if (!node) return;
    const line = DATA.lines.find((l) => l.id === node.userData.lineId);
    const si = node.userData.stage;
    const st = line.stages[si];
    if (!skipHistory) pushHistory();
    state.selected = id; state.selectedKind = 'node';
    state.activeLine = line.id; state.activeStage = si;
    state.activeBelief = null; state.activeDot = null; state.activeCluster = null; state.activePairIdx = null;
    renderNodePanel(line, st, si);
    openPanelCommon(true);
    markRail(line.id, 'line');
    if (focus && state.view === 'globe') focusOn(node.position, node.position.length() < 0.42);
  }

  function selectLine(id, focus, skipHistory) {
    const line = DATA.lines.find((l) => l.id === id);
    if (!line) return;
    if (!skipHistory) pushHistory();
    state.selected = id; state.selectedKind = 'line';
    state.activeLine = id; state.activeStage = null;
    state.activeBelief = null; state.activeDot = null; state.activeCluster = null; state.activePairIdx = null;
    renderLinePanel(line);
    openPanelCommon(true);
    markRail(id, 'line');
    if (focus && state.view === 'globe') {
      const obj = lines.find((l) => l.data.id === id);
      if (obj && obj.nodes[2]) focusOn(obj.nodes[2].pos, false);
    }
  }

  function selectBelief(id, focus, skipHistory) {
    const b = DATA.beliefs.find((x) => x.id === id);
    if (!b) return;
    if (!skipHistory) pushHistory();
    state.selected = id; state.selectedKind = 'belief';
    state.activeBelief = id; state.activeLine = null; state.activeStage = null;
    state.activeDot = null; state.activeCluster = null; state.activePairIdx = null;
    renderBeliefPanel(b);
    openPanelCommon(true);
    markRail(id, 'belief');
    if (focus && state.view === 'globe' && BELIEF_POS[id]) focusOn(BELIEF_POS[id], true);
  }

  function selectGhost(id, focus, skipHistory) {
    const rec = ghostObjs.find((x) => x.data.id === id);
    if (!rec) return;
    if (!skipHistory) pushHistory();
    state.selected = id; state.selectedKind = 'ghost';
    state.activeLine = null; state.activeStage = null; state.activeBelief = null;
    state.activeDot = null; state.activeCluster = null; state.activePairIdx = null;
    renderGhostPanel(rec.data);
    openPanelCommon(true);
    if (focus && state.view === 'globe') focusOn(rec.pos, true);
  }

  function selectDot(id, focus, skipHistory) {
    const rec = dotIndex[id];
    if (!rec) return;
    if (!skipHistory) pushHistory();
    state.selected = id; state.selectedKind = 'dot';
    state.activeDot = id; state.activeLine = null; state.activeStage = null;
    state.activeBelief = null; state.activeCluster = null; state.activePairIdx = null;
    if (!state.showDots) {
      state.showDots = true;
      $('#btn-dots').setAttribute('aria-pressed', 'true');
    }
    renderDotPanel(rec.data);
    openPanelCommon(true);
    if (focus && state.view === 'globe') focusOn(rec.mesh.position, rec.mesh.position.length() < 0.5);
  }

  function selectLink(id, skipHistory) {
    const lk = DATA.links.find((x) => x.id === id);
    if (!lk) return;
    if (!skipHistory) pushHistory();
    state.selected = id; state.selectedKind = 'link';
    state.activeLine = null; state.activeStage = null; state.activeBelief = null;
    state.activeDot = null; state.activeCluster = null; state.activePairIdx = null;
    if (!state.showLinks) {
      state.showLinks = true;
      $('#btn-links').setAttribute('aria-pressed', 'true');
    }
    renderLinkPanel(lk);
    openPanelCommon(true);
    const a = nodeIndex[lk.a], b = nodeIndex[lk.b];
    if (a && b && state.view === 'globe') focusOn(a.position.clone().add(b.position).multiplyScalar(0.5), false);
  }

  function selectCluster(id, skipHistory) {
    const k = CLUSTERS.find((x) => x.id === id);
    if (!k) return;
    if (!skipHistory) pushHistory();
    state.selected = id; state.selectedKind = 'cluster';
    state.activeCluster = id; state.activeLine = null; state.activeStage = null;
    state.activeBelief = null; state.activeDot = null; state.activePairIdx = null;
    if (!state.showDots) {
      state.showDots = true;
      $('#btn-dots').setAttribute('aria-pressed', 'true');
    }
    setView('globe');
    renderClusterPanel(k);
    openPanelCommon(true);
    const members = (k.members || []).map((mid) => dotIndex[mid]).filter(Boolean);
    if (members.length) {
      const c = new THREE.Vector3();
      members.forEach((r) => c.add(r.basePos));
      c.multiplyScalar(1 / members.length);
      focusOn(c, c.length() < 0.55);
    }
  }

  function selectPair(idx, focus, skipHistory) {
    const p = PAIRS[idx];
    if (!p) return;
    if (!skipHistory) pushHistory();
    state.selected = idx; state.selectedKind = 'pair';
    state.activePairIdx = idx; state.activeLine = null; state.activeStage = null;
    state.activeBelief = null; state.activeDot = null; state.activeCluster = null;
    if (!state.showDots) {
      state.showDots = true;
      $('#btn-dots').setAttribute('aria-pressed', 'true');
    }
    if (focus) setView('globe');
    renderPairPanel(p, idx);
    openPanelCommon(true);
    const po = pairObjs.find((x) => x.idx === idx);
    if (po && state.view === 'globe') {
      const mid = po.a.basePos.clone().add(po.b.basePos).multiplyScalar(0.5);
      focusOn(mid.lengthSq() > 0.01 ? mid : po.a.basePos, false);
    }
  }

  function openDotIndex(status, skipHistory) {
    if (!skipHistory) pushHistory();
    state.selected = status || 'all'; state.selectedKind = 'dotindex';
    state.activeLine = null; state.activeStage = null; state.activeBelief = null;
    state.activeCluster = null; state.activePairIdx = null;
    renderDotIndex(status === 'all' ? null : status);
    openPanelCommon(true);
  }

  function openCandidateIndex(skipHistory) {
    if (!skipHistory) pushHistory();
    state.selected = 'candidates'; state.selectedKind = 'candidates';
    state.activeLine = null; state.activeStage = null; state.activeBelief = null;
    state.activeCluster = null; state.activePairIdx = null;
    renderCandidateIndex();
    openPanelCommon(true);
  }

  /* ---------- Guided 6-Stage Walkthrough ---------- */
  function updateWalkBar() {
    const bar = $('#walk-bar');
    if (!state.activeLine || state.view !== 'globe') {
      bar.hidden = true;
      stopWalk();
      return;
    }
    const line = DATA.lines.find((l) => l.id === state.activeLine);
    if (!line) { bar.hidden = true; return; }
    bar.hidden = false;
    const stepsEl = $('#walk-steps');
    stepsEl.innerHTML = line.stages.map((st, si) =>
      `<button class="wstep${state.activeStage === si ? ' active' : ''}" data-ws="${si}" title="${esc(st.label)}">${si + 1} ${esc(LAYERS[si].short)}</button>`
    ).join('');
    stepsEl.querySelectorAll('[data-ws]').forEach((b) => {
      b.addEventListener('click', () => {
        stopWalk();
        const si = parseInt(b.dataset.ws, 10);
        selectNode(line.stages[si].id, true);
      });
    });
  }
  function stepWalk(delta) {
    if (!state.activeLine) return;
    const line = DATA.lines.find((l) => l.id === state.activeLine);
    if (!line) return;
    const cur = state.activeStage == null ? (delta > 0 ? -1 : line.stages.length) : state.activeStage;
    const next = (cur + delta + line.stages.length) % line.stages.length;
    selectNode(line.stages[next].id, true);
  }
  function stopWalk() {
    if (state.walkTimer) {
      clearInterval(state.walkTimer);
      state.walkTimer = null;
    }
    const btn = $('#walk-play');
    if (btn) { btn.classList.remove('running'); btn.textContent = '▶ 巡游'; }
  }
  $('#walk-prev').addEventListener('click', () => { stopWalk(); stepWalk(-1); });
  $('#walk-next').addEventListener('click', () => { stopWalk(); stepWalk(1); });
  $('#walk-play').addEventListener('click', () => {
    if (state.walkTimer) { stopWalk(); return; }
    if (!state.activeLine) return;
    const btn = $('#walk-play');
    btn.classList.add('running');
    btn.textContent = '⏸ 停止';
    if (state.activeStage == null) stepWalk(1);
    state.walkTimer = setInterval(() => {
      if (!state.activeLine || state.view !== 'globe') { stopWalk(); return; }
      const line = DATA.lines.find((l) => l.id === state.activeLine);
      if (state.activeStage >= line.stages.length - 1) { stopWalk(); return; }
      stepWalk(1);
    }, 2600);
  });

  /* ---------- Active Filter Status Pill ---------- */
  function updateStatusPill() {
    const parts = [];
    if (state.layerFocus !== 'all') {
      const l = LAYERS.find((x) => x.key === state.layerFocus);
      if (l) parts.push('切层：' + l.name);
    }
    if (state.filter !== 'all') parts.push('场景：' + state.filter);
    if (state.dotFilter !== 'all') parts.push('散点：' + dotStatusName(state.dotFilter));
    if (state.activeCluster) {
      const k = CLUSTERS.find((x) => x.id === state.activeCluster);
      if (k) parts.push('高亮簇：' + k.name);
    }
    if (state.activePairIdx != null) parts.push('远距离同性质对照');
    const pill = $('#status-pill');
    if (parts.length) {
      $('#status-pill-text').textContent = parts.join(' · ');
      pill.hidden = false;
    } else {
      pill.hidden = true;
    }
  }
  $('#status-pill-clear').addEventListener('click', () => {
    state.layerFocus = 'all';
    state.filter = 'all';
    state.dotFilter = 'all';
    state.activeCluster = null;
    state.activePairIdx = null;
    syncDomainUI();
    syncDotFilterUI();
    syncLayerUI();
    updateStatusPill();
  });

  /* ---------- Panel Renderers ---------- */
  function attributionBadges(d) {
    const chips = [];
    if (d.attribution) {
      const cls = d.attribution.includes('妻子') ? 'wife' : (d.attribution.includes('本人') ? 'self' : '');
      chips.push(`<span class="attr-badge ${cls}">归属：${esc(d.attribution)}</span>`);
    }
    if (d.evidence_type) chips.push(`<span class="attr-badge">${esc(d.evidence_type)}</span>`);
    if (d.status === 'resource') chips.push(`<span class="attr-badge res">反证 · 已经做到</span>`);
    return chips.length ? `<div class="attr-row">${chips.join('')}</div>` : '';
  }

  function renderNodePanel(line, st, si) {
    pEyebrow.innerHTML = `${esc(line.name)} <span class="lyr">· 第 ${si + 1} 层 · ${esc(LAYERS[si].name)}</span>`;
    pTitle.textContent = st.label;
    let html = `<div class="stage-mini-bar">${line.stages.map((s, idx) =>
      `<button class="smb${idx === si ? ' current' : ''}" data-node="${s.id}" title="${esc(s.label)}"><b>${idx + 1}</b><span>${esc(LAYERS[idx].short)}</span></button>`
    ).join('')}</div>`;
    if (st.text) html += `<p class="mech">${esc(st.text)}</p>`;
    html += quoteBlock(st.quote, st);
    if (st.tags && st.tags.length) html += `<div class="tags">${st.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>`;

    const attached = DOTS.filter((d) => d.attach && d.attach.line === line.id && Number(d.attach.stage) === si + 1);
    if (attached.length) {
      html += `<div class="sect"><div class="st">挂在这一层的散点 · ${attached.length}</div>` +
        attached.map((d) => `<div class="rel" data-dot="${d.id}"><span class="rline" style="background:${DOT_COLORS[d.status] || '#8e96a6'}"></span>
          <span class="rt"><span class="rk">${esc(d.theme || '')} · ${esc(dotStatusName(d.status))}</span><span class="rn">${esc(d.title)}</span>
          <span class="rm">${esc((d.text || '').slice(0, 64))}</span></span></div>`).join('') + `</div>`;
    }

    const next = line.stages[si + 1];
    if (next) {
      html += `<div class="sect"><div class="st">沿线深入下一步</div>
        <div class="rel" data-node="${next.id}"><span class="rline" style="background:${line.color}"></span>
        <span class="rt"><span class="rk">第 ${si + 2} 层 · ${esc(LAYERS[si + 1].name)}</span><span class="rn">${esc(next.label)}</span>
        <span class="rm">${esc(next.text || '')}</span></span></div></div>`;
    }
    const rels = (DATA.links || []).filter((l) => l.a === st.id || l.b === st.id);
    if (rels.length) {
      html += `<div class="sect"><div class="st">跨线连接 · ${rels.length}</div>` +
        rels.map((lk) => {
          const otherId = lk.a === st.id ? lk.b : lk.a;
          return `<div class="rel" data-link="${lk.id}"><span class="rline" style="background:${TYPE_COLORS[lk.type] || '#e4bc72'}"></span>
            <span class="rt"><span class="rk">${esc(lk.type)}</span><span class="rn">${esc(nodeTitle(otherId))}</span>
            <span class="rm">${esc(lk.note || '')}</span></span></div>`;
        }).join('') + `</div>`;
    }
    html += `<div class="sect"><div class="st">所属完整模式线</div>
      <div class="rel" data-line="${line.id}"><span class="rline" style="background:${line.color}"></span>
      <span class="rt"><span class="rk">${esc(line.domain)}</span><span class="rn">${esc(line.name)}</span>
      <span class="rm">${esc(line.gist || '')}</span></span></div></div>`;
    html += beliefFoot(line);
    pBody.innerHTML = html;
    bindRels();
    pBody.scrollTop = 0;
  }

  function beliefFoot(line) {
    const b = (DATA.beliefs || []).find((x) => x.id === line.belief);
    let html = `<div class="sect"><div class="st">通向核心信念</div>`;
    if (b) html += relBelief(b, '终点');
    if (line.belief2) {
      const b2 = DATA.beliefs.find((x) => x.id === line.belief2);
      if (b2) html += relBelief(b2, '另一端');
    }
    return html + `</div>`;
  }
  function relBelief(b, tag) {
    return `<div class="rel" data-belief="${b.id}"><span class="rline" style="background:${b.color}"></span>
      <span class="rt"><span class="rk">${esc(tag)} · 核心信念</span><span class="rn">${esc(b.name)}</span>
      <span class="rm">${esc(b.short || '')}</span></span></div>`;
  }

  function renderLinePanel(line) {
    pEyebrow.innerHTML = `模式线 · ${esc(line.domain)} <span class="lyr">· ${line.stages.length} 层</span>`;
    pTitle.textContent = line.name;
    let html = `<p class="mech">${esc(line.gist || '')}</p>`;
    if (line.note) html += `<p class="dotnote">${esc(line.note)}</p>`;
    if (line.strength) html += `<p class="strength">${esc(line.strength)}${line.formerBelief ? ' · 原记为「' + esc(line.formerBelief) + '」' : ''}</p>`;
    if (line.caution) html += `<p class="caution">${esc(line.caution)}</p>`;
    html += `<div class="sect"><div class="st">六层路径（点任意层直达原文）</div><div class="stage-list">` +
      line.stages.map((st, i) => `<div class="stage" data-node="${st.id}"><span class="num">${i + 1}</span>
        <div class="lb">${esc(LAYERS[i].name)}</div>
        <div class="tt">${esc(st.label)}</div>
        <div class="ds">${esc(st.text || '')}</div></div>`).join('') + `</div></div>`;

    if (line.exit) {
      html += `<div class="sect"><div class="st">缝隙 · 出口</div><div class="exitbox"><div class="et">你已经试过的破局新动作</div>
        <p>${esc(line.exit.text)}</p></div></div>`;
    }
    if (line.exceptions && line.exceptions.length) {
      html += `<div class="sect"><div class="st">反证 · 不走这条线的时候</div><div class="exceptions">
        <div class="et">已有例外</div>${line.exceptions.map((e) => `<p>· ${esc(e)}</p>`).join('')}</div></div>`;
    }
    const lineDots = DOTS.filter((d) => d.attach && d.attach.line === line.id);
    if (lineDots.length) {
      html += `<div class="sect"><div class="st">挂在这条线上的散点 · ${lineDots.length}</div>` +
        lineDots.map((d) => `<div class="rel" data-dot="${d.id}"><span class="rline" style="background:${DOT_COLORS[d.status] || '#8e96a6'}"></span>
          <span class="rt"><span class="rk">第 ${d.attach.stage} 层 · ${esc(d.theme || '')}</span><span class="rn">${esc(d.title)}</span>
          <span class="rm">${esc((d.text || '').slice(0, 62))}</span></span></div>`).join('') + `</div>`;
    }
    const rels = (DATA.links || []).filter((l) => {
      const a = nodeIndex[l.a], b = nodeIndex[l.b];
      return (a && a.userData.lineId === line.id) || (b && b.userData.lineId === line.id);
    });
    if (rels.length) {
      html += `<div class="sect"><div class="st">与其他线咬合 · ${rels.length}</div>` +
        rels.map((lk) => {
          const a = nodeIndex[lk.a];
          const otherId = a.userData.lineId === line.id ? lk.b : lk.a;
          return `<div class="rel" data-link="${lk.id}"><span class="rline" style="background:${TYPE_COLORS[lk.type]}"></span>
            <span class="rt"><span class="rk">${esc(lk.type)}</span><span class="rn">${esc(nodeTitle(otherId))}</span>
            <span class="rm">${esc(lk.note || '')}</span></span></div>`;
        }).join('') + `</div>`;
    }
    html += beliefFoot(line);
    pBody.innerHTML = html;
    bindRels();
    pBody.scrollTop = 0;
  }

  function renderBeliefPanel(b) {
    pEyebrow.innerHTML = `核心信念 · 网的中心`;
    pTitle.textContent = b.name;
    let html = `<p class="mech">${esc(b.desc || '')}</p>`;
    if (b.quote) html += quoteBlock(b.quote, b);
    if (b.voice) html += `<div class="quote" style="border-left-color:var(--accent);font-size:12.6px">${esc(b.voice)}</div>`;
    const ls = (DATA.lines || []).filter((l) => l.belief === b.id || l.belief2 === b.id);
    if (ls.length) {
      html += `<div class="sect"><div class="st">从这个信念长出去的线 · ${ls.length}</div>` +
        ls.map((l) => `<div class="rel" data-line="${l.id}"><span class="rline" style="background:${l.color}"></span>
          <span class="rt"><span class="rk">${esc(l.domain)}</span><span class="rn">${esc(l.name)}</span>
          <span class="rm">${esc(l.gist || '')}</span></span></div>`).join('') + `</div>`;
    }
    const beliefDots = DOTS.filter((d) => d.status === 'belief_only' && d.belief === b.id);
    if (beliefDots.length) {
      html += `<div class="sect"><div class="st">只指向此信念的散点 · ${beliefDots.length}</div>` +
        beliefDots.map((d) => `<div class="rel" data-dot="${d.id}"><span class="rline" style="background:${b.color}"></span>
          <span class="rt"><span class="rk">${esc(d.theme || '')}</span><span class="rn">${esc(d.title)}</span>
          <span class="rm">${esc((d.text || '').slice(0, 62))}</span></span></div>`).join('') + `</div>`;
    }
    if (b.counter) {
      html += `<div class="sect"><div class="st">反证 · 它从未被完整检验</div><div class="exceptions">
        <div class="et">另一面</div><p>${esc(b.counter)}</p></div></div>`;
    }
    if (b.ghost) {
      const g = GHOSTS.find((x) => x.id === b.ghost);
      if (g) {
        html += `<div class="sect"><div class="st">关联的旧命名</div>
          <div class="rel" data-ghost="${g.id}"><span class="rline" style="background:${g.color}"></span>
          <span class="rt"><span class="rk">旧命名 · 待复核</span><span class="rn">${esc(g.name)}</span>
          <span class="rm">${esc(g.short || '')}</span></span></div></div>`;
      }
    }
    pBody.innerHTML = html;
    bindRels();
    pBody.scrollTop = 0;
  }

  function renderGhostPanel(g) {
    pEyebrow.innerHTML = `待复核 · 旧命名`;
    pTitle.textContent = g.name;
    let html = `<p class="mech">${esc(g.desc || '')}</p>` + quoteBlock(g.quote, g);
    if (g.evidence && g.evidence.length) {
      html += `<div class="sect"><div class="st">复核证据 · ${g.evidence.length} 条</div>` +
        g.evidence.map((ev) => {
          const tag = ev.read === 'yes' ? '可读作我不行' : ev.read === 'partial' ? '部分可读' : '另一条轴 / 反证';
          const color = ev.read === 'yes' ? '#6ec498' : ev.read === 'partial' ? '#e4bc72' : '#d49398';
          return `<div class="evd"><span class="evtag" style="color:${color};border-color:${color}">${esc(tag)}</span>
            <p class="evt">${esc(ev.text || '')}</p>${quoteBlock(ev.quote, ev)}</div>`;
        }).join('') + `</div>`;
    }
    if (g.conclusion) {
      html += `<div class="sect"><div class="st">当前结论</div><div class="exitbox"><div class="et">不是第三个中心，是交界处</div>
        <p>${esc(g.conclusion)}</p></div></div>`;
    }
    if (g.target) {
      const b = DATA.beliefs.find((x) => x.id === g.target);
      if (b) html += `<div class="sect"><div class="st">并入核心信念</div>${relBelief(b, '主信念')}</div>`;
    }
    pBody.innerHTML = html;
    bindRels();
    pBody.scrollTop = 0;
  }

  function renderDotPanel(d) {
    pEyebrow.innerHTML = `散点 · ${esc(dotStatusName(d.status))}${d.theme ? ' · ' + esc(d.theme) : ''}`;
    pTitle.textContent = d.title;
    let html = attributionBadges(d) + `<p class="mech">${esc(d.text || '')}</p>` + quoteBlock(d.quote, d);
    if (d.boundary) html += `<p class="caution">${esc(d.boundary)}</p>`;
    const supporting = d.related_evidence || d.revision_evidence || [];
    if (supporting.length) {
      html += `<div class="sect"><div class="st">补充原文 · ${supporting.length}</div>` +
        supporting.map((ref) => attributionBadges(ref) + quoteBlock(ref.quote, ref) +
          (ref.boundary ? `<p class="dotnote">${esc(ref.boundary)}</p>` : '')).join('') + `</div>`;
    }
    if (d.status === 'attached' && d.attach) {
      const si = Math.max(1, Math.min(6, d.attach.stage || 1));
      const conf = { high: '高 · 本人把两件事连起来说过', medium: '中 · 结构相似，本人未明说', low: '低 · 仅作待核线索' }[d.attach.confidence] || d.attach.confidence;
      html += `<div class="sect"><div class="st">挂靠位置</div>
        <div class="rel" data-node="${esc(d.attach.line)}S${si}">
          <span class="rline" style="background:${(DATA.lines.find((l) => l.id === d.attach.line) || {}).color || '#8e96a6'}"></span>
          <span class="rt"><span class="rk">${esc(lineName(d.attach.line))} · 第 ${si} 层 · ${esc(LAYERS[si - 1].name)}</span>
          <span class="rn">${esc(stageLabel(d.attach.line, si))}</span>
          <span class="rm">${esc(d.attach.why || '')}</span></span></div>
        <p class="dotnote">挂靠把握：${esc(conf)}</p></div>`;
    } else if (d.status === 'belief_only' && d.belief) {
      const b = DATA.beliefs.find((x) => x.id === d.belief);
      if (b) html += `<div class="sect"><div class="st">指向核心信念</div>${relBelief(b, '暂挂')}</div>`;
    } else if (d.status === 'resource') {
      html += `<div class="sect"><div class="st">反证 · 已经做到</div><div class="resourcebox">
        <div class="et">你已经走过的另一条路</div>
        <p>${esc(d.against || '网不只收症状，也保留你已经做到过的真实行动。')}</p></div></div>`;
    } else if (d.status === 'question') {
      html += `<div class="sect"><div class="st">待挖问题</div><div class="exitbox"><div class="et">还没走完的追问</div>
        <p>${esc(d.question || d.text || '')}</p></div></div>`;
    } else {
      html += `<p class="dotnote" style="margin-top:14px">目前尚未挂到主线，可以先如实保留，不必急着归类。</p>`;
    }
    if (d.against && d.status !== 'resource') {
      html += `<div class="sect"><div class="st">它修正了什么</div><div class="exceptions">
        <div class="et">反证 / 修正</div><p>${esc(d.against)}</p></div></div>`;
    }
    // Related pairs & cluster
    const dotCluster = CLUSTERS.find((k) => (k.members || []).includes(d.id));
    if (dotCluster) {
      html += `<div class="sect"><div class="st">所属归并簇</div>
        <div class="rel" data-cluster="${dotCluster.id}"><span class="rline" style="background:var(--gold)"></span>
        <span class="rt"><span class="rk">${esc(priorityName(dotCluster.priority))} · ${(dotCluster.members || []).length} 个散点</span>
        <span class="rn">${esc(dotCluster.name)}</span><span class="rm">${esc(dotCluster.gist || '')}</span></span></div></div>`;
    }
    const dotPairs = PAIRS.map((p, idx) => ({ p, idx })).filter((x) => x.p.a === d.id || x.p.b === d.id);
    if (dotPairs.length) {
      html += `<div class="sect"><div class="st">远距离同性质对照 · ${dotPairs.length}</div>` +
        dotPairs.map(({ p, idx }) => {
          const other = p.a === d.id ? p.b : p.a;
          return `<div class="rel" data-pair="${idx}"><span class="rline" style="background:var(--gold)"></span>
            <span class="rt"><span class="rk">时空同构 · 点亮 3D 弧光</span><span class="rn">↔ ${esc(dotTitle(other))}</span>
            <span class="rm">${esc(p.why || '')}</span></span></div>`;
        }).join('') + `</div>`;
    }
    pBody.innerHTML = html;
    bindRels();
    pBody.scrollTop = 0;
  }

  function renderLinkPanel(lk) {
    pEyebrow.innerHTML = `跨线连接 · ${esc(lk.type)}`;
    pTitle.textContent = `${nodeTitle(lk.a)} ↔ ${nodeTitle(lk.b)}`;
    let html = `<p class="mech">${esc(lk.note || '')}</p>` + quoteBlock(lk.quote, lk);
    html += `<div class="sect"><div class="st">连接两端</div>
      <div class="rel" data-node="${lk.a}"><span class="rline" style="background:${TYPE_COLORS[lk.type]}"></span>
        <span class="rt"><span class="rk">端点 A</span><span class="rn">${esc(nodeTitle(lk.a))}</span><span class="rm">${esc(stageText(lk.a))}</span></span></div>
      <div class="rel" data-node="${lk.b}"><span class="rline" style="background:${TYPE_COLORS[lk.type]}"></span>
        <span class="rt"><span class="rk">端点 B</span><span class="rn">${esc(nodeTitle(lk.b))}</span><span class="rm">${esc(stageText(lk.b))}</span></span></div></div>`;
    pBody.innerHTML = html;
    bindRels();
    pBody.scrollTop = 0;
  }

  function renderPairPanel(p, idx) {
    const da = dotIndex[p.a] ? dotIndex[p.a].data : null;
    const db = dotIndex[p.b] ? dotIndex[p.b].data : null;
    pEyebrow.innerHTML = `远距离同性质 · #${idx + 1}`;
    pTitle.textContent = `${dotTitle(p.a)} ↔ ${dotTitle(p.b)}`;
    let html = `<div class="exitbox"><div class="et">跨越时间／场景的相同机制</div><p>${esc(p.why || '')}</p></div>`;
    [da, db].forEach((d, i) => {
      if (!d) return;
      html += `<div class="sect"><div class="st">样本 ${i === 0 ? 'A' : 'B'} · ${esc(d.theme || '')}</div>
        <div class="rel" data-dot="${d.id}"><span class="rline" style="background:${DOT_COLORS[d.status] || '#e4bc72'}"></span>
        <span class="rt"><span class="rk">${esc(d.id)} · ${esc(dotStatusName(d.status))}</span><span class="rn">${esc(d.title)}</span>
        <span class="rm">${esc(d.text || '')}</span></span></div>
        ${quoteBlock(d.quote, d)}</div>`;
    });
    pBody.innerHTML = html;
    bindRels();
    pBody.scrollTop = 0;
  }

  function renderClusterPanel(k) {
    pEyebrow.innerHTML = `归并簇 · ${esc(priorityName(k.priority))}`;
    pTitle.textContent = k.name;
    let html = `<p class="mech">${esc(k.gist || '')}</p>`;
    html += `<div class="tags"><span class="tag">${(k.members || []).length} 个散点</span>${(k.lines || []).map((id) => `<span class="tag" data-line="${id}" style="cursor:pointer">${esc(lineName(id))}</span>`).join('')}</div>`;
    if (k.questions && k.questions.length) {
      html += `<div class="sect"><div class="st">下一次可以问</div><div class="exitbox"><div class="et">从这一簇长出的问题</div>${k.questions.map((q) => `<p>· ${esc(q)}</p>`).join('')}</div></div>`;
    }
    const ps = PAIRS.map((p, idx) => ({ p, idx })).filter((x) => (k.members || []).includes(x.p.a) || (k.members || []).includes(x.p.b));
    if (ps.length) {
      html += `<div class="sect"><div class="st">关联的远距离同性质 · ${ps.length}</div>` +
        ps.map(({ p, idx }) => `<div class="rel" data-pair="${idx}"><span class="rline" style="background:var(--gold)"></span>
          <span class="rt"><span class="rk">点亮 3D 弧光</span><span class="rn">${esc(dotTitle(p.a))} ↔ ${esc(dotTitle(p.b))}</span>
          <span class="rm">${esc(p.why || '')}</span></span></div>`).join('') + `</div>`;
    }
    html += `<div class="sect"><div class="st">簇内散点 · ${(k.members || []).length}</div>` +
      (k.members || []).map((id) => {
        const r = dotIndex[id];
        if (!r) return '';
        return `<div class="rel" data-dot="${id}"><span class="rline" style="background:${DOT_COLORS[r.data.status] || '#8e96a6'}"></span>
          <span class="rt"><span class="rk">${esc(r.data.theme || '')} · ${esc(dotStatusName(r.data.status))}</span><span class="rn">${esc(r.data.title)}</span>
          <span class="rm">${esc((r.data.text || '').slice(0, 64))}</span></span></div>`;
      }).join('') + `</div>`;
    pBody.innerHTML = html;
    bindRels();
    pBody.scrollTop = 0;
  }

  function renderDotIndex(status) {
    const list = status ? DOTS.filter((d) => d.status === status) : DOTS;
    pEyebrow.textContent = '散点索引';
    pTitle.textContent = `${status ? dotStatusName(status) : '全部散点与反证'} · ${list.length}`;
    const groups = {};
    list.forEach((d) => { (groups[d.status] = groups[d.status] || []).push(d); });
    let html = `<p class="mech">这些是尚未进入六层主线的碎片与反证。点击任意条目可在 3D 星图中聚焦并阅读原文。</p>`;
    Object.keys(groups).forEach((s) => {
      html += `<div class="sect"><div class="st">${esc(dotStatusName(s))} · ${groups[s].length}</div>` +
        groups[s].map((d) => `<div class="rel" data-dot="${d.id}"><span class="rline" style="background:${DOT_COLORS[s] || '#8e96a6'}"></span>
          <span class="rt"><span class="rk">${esc(d.theme || '')}</span><span class="rn">${esc(d.title)}</span>
          <span class="rm">${esc((d.text || '').slice(0, 62))}</span></span></div>`).join('') + `</div>`;
    });
    pBody.innerHTML = html;
    bindRels();
    pBody.scrollTop = 0;
  }

  function renderCandidateIndex() {
    pEyebrow.textContent = '候选线 · 尚未走完六层';
    pTitle.textContent = `显出形状的线 · ${CANDIDATES.length}`;
    let html = `<p class="mech">这些是从散点里显出来的形状，还没有走完六层；先保留在这里，由你决定是否深挖。</p>` +
      CANDIDATES.map((c) => {
        const tag = c.confidence === 'high' ? '较稳' : '初步';
        const color = c.confidence === 'high' ? '#6ec498' : '#e4bc72';
        return `<div class="evd"><span class="evtag" style="color:${color};border-color:${color}">${tag}</span>
          <div style="font-family:var(--serif);font-size:15px;color:#f4ead8;margin-bottom:4px">${esc(c.name)}</div>
          <p class="evt">${esc(c.why || '')}</p></div>`;
      }).join('');
    pBody.innerHTML = html;
    pBody.scrollTop = 0;
  }

  function bindRels() {
    pBody.querySelectorAll('[data-node]').forEach((el) => el.addEventListener('click', () => selectNode(el.dataset.node, true)));
    pBody.querySelectorAll('[data-belief]').forEach((el) => el.addEventListener('click', () => selectBelief(el.dataset.belief, true)));
    pBody.querySelectorAll('[data-line]').forEach((el) => el.addEventListener('click', () => selectLine(el.dataset.line, true)));
    pBody.querySelectorAll('[data-link]').forEach((el) => el.addEventListener('click', () => selectLink(el.dataset.link)));
    pBody.querySelectorAll('[data-dot]').forEach((el) => el.addEventListener('click', () => selectDot(el.dataset.dot, true)));
    pBody.querySelectorAll('[data-ghost]').forEach((el) => el.addEventListener('click', () => selectGhost(el.dataset.ghost, true)));
    pBody.querySelectorAll('[data-cluster]').forEach((el) => el.addEventListener('click', () => selectCluster(el.dataset.cluster)));
    pBody.querySelectorAll('[data-pair]').forEach((el) => el.addEventListener('click', () => selectPair(parseInt(el.dataset.pair, 10), true)));
    pBody.querySelectorAll('[data-src]').forEach((el) => el.addEventListener('click', (e) => {
      e.preventDefault();
      const s = el.dataset.src;
      if (navigator.clipboard) navigator.clipboard.writeText(s).catch(() => {});
      showToast('已复制原文路径：' + shortPath(s));
    }));
  }

  /* ---------- Left Rail Builders ---------- */
  function buildRail() {
    $('#rt-lines-n').textContent = (DATA.lines || []).length;
    $('#rt-dots-n').textContent = DOTS.length;
    $('#rt-links-n').textContent = (DATA.links || []).length + PAIRS.length;

    const beliefHtml = (DATA.beliefs || []).map((b) => `
      <div class="item belief-item" data-id="${b.id}" data-kind="belief">
        <span class="dot" style="color:${b.color || '#e4bc72'};background:${b.color || '#e4bc72'}"></span>
        <span class="txt"><span class="nm">${esc(b.name)}</span><span class="gi">${esc(b.short || '')}</span></span>
      </div>`).join('') + GHOSTS.map((g) => `
      <div class="item belief-item" data-ghost="${g.id}" style="opacity:.78">
        <span class="dot" style="color:${g.color || '#9a9590'};background:transparent;border:1.5px solid ${g.color || '#9a9590'}"></span>
        <span class="txt"><span class="nm" style="font-size:13px">${esc(g.name)}</span><span class="gi">旧命名 · 待复核</span></span>
      </div>`).join('');
    $('#belief-list').innerHTML = beliefHtml || '<div class="rail-empty">尚未急着定核心信念——等后续对话反复印证，再从真实原话里长出来。</div>';

    const lineHtml = (DATA.lines || []).map((l) => `
      <div class="item" data-id="${l.id}" data-kind="line" data-domain="${esc(l.domain)}">
        <span class="dot" style="color:${l.color || '#e07a52'};background:${l.color || '#e07a52'}"></span>
        <span class="txt">
          <span class="nm-row"><span class="nm">${esc(l.name)}</span><span class="badge-mini">${esc(l.domain || '')}</span></span>
          <span class="gi">${esc(l.gist || '')}</span>
        </span>
      </div>`).join('');
    $('#line-list').innerHTML = lineHtml || '<div class="rail-empty">当前处于散点积累期，尚未形成完整六层主线。请切到上方「散点」查看已记录的碎片、反证与候选线。</div>';

    // Dynamic belief filters in matrix view
    const mbf = $('#mv-belief-filter');
    if (mbf && (DATA.beliefs || []).length) {
      mbf.innerHTML = `<span class="mf-lbl">信念</span><button class="dpill active" data-mb="all">全部</button>` +
        (DATA.beliefs || []).map((b) => `<button class="dpill" data-mb="${esc(b.id)}">${esc(b.name)}</button>`).join('');
      mbf.querySelectorAll('[data-mb]').forEach((b) => b.addEventListener('click', () => {
        state.matrixBelief = b.dataset.mb;
        mbf.querySelectorAll('[data-mb]').forEach((x) => x.classList.toggle('active', x.dataset.mb === state.matrixBelief));
        renderMatrix();
      }));
    }

    // Dot filter cards
    const counts = { all: DOTS.length };
    DOTS.forEach((d) => { counts[d.status] = (counts[d.status] || 0) + 1; });
    const dfItems = [
      { key: 'all', lbl: '全部散点与反证', color: '#e4bc72', wide: true },
      { key: 'resource', lbl: '反证 · 已做到', color: DOT_COLORS.resource },
      { key: 'question', lbl: '待挖问题', color: DOT_COLORS.question },
      { key: 'unconnected', lbl: '尚未连线', color: DOT_COLORS.unconnected },
      { key: 'attached', lbl: '已挂到线上', color: DOT_COLORS.attached },
      { key: 'belief_only', lbl: '只指向信念', color: DOT_COLORS.belief_only, wide: true }
    ];
    $('#dot-filter-grid').innerHTML = dfItems.map((it) => `
      <button class="df-card${it.wide ? ' wide' : ''}${state.dotFilter === it.key ? ' active' : ''}" data-dfilter="${it.key}">
        <span class="df-top"><span class="df-dot" style="color:${it.color};background:${it.color}"></span><span class="df-lbl">${esc(it.lbl)}</span></span>
        <span class="df-n">${counts[it.key] || 0}</span>
      </button>`).join('');
    $$('[data-dfilter]').forEach((btn) => btn.addEventListener('click', () => {
      state.dotFilter = btn.dataset.dfilter;
      if (!state.showDots) { state.showDots = true; $('#btn-dots').setAttribute('aria-pressed', 'true'); }
      syncDotFilterUI();
      updateStatusPill();
    }));
    renderDotBrowseList();

    $('#cand-rail-list').innerHTML = CANDIDATES.map((c) => `
      <div class="item" data-cand-open="1">
        <span class="dot" style="color:${c.confidence === 'high' ? '#6ec498' : '#e4bc72'};background:${c.confidence === 'high' ? '#6ec498' : '#e4bc72'}"></span>
        <span class="txt"><span class="nm">${esc(c.name)}</span><span class="gi">${esc(c.why || '')}</span></span>
      </div>`).join('');

    $('#pair-rail-list').innerHTML = PAIRS.map((p, idx) => `
      <div class="item" data-pair="${idx}">
        <span class="dot" style="color:#e4bc72;background:#e4bc72"></span>
        <span class="txt"><span class="nm" style="font-size:12px">${esc(dotTitle(p.a))} ↔ ${esc(dotTitle(p.b))}</span><span class="gi">${esc(p.why || '')}</span></span>
      </div>`).join('');

    const groups = {};
    (DATA.links || []).forEach((lk) => { (groups[lk.type] = groups[lk.type] || []).push(lk); });
    $('#link-list').innerHTML = Object.keys(groups).map((t) =>
      `<div style="margin:8px 4px 5px;font-size:10px;letter-spacing:.14em;color:${TYPE_COLORS[t] || '#e4bc72'}">${esc(t)} · ${groups[t].length}</div>` +
      groups[t].map((lk) => `<div class="item" data-link="${lk.id}" style="padding:6px 9px">
        <span class="dot" style="color:${TYPE_COLORS[t]};background:${TYPE_COLORS[t]}"></span>
        <span class="txt"><span class="nm" style="font-size:11.6px">${esc(nodeTitle(lk.a))} ↔ ${esc(nodeTitle(lk.b))}</span></span>
      </div>`).join('')
    ).join('');

    $$('#belief-list [data-kind="belief"]').forEach((el) => el.addEventListener('click', () => selectBelief(el.dataset.id, true)));
    $$('#belief-list [data-ghost]').forEach((el) => el.addEventListener('click', () => selectGhost(el.dataset.ghost, true)));
    $$('#line-list [data-kind="line"]').forEach((el) => el.addEventListener('click', () => selectLine(el.dataset.id, true)));
    $$('#cand-rail-list [data-cand-open]').forEach((el) => el.addEventListener('click', () => openCandidateIndex()));
    $$('#pair-rail-list [data-pair]').forEach((el) => el.addEventListener('click', () => selectPair(parseInt(el.dataset.pair, 10), true)));
    $$('#link-list [data-link]').forEach((el) => el.addEventListener('click', () => selectLink(el.dataset.link)));
  }

  function renderDotBrowseList() {
    const list = state.dotFilter === 'all' ? DOTS : DOTS.filter((d) => d.status === state.dotFilter);
    const box = $('#dot-browse-list');
    box.innerHTML = list.map((d) => `
      <div class="item" data-dot="${d.id}" style="padding:6px 9px">
        <span class="dot" style="color:${DOT_COLORS[d.status] || '#8e96a6'};background:${DOT_COLORS[d.status] || '#8e96a6'}"></span>
        <span class="txt"><span class="nm" style="font-size:12px">${esc(d.title)}</span><span class="gi">${esc(d.theme || '')} · ${esc((d.text || '').slice(0, 48))}</span></span>
      </div>`).join('');
    box.querySelectorAll('[data-dot]').forEach((el) => el.addEventListener('click', () => selectDot(el.dataset.dot, true)));
  }

  function syncDotFilterUI() {
    $$('[data-dfilter]').forEach((b) => b.classList.toggle('active', b.dataset.dfilter === state.dotFilter));
    renderDotBrowseList();
  }

  function markRail(id, kind) {
    $$('.item.active').forEach((el) => el.classList.remove('active'));
    const el = document.querySelector(`.item[data-kind="${kind}"][data-id="${id}"]`);
    if (el) el.classList.add('active');
  }

  // Rail tabs
  $$('[data-rtab]').forEach((btn) => btn.addEventListener('click', () => {
    const t = btn.dataset.rtab;
    $$('[data-rtab]').forEach((b) => b.classList.toggle('active', b.dataset.rtab === t));
    $$('[data-rp]').forEach((p) => p.classList.toggle('active', p.dataset.rp === t));
  }));

  // Domain filter bar
  function syncDomainUI() {
    $$('#domain-bar [data-domain]').forEach((b) => b.classList.toggle('active', b.dataset.domain === state.filter));
    $$('#line-list .item').forEach((el) => {
      const ok = state.filter === 'all' || (el.dataset.domain || '').includes(state.filter);
      el.classList.toggle('dim', !ok);
    });
  }
  $$('#domain-bar [data-domain]').forEach((b) => b.addEventListener('click', () => {
    state.filter = b.dataset.domain;
    syncDomainUI();
    updateStatusPill();
  }));

  /* ---------- Global Search ---------- */
  const searchInput = $('#search');
  const searchClear = $('#search-clear');
  function runSearch() {
    const q = searchInput.value.trim().toLowerCase();
    searchClear.hidden = !q;
    const box = $('#search-results');
    const listEl = $('#search-list');
    if (!q) {
      box.hidden = true;
      $$('.rtab-pane').forEach((p) => { p.style.display = ''; });
      return;
    }
    $$('.rtab-pane').forEach((p) => { p.style.display = 'none'; });
    box.hidden = false;

    const groups = [];
    const hl = (txt) => {
      const s = esc(txt || '');
      if (!q) return s;
      const idx = s.toLowerCase().indexOf(esc(q));
      if (idx < 0) return s;
      return s.slice(0, idx) + '<mark>' + s.slice(idx, idx + esc(q).length) + '</mark>' + s.slice(idx + esc(q).length);
    };

    const hitBeliefs = (DATA.beliefs || []).filter((b) => (b.name + b.desc + b.short + (b.quote || '')).toLowerCase().includes(q));
    if (hitBeliefs.length) groups.push({ title: `核心信念 (${hitBeliefs.length})`, items: hitBeliefs.map((b) => ({ attr: `data-sb="${b.id}"`, t: b.name, s: b.short || b.desc })) });

    const hitLines = (DATA.lines || []).filter((l) => (l.name + l.domain + (l.gist || '') + (l.note || '')).toLowerCase().includes(q));
    if (hitLines.length) groups.push({ title: `模式线 (${hitLines.length})`, items: hitLines.map((l) => ({ attr: `data-sl="${l.id}"`, t: l.name, s: `${l.domain} · ${l.gist || ''}` })) });

    const hitNodes = [];
    (DATA.lines || []).forEach((l) => l.stages.forEach((st, si) => {
      if ((st.label + (st.text || '') + (st.quote || '')).toLowerCase().includes(q)) {
        hitNodes.push({ id: st.id, t: `${l.name} · ${st.label}`, s: st.quote || st.text || LAYERS[si].name });
      }
    }));
    if (hitNodes.length) groups.push({ title: `阶段节点 (${hitNodes.length})`, items: hitNodes.slice(0, 18).map((n) => ({ attr: `data-sn="${n.id}"`, t: n.t, s: n.s })) });

    const hitDots = DOTS.filter((d) => [d.title, d.text, d.quote, d.theme, d.attribution, d.boundary].some((f) => String(f || '').toLowerCase().includes(q)));
    if (hitDots.length) groups.push({ title: `散点与反证 (${hitDots.length})`, items: hitDots.slice(0, 30).map((d) => ({ attr: `data-sd="${d.id}"`, t: d.title, s: `${dotStatusName(d.status)} · ${d.quote || d.text || ''}` })) });

    const hitClusters = CLUSTERS.filter((k) => (k.name + (k.gist || '')).toLowerCase().includes(q));
    if (hitClusters.length) groups.push({ title: `归并簇 (${hitClusters.length})`, items: hitClusters.map((k) => ({ attr: `data-sk="${k.id}"`, t: k.name, s: k.gist || '' })) });

    const total = hitBeliefs.length + hitLines.length + hitNodes.length + hitDots.length + hitClusters.length;
    $('#search-count').textContent = total ? `共命中 ${total} 项` : '未找到匹配内容';
    listEl.innerHTML = groups.map((g) => `<div class="sr-group"><div class="sr-gtitle">${esc(g.title)}</div>` +
      g.items.map((it) => `<button type="button" class="sr-hit" ${it.attr}><span class="sh-t">${hl(it.t)}</span><span class="sh-s">${hl(it.s)}</span></button>`).join('') +
      `</div>`).join('');

    listEl.querySelectorAll('[data-sb]').forEach((el) => el.addEventListener('click', () => selectBelief(el.dataset.sb, true)));
    listEl.querySelectorAll('[data-sl]').forEach((el) => el.addEventListener('click', () => selectLine(el.dataset.sl, true)));
    listEl.querySelectorAll('[data-sn]').forEach((el) => el.addEventListener('click', () => selectNode(el.dataset.sn, true)));
    listEl.querySelectorAll('[data-sd]').forEach((el) => el.addEventListener('click', () => selectDot(el.dataset.sd, true)));
    listEl.querySelectorAll('[data-sk]').forEach((el) => el.addEventListener('click', () => selectCluster(el.dataset.sk)));
    $('#list').scrollTop = 0;
  }
  searchInput.addEventListener('input', runSearch);
  searchClear.addEventListener('click', () => { searchInput.value = ''; runSearch(); searchInput.focus(); });

  /* ---------- 2D Six-Layer Anatomy Matrix ---------- */
  function renderMatrix() {
    const grid = $('#mv-grid');
    const filtered = (DATA.lines || []).filter((l) => {
      if (state.matrixDomain !== 'all' && !(l.domain || '').includes(state.matrixDomain)) return false;
      if (state.matrixBelief !== 'all' && l.belief !== state.matrixBelief && l.belief2 !== state.matrixBelief) return false;
      if (state.matrixStrength !== 'all' && l.strength !== state.matrixStrength) return false;
      return true;
    });

    if (!filtered.length) {
      const noLinesAtAll = !(DATA.lines || []).length;
      grid.innerHTML = `<div class="empty-state">
        <h3>${noLinesAtAll ? '你的模式大网正在从散点长起' : '当前筛选条件下暂无匹配主线'}</h3>
        <p>${noLinesAtAll
          ? `目前已记录 ${DOTS.length} 个散点（含 ${DOTS.filter((d) => d.status === 'resource').length} 份反证）与 ${CANDIDATES.length} 条候选线。首轮咨询不硬凑六层完整主线；随着后续对话反复印证，同一条路径会自动长进这个矩阵。`
          : '可以放宽上方的场景、信念或强度筛选条件，查看全部已成线的路径。'}</p>
        <div class="lv-actions" style="justify-content:center">
          <button class="lv-btn" id="mv-go-globe">回到 3D 星图看散点</button>
          <button class="lv-btn" id="mv-go-list">打开生长档案</button>
        </div>
      </div>`;
      const gBtn = $('#mv-go-globe'); if (gBtn) gBtn.addEventListener('click', () => setView('globe'));
      const lBtn = $('#mv-go-list'); if (lBtn) lBtn.addEventListener('click', () => setView('list'));
      return;
    }

    let html = `<div class="mv-colhead left">模式线 (${filtered.length})</div>` +
      LAYERS.map((l, i) => `<div class="mv-colhead">${i + 1} · ${esc(l.name)}</div>`).join('') +
      `<div class="mv-colhead">核心信念</div>`;

    filtered.forEach((l) => {
      const b = (DATA.beliefs || []).find((x) => x.id === l.belief);
      html += `<div class="mv-row-hdr" data-mline="${l.id}">
        <div class="mv-rh-top"><span class="mv-rh-dot" style="color:${l.color};background:${l.color}"></span><span class="mv-rh-name">${esc(l.name)}</span></div>
        <div class="mv-rh-meta"><span>${esc(l.domain)}</span><span>·</span><span>${esc(l.strength || '')}</span></div>
      </div>`;
      l.stages.forEach((st, si) => {
        const dc = DOTS.filter((d) => d.attach && d.attach.line === l.id && Number(d.attach.stage) === si + 1).length;
        html += `<div class="mv-cell" data-mnode="${st.id}">
          <div class="mc-lbl">${esc(st.label)}</div>
          <div class="mc-txt">${esc(st.text || st.quote || '')}</div>
          ${dc ? `<div class="mc-dotcount">+${dc} 散点</div>` : ''}
        </div>`;
      });
      html += `<div class="mv-belief" data-mbelief="${l.belief}"><b>${esc(b ? b.name : l.belief)}</b><span>${l.exit ? '含缝隙出口' : '核心信念'}</span></div>`;
    });

    grid.innerHTML = html;
    grid.querySelectorAll('[data-mline]').forEach((el) => el.addEventListener('click', () => selectLine(el.dataset.mline, false)));
    grid.querySelectorAll('[data-mnode]').forEach((el) => el.addEventListener('click', () => selectNode(el.dataset.mnode, false)));
    grid.querySelectorAll('[data-mbelief]').forEach((el) => el.addEventListener('click', () => selectBelief(el.dataset.mbelief, false)));
  }

  $$('#mv-domain-filter [data-md]').forEach((b) => b.addEventListener('click', () => {
    state.matrixDomain = b.dataset.md;
    $$('#mv-domain-filter [data-md]').forEach((x) => x.classList.toggle('active', x.dataset.md === state.matrixDomain));
    renderMatrix();
  }));
  $$('#mv-belief-filter [data-mb]').forEach((b) => b.addEventListener('click', () => {
    state.matrixBelief = b.dataset.mb;
    $$('#mv-belief-filter [data-mb]').forEach((x) => x.classList.toggle('active', x.dataset.mb === state.matrixBelief));
    renderMatrix();
  }));
  $$('#mv-strength-filter [data-ms]').forEach((b) => b.addEventListener('click', () => {
    state.matrixStrength = b.dataset.ms;
    $$('#mv-strength-filter [data-ms]').forEach((x) => x.classList.toggle('active', x.dataset.ms === state.matrixStrength));
    renderMatrix();
  }));

  /* ---------- Dig List / Growth Archive Explorer ---------- */
  function pickDefaultListTab() {
    if (SESSIONS.length) return 'sessions';
    if (DIG_LIST.length) return 'dig';
    if (DOTS.some((d) => d.status === 'resource')) return 'resources';
    if (CANDIDATES.length) return 'candidates';
    if (CLUSTERS.length) return 'clusters';
    if (PAIRS.length) return 'pairs';
    return 'all';
  }
  function renderList(tab) {
    state.listTab = tab || pickDefaultListTab();
    const body = $('#lv-body');
    $$('#lv-tabs [data-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === state.listTab)));
    let html = '';
    if (state.listTab === 'sessions' || state.listTab === 'all') html += listSessionCards();
    if (state.listTab === 'dig' || state.listTab === 'all') html += listDigCards();
    if (state.listTab === 'clusters' || state.listTab === 'all') html += listClusterCards();
    if (state.listTab === 'candidates' || state.listTab === 'all') html += listCandidateCards();
    if (state.listTab === 'pairs' || state.listTab === 'all') html += listPairCards();
    if (state.listTab === 'resources' || state.listTab === 'all') html += listResourceCards();
    body.innerHTML = html || '<p class="mech">本分类目前还没有条目，随着后续对话会逐步长出来。</p>';
    body.querySelectorAll('[data-cluster]').forEach((el) => el.addEventListener('click', () => selectCluster(el.dataset.cluster)));
    body.querySelectorAll('[data-dot]').forEach((el) => el.addEventListener('click', () => { setView('globe'); selectDot(el.dataset.dot, true); }));
    body.querySelectorAll('[data-pair]').forEach((el) => el.addEventListener('click', () => selectPair(parseInt(el.dataset.pair, 10), true)));
  }
  function listSessionCards() {
    return SESSIONS.slice().reverse().map((s) => {
      const ch = s.changes || {};
      const pills = Object.keys(ch).map((k) => {
        const a = ch[k] && ch[k].added || 0;
        const u = ch[k] && ch[k].updated || 0;
        if (!a && !u) return '';
        const lbl = { dots: '散点', candidates: '候选线', lines: '主线', beliefs: '核心信念', clusters: '归并簇', pairs: '同性质', digList: '待挖' }[k] || k;
        return `<span class="lv-rep">${lbl} ${a ? '+' + a : ''}${u ? ' 更新 ' + u : ''}</span>`;
      }).join('');
      return `<article class="lv-card wide">
        <h3><span class="lv-num">R${esc(String(s.round || ''))}</span>${esc(s.focus || '一轮自我认知梳理')}</h3>
        <div class="lv-meta"><span>日期 · ${esc(s.date || '')}</span></div>
        <p class="lv-gist">${esc(s.summary || '')}</p>
        ${pills ? `<div class="lv-reps">${pills}</div>` : ''}
      </article>`;
    }).join('');
  }
  function listDigCards() {
    return DIG_LIST.map((t, i) => {
      const chips = (t.clusters || []).map((id) => {
        const k = CLUSTERS.find((x) => x.id === id);
        return k ? `<button class="lv-btn" data-cluster="${k.id}">${esc(k.name)} · 在 3D 看</button>` : '';
      }).join('');
      return `<article class="lv-card wide">
        <h3><span class="lv-num">${String(i + 1).padStart(2, '0')}</span>${esc(t.title)}</h3>
        <div class="lv-meta"><span>你自己列的待挖主题</span></div>
        <div class="dig-row"><div class="dig-label">已知</div><div class="dig-text">${esc(t.known)}</div></div>
        <div class="dig-row"><div class="dig-label">待挖</div><div class="dig-text">${esc(t.toDig)}</div></div>
        <div class="dig-row"><div class="dig-label">边界</div><div class="dig-text">${esc(t.boundary)}</div></div>
        ${(t.notes || []).map((n) => `<div class="dig-row"><div class="dig-label">补读</div><div class="dig-text">${esc(n.text)}<div class="dig-quote">「${esc(n.quote)}」<span>${esc(shortPath(n.source))}:${esc(n.lines)}</span></div></div></div>`).join('')}
        ${chips ? `<div class="lv-actions">${chips}</div>` : ''}
      </article>`;
    }).join('');
  }
  function listClusterCards() {
    return CLUSTERS.map((k) => {
      const reps = (k.members || []).slice(0, 4).map((id) => `<span class="lv-rep" data-dot="${id}">${esc(dotTitle(id))}</span>`).join('');
      const lns = (k.lines || []).map((id) => lineName(id)).join(' / ');
      return `<article class="lv-card">
        <h3><span class="pri ${k.priority || 'medium'}"></span>${esc(k.name)}</h3>
        <div class="lv-meta"><span>${(k.members || []).length} 个散点</span>${lns ? '<span>·</span><span>' + esc(lns) + '</span>' : ''}<span>·</span><span>${esc(priorityName(k.priority))}</span></div>
        <p class="lv-gist">${esc(k.gist || '')}</p>
        <div class="lv-reps">${reps}</div>
        <div class="lv-actions"><button class="lv-btn" data-cluster="${k.id}">在 3D 星图中高亮这一簇</button></div>
      </article>`;
    }).join('');
  }
  function listCandidateCards() {
    return CANDIDATES.map((c) => `<article class="lv-card">
      <h3>${esc(c.name)}</h3>
      <div class="lv-meta"><span>${c.confidence === 'high' ? '较稳' : '初步'}</span><span>·</span><span>尚未走完六层</span></div>
      <p class="lv-gist">${esc(c.why || '')}</p>
    </article>`).join('');
  }
  function listPairCards() {
    return PAIRS.map((p, idx) => `<article class="lv-card wide">
      <div class="pairttl"><span class="lv-num">${String(idx + 1).padStart(2, '0')}</span>${esc(dotTitle(p.a))} <span style="color:var(--gold)">↔</span> ${esc(dotTitle(p.b))}</div>
      <div class="pairwhy">${esc(p.why || '')}</div>
      <div class="lv-actions">
        <button class="lv-btn" data-pair="${idx}">在 3D 星图点亮弧光</button>
        <button class="lv-btn" data-dot="${p.a}">查看 ${esc(p.a)}</button>
        <button class="lv-btn" data-dot="${p.b}">查看 ${esc(p.b)}</button>
      </div>
    </article>`).join('');
  }
  function listResourceCards() {
    return DOTS.filter((d) => d.status === 'resource').map((d) => `<article class="lv-card" style="border-color:rgba(110,196,152,.28)">
      <h3><span class="pri" style="background:var(--jade)"></span>${esc(d.title)}</h3>
      <div class="lv-meta"><span>反证 · 已经做到</span><span>·</span><span>${esc(d.theme || '')}</span></div>
      <p class="lv-gist">${esc(d.text || '')}</p>
      ${d.quote ? `<div class="dig-quote">「${esc(d.quote)}」<span>${esc(shortPath(d.source))}:${esc(d.lines || '')}</span></div>` : ''}
      <div class="lv-actions"><button class="lv-btn" data-dot="${d.id}">在 3D 中查看详情</button></div>
    </article>`).join('');
  }
  $$('#lv-tabs [data-tab]').forEach((b) => b.addEventListener('click', () => renderList(b.dataset.tab)));

  /* ---------- Legend / Layer Focus ---------- */
  function buildLegend() {
    const el = $('#layer-legend');
    el.innerHTML = LAYERS.map((l) => `<span class="ly" data-layer="${l.key}"><i></i>${esc(l.name)}</span>`).join('') +
      `<span class="sep"></span><span class="ly active" data-layer="all"><i style="background:#e4bc72"></i>全部</span>`;
    el.querySelectorAll('[data-layer]').forEach((s) => s.addEventListener('click', () => setLayerFocus(s.dataset.layer)));
  }
  function syncLayerUI() {
    $$('#layer-legend [data-layer]').forEach((s) => s.classList.toggle('active', s.dataset.layer === state.layerFocus));
  }
  function setLayerFocus(key) {
    state.layerFocus = key;
    syncLayerUI();
    updateStatusPill();
    if (key !== 'all') clearSelection();
  }

  /* ---------- Top Controls & Keyboard Shortcuts ---------- */
  $('#btn-rotate').addEventListener('click', (e) => {
    state.autoRotate = !state.autoRotate;
    e.currentTarget.setAttribute('aria-pressed', String(state.autoRotate));
  });
  $('#btn-links').addEventListener('click', (e) => {
    state.showLinks = !state.showLinks;
    e.currentTarget.setAttribute('aria-pressed', String(state.showLinks));
  });
  $('#btn-dots').addEventListener('click', (e) => {
    state.showDots = !state.showDots;
    e.currentTarget.setAttribute('aria-pressed', String(state.showDots));
  });
  $('#btn-pairs').addEventListener('click', (e) => {
    state.showPairs = !state.showPairs;
    e.currentTarget.setAttribute('aria-pressed', String(state.showPairs));
    if (state.showPairs && !state.showDots) {
      state.showDots = true;
      $('#btn-dots').setAttribute('aria-pressed', 'true');
    }
  });
  $('#btn-exit').addEventListener('click', (e) => {
    state.showExit = !state.showExit;
    e.currentTarget.setAttribute('aria-pressed', String(state.showExit));
    exitObjs.forEach((o) => { o.mesh.visible = state.showExit; o.diamond.visible = state.showExit; });
  });
  $('#btn-labels').addEventListener('click', (e) => {
    state.showLineNames = !state.showLineNames;
    e.currentTarget.setAttribute('aria-pressed', String(state.showLineNames));
  });
  $('#btn-reset').addEventListener('click', () => { resetCamera(); showToast('视角已归位'); });
  $('#btn-rail').addEventListener('click', () => {
    railEl.classList.toggle('mobile-open');
  });
  $('#btn-help').addEventListener('click', () => $('#overlay').classList.add('open'));
  $('#sheet-x').addEventListener('click', () => $('#overlay').classList.remove('open'));
  $('#overlay').addEventListener('click', (e) => { if (e.target.id === 'overlay') $('#overlay').classList.remove('open'); });
  $('#p-close').addEventListener('click', clearSelection);

  document.addEventListener('keydown', (e) => {
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    if (e.key === 'Escape') {
      if ($('#overlay').classList.contains('open')) $('#overlay').classList.remove('open');
      else if (panel.classList.contains('open')) clearSelection();
      else if (railEl.classList.contains('mobile-open')) railEl.classList.remove('mobile-open');
      return;
    }
    if (tag === 'input' || tag === 'textarea') return;
    if (e.key === '/') {
      e.preventDefault();
      if (state.view !== 'globe') setView('globe');
      searchInput.focus();
    } else if (e.key === '1') setView('globe');
    else if (e.key === '2') setView('matrix');
    else if (e.key === '3') setView('list');
    else if ((e.key === 'r' || e.key === 'R') && state.view === 'globe') { resetCamera(); showToast('视角已归位'); }
    else if (e.key === 'ArrowRight' && state.activeLine) { stopWalk(); stepWalk(1); }
    else if (e.key === 'ArrowLeft' && state.activeLine) { stopWalk(); stepWalk(-1); }
  });

  /* ---------- Frame Loop ---------- */
  const clock = new THREE.Clock();
  const tmpV = new THREE.Vector3();
  let elapsed = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    elapsed += dt;

    if (state.view !== 'globe') return;

    cam.theta += (cam.tTheta - cam.theta) * Math.min(1, dt * 6.5);
    cam.phi += (cam.tPhi - cam.phi) * Math.min(1, dt * 6.5);
    cam.radius += (cam.tRadius - cam.radius) * Math.min(1, dt * 5.8);

    if (view.w > 1160) {
      const s = view.shift + (view.target - view.shift) * Math.min(1, dt * 4.5);
      if (Math.abs(s - view.shift) > 0.0004) {
        view.shift = s;
        camera.setViewOffset(view.w, view.h, Math.round(view.w * s), 0, view.w, view.h);
      }
    }

    if (state.autoRotate && !dragging && !state.focusMode && performance.now() - state.lastInteract > 2200) {
      cam.tTheta += dt * 0.032;
    }
    applyCamera();
    stars.rotation.y -= dt * 0.003;

    const camDir = camera.position.clone().normalize();
    const labelK = Math.min(1.12, cam.radius / 3.55);
    const activeK = state.activeCluster ? CLUSTERS.find((k) => k.id === state.activeCluster) : null;
    const activeSet = activeK ? new Set(activeK.members) : null;
    const activePair = state.activePairIdx != null ? PAIRS[state.activePairIdx] : null;
    const pairDotSet = activePair ? new Set([activePair.a, activePair.b]) : null;
    const isolateDots = Boolean(activeSet || pairDotSet || state.dotFilter !== 'all');

    // Beliefs breathe
    (DATA.beliefs || []).forEach((b, i) => {
      const o = beliefObjs[b.id];
      const s = 1 + Math.sin(elapsed * 0.9 + i * 2.1) * 0.045;
      o.mesh.scale.setScalar(s * (state.activeBelief === b.id ? 1.2 : 1));
      o.halo.material.opacity = (isolateDots ? 0.16 : 0.48) + Math.sin(elapsed * 0.9 + i * 2.1) * 0.1;
      o.label.material.opacity = isolateDots ? 0.25 : 0.92;
      o.label.scale.set(o.label.userData.base.x * labelK, o.label.userData.base.y * labelK, 1);
    });

    // Lines & Nodes
    lines.forEach((obj) => {
      const lineId = obj.data.id;
      const filterOK = state.filter === 'all' || (obj.data.domain || '').includes(state.filter);
      const lineActive = state.activeLine === lineId;
      const beliefActive = state.activeBelief && (obj.data.belief === state.activeBelief || obj.data.belief2 === state.activeBelief);
      const dim = (state.activeLine && !lineActive) || (state.activeBelief && !beliefActive) || !filterOK || isolateDots;
      const layerDim = state.layerFocus !== 'all' ? 0.14 : 1;
      obj.tube.material.opacity = (dim ? 0.06 : (lineActive ? 0.95 : (beliefActive ? 0.75 : 0.44))) * layerDim;
      if (obj.belief2Tube) obj.belief2Tube.material.opacity = dim ? 0.02 : 0.24;

      const facingDot = obj.label.userData.anchor.clone().normalize().dot(camDir);
      const facing = facingDot > 0.14 && facingDot < 0.84;
      tmpV.copy(obj.label.position).project(camera);
      const sx = (tmpV.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-tmpV.y * 0.5 + 0.5) * window.innerHeight;
      const mLeft = window.innerWidth > 1160 ? 344 : 44;
      const mRight = (window.innerWidth > 1160 && panel.classList.contains('open')) ? 454 : 44;
      const onScreen = sx > mLeft && sx < window.innerWidth - mRight && sy > 96 && sy < window.innerHeight - 90;
      const lblVis = facing && onScreen && state.showLineNames && state.layerFocus === 'all' && !dim;
      obj.label.visible = lblVis;
      obj.labelTick.visible = lblVis;
      obj.label.scale.set(obj.label.userData.base.x * labelK, obj.label.userData.base.y * labelK, 1);

      obj.nodes.forEach((n, si) => {
        const isSel = state.selected === n.data.id;
        const isHover = state.hovered === n.mesh;
        const layerOK = state.layerFocus === 'all' || stageLayerKey(si) === state.layerFocus;
        let op = 1;
        if (dim) op = 0.08;
        if (!layerOK) op = Math.min(op, 0.035);
        n.mesh.material.opacity = op;
        n.mesh.material.transparent = op < 1;
        n.mesh.material.emissiveIntensity = isSel || isHover ? 1.8 : (dim || !layerOK ? 0.08 : (state.layerFocus !== 'all' ? 1.4 : 0.6));
        const sc = isSel ? 1.75 : (isHover ? 1.48 : 1);
        const boost = (lineActive ? 1.18 : 1) * (state.layerFocus !== 'all' ? (layerOK ? 1.75 : 0.65) : 1);
        n.mesh.scale.setScalar(sc * boost * (1 + Math.sin(elapsed * 1.4 + si) * 0.015));
        n.halo.material.opacity = (dim && state.layerFocus === 'all') ? 0 : (!layerOK ? 0 : (isSel || isHover ? 0.9 : (state.layerFocus !== 'all' ? 0.55 : (lineActive ? 0.34 : 0))));
        n.halo.scale.setScalar(isSel ? 0.24 : 0.16);

        if (n.label) {
          n.label.visible = isSel || isHover;
          n.label.scale.set(n.label.userData.base.x * labelK, n.label.userData.base.y * labelK, 1);
        }
      });

      obj.particles.forEach((p) => {
        p.offset = (p.offset + dt * p.speed) % 1;
        const t = 1 - p.offset;
        p.sp.position.copy(obj.curve.getPointAt(Math.min(0.999, Math.max(0.001, t))));
        p.sp.material.opacity = (dim || state.layerFocus !== 'all') ? 0.03 : 0.78;
      });

      if (obj.data.exit && state.showExit) {
        const e = exitObjs.find((x) => x.line.id === lineId);
        if (e) {
          e.mesh.material.opacity = dim ? 0.06 : 0.85;
          e.diamond.material.opacity = dim ? 0.06 : 1;
          e.diamond.rotation.y += dt * 0.8;
          e.diamond.scale.setScalar(1 + Math.sin(elapsed * 2.2 + 1) * 0.14);
        }
      }
    });

    // Cross links
    linkObjs.forEach((l) => {
      const a = nodeIndex[l.data.a], b = nodeIndex[l.data.b];
      const la = a.userData.lineId, lb = b.userData.lineId;
      const filterOK = state.filter === 'all' ||
        (DATA.lines.find((x) => x.id === la).domain || '').includes(state.filter) ||
        (DATA.lines.find((x) => x.id === lb).domain || '').includes(state.filter);
      const related = state.activeLine && (la === state.activeLine || lb === state.activeLine);
      const isSel = state.selected === l.data.id || state.hovered === l.mesh;
      let op = state.showLinks ? l.baseOpacity : 0;
      if (!filterOK) op = 0;
      if (state.activeLine) op = related ? 0.85 : 0.03;
      if (isolateDots && !isSel) op *= 0.04;
      if (state.layerFocus !== 'all' && !isSel) op *= 0.08;
      if (isSel) op = 1;
      l.mesh.material.opacity += (op - l.mesh.material.opacity) * Math.min(1, dt * 8);
      l.mesh.visible = l.mesh.material.opacity > 0.01;
    });

    // Pair arcs
    pairObjs.forEach((po) => {
      const isSel = state.activePairIdx === po.idx || state.hovered === po.mesh;
      const inCluster = activeSet && (activeSet.has(po.data.a) || activeSet.has(po.data.b));
      let op = 0;
      if (isSel) op = 0.96;
      else if (inCluster) op = 0.65;
      else if (state.showPairs && !state.activeLine && !state.activeBelief && state.layerFocus === 'all') op = 0.34;
      po.mesh.material.opacity += (op - po.mesh.material.opacity) * Math.min(1, dt * 8);
      po.mesh.visible = po.mesh.material.opacity > 0.01;
    });

    // Ghosts
    ghostObjs.forEach((g, i) => {
      g.mesh.rotation.y += dt * 0.28;
      g.mesh.material.opacity = (isolateDots ? 0.14 : 0.48) + Math.sin(elapsed * 0.8 + i) * 0.1;
      g.label.material.opacity = isolateDots ? 0.18 : 0.78;
    });

    // Dots
    const dotDim = (state.activeLine || state.activeBelief) ? 0.14 : 1;
    const layerDotDim = state.layerFocus !== 'all' ? 0.1 : 1;
    dotObjs.forEach((rec) => {
      const d = rec.data;
      const isHover = state.hovered === rec.mesh || state.hovered === rec.hit;
      const isSel = state.selected === d.id;
      const statusOK = state.dotFilter === 'all' || d.status === state.dotFilter;
      const clusterOK = !activeSet || activeSet.has(d.id);
      const pairOK = !pairDotSet || pairDotSet.has(d.id);
      const highlighted = statusOK && clusterOK && pairOK;

      rec.mesh.visible = state.showDots;
      rec.hit.visible = state.showDots;
      if (rec.line) rec.line.visible = state.showDots && (!isolateDots || highlighted);
      if (!state.showDots) { rec.halo.material.opacity = 0; return; }

      let op = (d.status === 'question' || d.status === 'resource' ? 0.92 : 0.68) * dotDim * layerDotDim;
      if (isolateDots) op = highlighted ? 0.98 : 0.035;
      if (isHover || isSel) op = 1;
      rec.mesh.material.opacity = op;
      rec.halo.material.opacity = (isolateDots && !highlighted) ? 0 : (isHover || isSel ? 0.92 : (isolateDots && highlighted ? 0.68 : 0));
      rec.halo.scale.setScalar(isSel ? 0.13 : (isolateDots && highlighted ? 0.105 : 0.08));

      const baseScale = (isolateDots && highlighted) ? 1.55 : (isSel ? 1.65 : 1);
      if (d.status === 'question') {
        rec.mesh.scale.setScalar(baseScale * (1 + Math.sin(elapsed * 1.8 + rec.phase) * 0.16));
      } else {
        rec.mesh.scale.setScalar(baseScale);
      }

      if (rec.drift && !pairDotSet) {
        const a = elapsed * 0.01 + rec.phase;
        rec.mesh.position.set(
          rec.basePos.x * Math.cos(a) - rec.basePos.z * Math.sin(a),
          rec.basePos.y + Math.sin(elapsed * 0.4 + rec.phase) * 0.01,
          rec.basePos.x * Math.sin(a) + rec.basePos.z * Math.cos(a)
        );
        rec.hit.position.copy(rec.mesh.position);
        rec.halo.position.copy(rec.mesh.position);
      } else if (pairDotSet) {
        rec.mesh.position.copy(rec.basePos);
        rec.hit.position.copy(rec.basePos);
        rec.halo.position.copy(rec.basePos);
      }
    });

    renderer.render(scene, camera);
  }

  /* ---------- Boot ---------- */
  buildRail();
  buildLegend();
  if (!(DATA.lines || []).length && DOTS.length) {
    $$('[data-rtab]').forEach((b) => b.classList.toggle('active', b.dataset.rtab === 'dots'));
    $$('[data-rp]').forEach((p) => p.classList.toggle('active', p.dataset.rp === 'dots'));
  }
  const ownerName = (DATA.meta && DATA.meta.owner) ? String(DATA.meta.owner).trim() : '';
  if (ownerName) {
    document.title = `${ownerName}的自我认知模式大网 · 自观`;
    const bt = $('#brand-title');
    if (bt) bt.innerHTML = `${esc(ownerName)}的<em>模式之网</em>`;
  }
  const roundNum = (DATA.meta && DATA.meta.round) ? Number(DATA.meta.round) : SESSIONS.length;
  const vb = $('#ver-badge');
  if (vb) vb.textContent = roundNum ? `第 ${roundNum} 轮` : '起步版';
  $('#sheet-date').textContent = (DATA.meta && (DATA.meta.updated || DATA.meta.generated)) || '—';

  const tabCounts = {
    sessions: `咨询轮次 · ${SESSIONS.length}`,
    dig: `待挖主题 · ${DIG_LIST.length}`,
    clusters: `散点归并 · ${CLUSTERS.length}`,
    candidates: `候选线 · ${CANDIDATES.length}`,
    pairs: `远距离同性质 · ${PAIRS.length}`,
    resources: `反证 · ${DOTS.filter((d) => d.status === 'resource').length}`,
    all: '全部'
  };
  $$('#lv-tabs [data-tab]').forEach((b) => {
    if (tabCounts[b.dataset.tab]) b.textContent = tabCounts[b.dataset.tab];
  });

  const dotRes = DOTS.filter((d) => d.status === 'resource').length;
  const dotUn = DOTS.filter((d) => d.status === 'unconnected' || d.status === 'question').length;
  const totalNodes = (DATA.lines || []).reduce((acc, l) => acc + (l.stages || []).length, 0);
  const parts = [];
  if (roundNum) parts.push(`第 <b>${roundNum}</b> 轮`);
  parts.push(`<b>${(DATA.lines || []).length}</b> 条主线`);
  if (totalNodes) parts.push(`<b>${totalNodes}</b> 节点`);
  if ((DATA.beliefs || []).length) parts.push(`<b>${(DATA.beliefs || []).length}</b> 核心信念`);
  parts.push(`<b>${DOTS.length - dotRes}</b> 散点（${dotUn} 未连线）`);
  parts.push(`<b>${dotRes}</b> 反证`);
  if (CANDIDATES.length) parts.push(`<b>${CANDIDATES.length}</b> 候选线`);
  $('#subline').innerHTML = parts.join(' · ');

  animate();

  /* URL Deep Links */
  const params = new URLSearchParams(location.search);
  if (params.has('noanim')) document.body.classList.add('no-anim');
  if (params.get('theta')) cam.theta = cam.tTheta = parseFloat(params.get('theta'));
  if (params.get('phi')) cam.phi = cam.tPhi = parseFloat(params.get('phi'));
  if (params.get('view') && ['globe', 'matrix', 'list'].includes(params.get('view'))) setView(params.get('view'));
  if (params.get('exit') === '1') { state.showExit = true; $('#btn-exit').setAttribute('aria-pressed', 'true'); exitObjs.forEach((o) => { o.mesh.visible = true; o.diamond.visible = true; }); }
  if (params.get('pairs') === '1') { state.showPairs = true; $('#btn-pairs').setAttribute('aria-pressed', 'true'); }
  if (params.get('labels') === '0') { state.showLineNames = false; $('#btn-labels').setAttribute('aria-pressed', 'false'); }
  if (params.get('links') === '0') { state.showLinks = false; $('#btn-links').setAttribute('aria-pressed', 'false'); }
  if (params.get('layer')) setLayerFocus(params.get('layer'));
  if (params.get('list')) { setView('list'); renderList(params.get('list') === '1' ? 'dig' : params.get('list')); }
  if (params.get('cluster')) selectCluster(params.get('cluster'));
  if (params.get('candidates') === '1') openCandidateIndex();
  if (params.get('dotindex')) openDotIndex(params.get('dotindex'));
  const sel = params.get('select');
  if (sel) {
    setTimeout(() => {
      if (nodeIndex[sel]) selectNode(sel, true);
      else if (dotIndex[sel]) selectDot(sel, true);
      else if (ghostObjs.some((g) => g.data.id === sel)) selectGhost(sel, true);
      else if (DATA.lines.some((l) => l.id === sel)) selectLine(sel, true);
      else if (DATA.beliefs.some((b) => b.id === sel)) selectBelief(sel, true);
      else if (DATA.links.some((x) => x.id === sel)) selectLink(sel);
    }, 100);
  }

  window.__netDebug = {
    state, lines, nodeIndex, linkObjs, dotIndex, pairObjs,
    setView, selectNode, selectLine, selectBelief, selectDot, selectLink, selectCluster, selectPair, resetCamera
  };
})();


/* Local event exploration. User data is rendered with textContent only. */
(() => {
  const data = window.__NET__, dots = data.dots || [], lines = data.lines || [];
  const byId = new Map(dots.map(d => [d.id,d]));
  const events = data.events || [], eventFor = d => events.find(e=>e.dots.includes(d.id));
  const words = s => new Set((String(s).toLowerCase().match(/[\u3400-\u9fff]{2,}|[a-z0-9]{2,}/g)||[])
    .flatMap(t=>/^[a-z0-9]/.test(t)?[t]:Array.from({length:t.length-1},(_,i)=>t.slice(i,i+2)))
    .filter(k=>!['今天','自己','一个','感觉','时候','但是','然后','觉得','没有','还是','就是','真的','什么','有点','一直','别人','怎么','已经','因为'].includes(k)));
  const body = d=>[d.title,d.text,d.theme,d.quote,d.against,d.question].filter(Boolean).join(' ');
  const index = dots.map(d=>[d,words(body(d))]);
  const freq = new Map();
  for (const [,set] of index) for(const k of set) freq.set(k,(freq.get(k)||0)+1);
  const groups = ['催促 催他 提醒 磨蹭 拖拉 着急','拒绝 不愿 答应 界限','生气 愤怒 发火 烦躁','道歉 对不起 修复','报价 定价 售价','害怕 担心 焦虑','休息 疲惫 累了','工作 事业 项目','亲子 孩子 儿子 女儿','肯定 表扬 认可'].map(s=>s.split(' '));
  function el(tag,txt,parent,cls=''){
    const x=document.createElement(tag); x.className=cls; x.textContent=txt;parent.append(x);return x;
  }
  function btn(text,parent,fn,cls=''){
    const b=el('button',text,parent,cls);b.type='button';b.onclick=fn;return b;
  }
  const box=el('dialog','',document.body,'journey');
  box.setAttribute('aria-label','从今天出发');
  box.addEventListener('keydown',e=>e.stopPropagation());
  const head=el('div','',box,'jr-row');
  el('h2','从今天出发',head);btn('返回星图 ×',head,()=>box.close());
  el('div','写一件事，或选择过去的一条线。离线查找相似词和已有连接，是否相关由你判断。',box,'jr-muted');
  const query=el('textarea','',box);query.placeholder='今天哪一刻，让你想多看一眼？';query.maxLength=3000;
  const nav=el('div','',box,'jr-row'), line=el('select','',nav);
  line.setAttribute('aria-label','从一条线出发');
  el('option','选择一条模式线',line).value='';
  for (const l of lines) el('option',l.name,line).value=l.id;
  const out=el('div','',box), chosen=new Set(), votes=new Map(), notes=new Map();
  let scene='', anchor='', base='', results=[], mode='', prompt='';
  const key=id=>JSON.stringify([scene,anchor,base,id]);
  function restoreReviews(){
    const stored=eventFor(byId.get(anchor)||{})?.reviews || {};
    for(const [id,review] of Object.entries(stored)){
      if(!votes.has(key(id)) && review?.verdict){
        votes.set(key(id),review.verdict);
        notes.set(key(id),review.reason||'');
      }
    }
  }
  function open(){
    if (!box.open) box.showModal();
    if (!mode) render('找联系');
  }
  document.querySelector('#journey-open').onclick=open;
  function find(id=''){
    scene=query.value.trim();anchor=id;base=line.value;chosen.clear();
    restoreReviews();
    const l=lines.find(t=>t.id===base), start=byId.get(id);
    const phrase=[scene,l?.name,l?.gist,start&&body(start)].filter(Boolean).join(' ');
    const keys=words(phrase), expanded=new Set();
    for(const g of groups) if(g.some(k=>phrase.includes(k))) for(const k of g)expanded.add(k);
    const hits=new Map(), add=(d,score,why)=>{
      if(!d || d.id===id || hits.has(d.id))return;
      hits.set(d.id,{d,score,why});
    };
    for (const [d,set] of index) {
      const overlap=[...keys].filter(k=>set.has(k)).sort((a,b)=>freq.get(a)-freq.get(b));
      const related=[...expanded].filter(k=>body(d).includes(k));
      const attached=base && (d.attach?.line===base || l?.exceptions?.some(t=>d.title && t.includes(d.title)));
      const sameEvent=start && eventFor(start) && eventFor(start)===eventFor(d);
      const score=overlap.reduce((s,k)=>s+1/Math.sqrt(freq.get(k)),0)+related.reduce((s,k)=>s+(['亲子','孩子','儿子','女儿'].includes(k)?.04:.42),0)+(attached?3:0);
      if(score>.14 || (overlap.length && keys.size<3)) add(d,score,[sameEvent?'同一次经历':null,attached?'已挂在所选线上':null,overlap.length?'共同词 · '+overlap.slice(0,4).join('、'):null,related.length?'近义线索 · '+related.slice(0,3).join('、'):null].filter(Boolean).join(' / '));
    }
    const seeds=new Set([id,...[...hits.values()].sort((a,b)=>b.score-a.score).slice(0,4).map(x=>x.d.id)]);
    for(const p of data.pairs||[])for(const [a,b] of [[p.a,p.b],[p.b,p.a]]){
      if(seeds.has(a))add(byId.get(b),a===id?5:.65,'经「'+byId.get(a)?.title+'」的旧对照 · '+p.why);
    }
    results=[...hits.values()].sort((a,b)=>b.score-a.score);
    render('找联系');
  }
  function card({d,why},parent){
    const x=el('article','',parent,d.status==='resource'?'jr-good':'');
    const evt=eventFor(d);
    el('small',[evt?.date||d.event_date||'发生时间待核',evt?.title,d.theme,d.status==='resource'?'另一种做法':'',d.id].filter(Boolean).join(' · '),x);
    el('h3',d.title,x);
    el('div',d.text||'',x);
    if(d.quote)el('blockquote',d.quote,x);
    for(const t of [why,d.against,d.boundary,d.attribution,[d.source,d.lines].filter(Boolean).join(' ')])if(t)el('p',t,x,'jr-muted');
    const actions=el('div','',x,'jr-row');
    btn(chosen.has(d.id)?'移出对照':'加入对照',actions,()=>{if(chosen.has(d.id))chosen.delete(d.id);else chosen.add(d.id);render(mode,true)});
    btn('从这点出发',actions,()=>{query.value='';line.value='';find(d.id)});
    btn('在星图定位',actions,()=>{box.close();window.__netDebug.setView('globe');window.__netDebug.selectDot(d.id,true)});
    if((scene||base||anchor)&&d.id!==anchor){
      const select=el('select','',actions);select.setAttribute('aria-label','关系判断 '+d.id);
      for(const label of ['待核对','有关联','只是表面像','没有关系'])el('option',label,select);
      select.value=votes.get(key(d.id))||'待核对';
      const note=el('input','',x); note.placeholder='哪里相像，哪里不同？可留空';note.value=notes.get(key(d.id))||'';
      note.oninput=()=>notes.set(key(d.id),note.value);
      select.onchange=()=>{votes.set(key(d.id),select.value);render(mode,true)};
    }
  }
  function render(next,keep=false){
    mode=next;out.replaceChildren();
    const tabs=el('div','',out,'jr-row');
    for (const t of ['找联系','放在一起看','看看这些年','我也曾经不同','全部散点','继续自观']){
      btn(t+(t==='放在一起看'?' · '+chosen.size:''),tabs,()=>render(t),mode===t?'jr-active':'');
    }
    const current=[scene,lines.find(l=>l.id===base)?.name,byId.get(anchor)?.title].filter(Boolean).join(' · ');
    if(current)el('h3',current,out);
    const rejected=id=>['没有关系','只是表面像'].includes(votes.get(key(id)));
    let rows=results.filter(x=>!rejected(x.d.id));
    if(next==='继续自观'){
      el('p','把下面这段发给能读取本人大网的自观。页面不会上传、自动保存或改变原档。关闭网页前请留存想保留的判断。',out);
      const text=el('textarea','',out);text.style.height='240px';text.readOnly=true;
      const take=dots.filter(d=>chosen.has(d.id)||votes.has(key(d.id))||notes.get(key(d.id)));
      text.value=['请用自观对照本人的模式大网。先核对差异和反例，不替我归因，未经确认不写入。','这次想看：'+current,anchor?'起点 '+anchor:'',...take.map(d=>[d.id,d.title,votes.get(key(d.id))||'待核对',notes.get(key(d.id))].filter(Boolean).join(' · '))].join('\n');
      btn('选中对话卡',out,()=>{text.focus();text.select()});return;
    }
    if(next==='找联系'){
      if(!current){el('p','也可以从「全部散点」选一段经历开始。',out);return}
      if(!rows.length)el('p','暂时没有可展示的联系。试试一个具体动作，也可以就停在这里。',out);
      const other=rows.filter(x=>x.d.status==='resource').slice(0,2);
      rows=[...new Set([...rows.slice(0,4),...other,...rows.slice(4,12)])];
      if(rows.length){
        const map=el('div','',out,'jr-path');
        for(const {d} of rows.slice(0,6))btn((votes.get(key(d.id))==='有关联'?'━━ ':'┄┄ ')+d.title,map,()=>out.querySelectorAll('article')[rows.findIndex(x=>x.d===d)].scrollIntoView({block:'center'}),d.status==='resource'?'jr-resource':'');
        el('p','虚线是待核对的联系，实线是你本次认可的联系。绿色标记另一种做法。同一事件可以有多个散点。',out,'jr-muted');
        if(!other.length)el('p','这次未找到相近的反例，可去「我也曾经不同」自己挑选。',out);
      }
    } else if(next==='放在一起看'){
      rows=dots.filter(d=>chosen.has(d.id)||d.id===anchor).map(d=>({d}));
      el('p','那时我在意什么？这一次的条件有什么不同？哪些是我还不知道的？',out);
    } else if(next==='看看这些年'){
      rows=dots.map(d=>({d,date:eventFor(d)?.date||d.event_date||'',why:d.recorded_at?'记录于 '+d.recorded_at:'未标记录时间'}))
        .sort((x,y)=>(x.date||'未知').localeCompare(y.date||'未知'));
      el('p','按已核实的发生时间排列。资料文件日期不代替发生时间，未知的放在后面。已标时间 '+rows.filter(x=>x.date).length+' / '+dots.length,out);
    } else rows=dots.filter(d=>next==='全部散点'||d.status==='resource').map(d=>({d}));
    if(!rows.length && next!=='找联系')el('p','这里还没有记录。可在其他页签加入对照。',out);
    if(next==='看看这些年' && !rows.some(x=>x.date))el('p','尚无可核实的日期。可以在继续自观时补记事件的发生时间。',out);
    const grid=el('section','',out,'jr-cards');
    rows.forEach(row=>card(row,grid));
    if(!keep)box.scrollTop=0;
  }
  btn('看看有什么联系',nav,()=>find(),'jr-active');
  query.oninput=line.onchange=()=>{out.replaceChildren();el('p','点击「看看有什么联系」刷新本次对照。',out)};
  btn('清空本次',nav,()=>{query.value='';line.value='';votes.clear();notes.clear();find()});
})();
