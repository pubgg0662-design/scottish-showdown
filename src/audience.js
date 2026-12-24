// Low-poly spectators for the playground. They stand outside the playable lane:
// behind the court (z < -4.8) or beside it (|x| > 8.0), while fighters stay in
// x ±5.75 around z ≈ 0. The audience is visual only and never touches combat.

const DEFAULT_SIGNS = ['SS', 'GO!', 'FIGHT!'];
const SHIRTS = [0xd94b3d, 0x2f6f8f, 0xf0e6d2, 0xe0a93b, 0x4f8a5b, 0x8a5aa8, 0xd97a9a, 0x3d4f7c, 0xe8ecef, 0xb85c38];
const PANTS = [0x25324a, 0x3a3f45, 0x4c3b2f, 0x2f4034, 0x5a4a6b];
const SKINS = [0xb98261, 0xa56f50, 0xc99772, 0x8d5c3f, 0xd2a17d, 0x9a684e];
const HAIRS = [0x1e1b19, 0x2b2320, 0x3a302a, 0x6b6862, 0x141414];
const BOARD_TINTS = [0xf2d59b, 0xf4b6ad, 0xbfe0ea, 0xf6e8a8, 0xd7c5ef, 0xc9e3c2, 0xffffff, 0xf7cfa0];

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function buildAudience(THREE, stageGroup) {
  const rand = seeded(20261224);
  const pick = list => list[Math.floor(rand() * list.length)];
  const round = v => Math.round(v * 1000) / 1000;

  // Stage-local spots. Row A sits on the apron just behind the court line,
  // row B stands in front of the boundary fence, and the side groups stand on
  // the concrete apron beyond the court end. None are inside the court.
  const spots = [];
  [-4.5, -2.7, -.9, .9, 2.7, 4.5].forEach((x, i) => spots.push({ x, z: -4.94 + (i % 2 ? -.045 : .03) }));
  [-5.2, -3.42, -1.66, 1.66, 3.42, 5.2].forEach((x, i) => spots.push({ x, z: -5.62 + (i % 2 ? .04 : -.03) }));
  for (const side of [-1, 1]) {
    [-1.35, .8, 2.85].forEach((z, i) => spots.push({ x: side * (8.20 + (i % 2 ? .12 : 0)), z: z + (side > 0 ? .18 : 0) }));
    [-.35, 1.85].forEach((z, i) => spots.push({ x: side * (8.95 + (i ? .1 : 0)), z: z + (side < 0 ? .22 : 0) }));
  }

  const spectators = spots.map((spot, i) => ({
    ...spot,
    yaw: Math.atan2(-spot.x, .2 - spot.z),
    scale: .9 + rand() * .16,
    phase: rand() * Math.PI * 2,
    rate: 2.05 + rand() * .95,
    amp: .055 + rand() * .04,
    shirt: pick(SHIRTS), pants: pick(PANTS), skin: pick(SKINS), hair: pick(HAIRS),
    tint: pick(BOARD_TINTS),
    signGroup: i % DEFAULT_SIGNS.length,
    boardSlot: 0
  }));

  // Hand-painted style sign textures. White backgrounds are tinted per board
  // through instance colours, so one texture works for every pastel board.
  const signCache = new Map();
  function signTexture(text) {
    if (signCache.has(text)) return signCache.get(text);
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 320;
    const g = canvas.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 320);
    g.strokeStyle = '#17130f'; g.lineWidth = 11; g.lineJoin = 'round';
    g.strokeRect(17, 17, 478, 286);
    const words = text.split(/\s+/).filter(Boolean);
    let lines = [text];
    if (words.length === 2) lines = words;
    else if (words.length > 2) {
      let best = 1, bestDiff = Infinity;
      for (let i = 1; i < words.length; i++) {
        const diff = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
        if (diff < bestDiff) { bestDiff = diff; best = i; }
      }
      lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
    }
    const maxWidth = 420, areaHeight = 244;
    g.font = '900 100px Arial, Helvetica, sans-serif';
    const widest = Math.max(...lines.map(line => g.measureText(line).width), 1);
    const size = Math.floor(Math.min(100 * maxWidth / widest, areaHeight / lines.length / 1.06));
    g.save();
    g.translate(256, 160);
    g.rotate(-.018);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#16120e';
    g.font = `900 ${Math.max(24, size)}px Arial, Helvetica, sans-serif`;
    const lineHeight = areaHeight / lines.length;
    lines.forEach((line, i) => g.fillText(line, 0, (i - (lines.length - 1) / 2) * lineHeight, 460));
    g.restore();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    signCache.set(text, texture);
    return texture;
  }

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const headGeo = new THREE.SphereGeometry(1, 8, 6);
  const hairGeo = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI * .56);
  const eyeGeo = new THREE.SphereGeometry(1, 6, 4);
  const stickGeo = new THREE.CylinderGeometry(1, 1, 1, 5);
  const paint = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .94, metalness: 0, flatShading: true });

  const meshes = [];
  function instanced(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    stageGroup.add(mesh);
    meshes.push(mesh);
    return mesh;
  }

  const count = spectators.length;
  const legs = instanced(unitBox, paint, count * 2);
  const torsos = instanced(unitBox, paint, count);
  const heads = instanced(headGeo, paint, count);
  const hairs = instanced(hairGeo, paint, count);
  const eyes = instanced(eyeGeo, paint, count * 2);
  const arms = instanced(unitBox, paint, count * 2);
  const sticks = instanced(stickGeo, paint, count);
  const boardGroups = DEFAULT_SIGNS.map((text, gi) => {
    const members = [];
    spectators.forEach((sp, i) => { if (sp.signGroup === gi) { sp.boardSlot = members.length; members.push(i); } });
    const defaultTexture = signTexture(text);
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .86, metalness: 0, map: defaultTexture });
    const mesh = instanced(unitBox, material, members.length);
    members.forEach((i, slot) => mesh.setColorAt(slot, new THREE.Color(spectators[i].tint)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return { mesh, material, members, defaultTexture };
  });

  const color = new THREE.Color();
  spectators.forEach((sp, i) => {
    legs.setColorAt(i * 2, color.setHex(sp.pants));
    legs.setColorAt(i * 2 + 1, color.setHex(sp.pants));
    torsos.setColorAt(i, color.setHex(sp.shirt));
    arms.setColorAt(i * 2, color.setHex(sp.shirt));
    arms.setColorAt(i * 2 + 1, color.setHex(sp.shirt));
    heads.setColorAt(i, color.setHex(sp.skin));
    hairs.setColorAt(i, color.setHex(sp.hair));
    eyes.setColorAt(i * 2, color.setHex(0x1b1613));
    eyes.setColorAt(i * 2 + 1, color.setHex(0x1b1613));
    sticks.setColorAt(i, color.setHex(0x4a3626));
  });
  for (const mesh of [legs, torsos, heads, hairs, eyes, arms, sticks]) {
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  // Part positions are authored for a one-unit tall set of primitives. The
  // spectator root supplies the per-person scale, position and facing.
  function part(tx, ty, tz, sx, sy, sz) {
    return new THREE.Matrix4().compose(new THREE.Vector3(tx, ty, tz), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
  }
  function arm(from, to) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a), length = dir.length();
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, new THREE.Vector3(.095, length + .035, .105));
  }
  const legL = part(-.10, .28, 0, .155, .56, .20);
  const legR = part(.10, .28, 0, .155, .56, .20);
  const torso = part(0, .845, 0, .45, .55, .25);
  const head = part(0, 1.295, 0, .185, .20, .185);
  const hair = part(0, 1.345, -.015, .195, .16, .195);
  const eyeL = part(-.062, 1.315, .162, .024, .032, .02);
  const eyeR = part(.062, 1.315, .162, .024, .032, .02);
  const armL = arm([-.225, 1.06, .02], [-.045, 1.405, .29]);
  const armR = arm([.225, 1.06, .02], [.045, 1.405, .29]);
  const stick = part(0, 1.37, .30, .022, .60, .022);
  const boardPivot = new THREE.Vector3(0, 1.60, .32);
  const boardOffset = new THREE.Matrix4().makeTranslation(0, .26, 0).multiply(new THREE.Matrix4().makeScale(.86, .52, .045));
  const identity = new THREE.Vector3(1, 1, 1);
  const BASE_Y = .035;

  const root = new THREE.Matrix4(), tmp = new THREE.Matrix4(), boardLocal = new THREE.Matrix4();
  const pos = new THREE.Vector3(), scale = new THREE.Vector3();
  const rootRot = new THREE.Quaternion(), boardRot = new THREE.Quaternion(), euler = new THREE.Euler();
  let winnerLabel = null;
  let reducedRendered = null;

  function update(time = 0, reduced = false) {
    // In reduced-motion mode the crowd can stand still; update once.
    if (reduced && reducedRendered === true) return;
    reducedRendered = reduced;
    const excited = winnerLabel !== null;
    const rateBoost = excited ? 1.8 : 1;
    const ampBoost = excited ? 2.15 : 1;
    for (let i = 0; i < count; i++) {
      const sp = spectators[i];
      const beat = Math.max(0, Math.sin(time * sp.rate * rateBoost + sp.phase));
      const hop = reduced ? 0 : sp.amp * ampBoost * beat ** 1.35;
      const sway = reduced ? 0 : Math.sin(time * 1.12 + sp.phase * 1.3) * .02;
      rootRot.setFromEuler(euler.set(0, sp.yaw, sway, 'YXZ'));
      scale.setScalar(sp.scale);
      root.compose(pos.set(sp.x, BASE_Y + hop, sp.z), rootRot, scale);
      const put = (mesh, index, template) => {
        tmp.multiplyMatrices(root, template);
        mesh.setMatrixAt(index, tmp);
      };
      put(legs, i * 2, legL);
      put(legs, i * 2 + 1, legR);
      put(torsos, i, torso);
      put(heads, i, head);
      put(hairs, i, hair);
      put(eyes, i * 2, eyeL);
      put(eyes, i * 2 + 1, eyeR);
      put(arms, i * 2, armL);
      put(arms, i * 2 + 1, armR);
      put(sticks, i, stick);

      const group = boardGroups[sp.signGroup];
      const wave = reduced ? 0 : Math.sin(time * (excited ? 7.4 : 2.35) + sp.phase * 1.9) * (excited ? .22 : .055);
      boardRot.setFromEuler(euler.set(0, 0, wave));
      boardLocal.compose(boardPivot, boardRot, identity).multiply(boardOffset);
      tmp.multiplyMatrices(root, boardLocal);
      group.mesh.setMatrixAt(sp.boardSlot, tmp);
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  }

  function setWinner(profile) {
    const label = String(profile?.nickname || profile?.name || '').trim().toUpperCase();
    if (!label) return clearWinner();
    winnerLabel = label;
    const texture = signTexture(label);
    for (const group of boardGroups) {
      group.material.map = texture;
      group.material.needsUpdate = true;
    }
  }
  function clearWinner() {
    if (winnerLabel === null) return;
    winnerLabel = null;
    for (const group of boardGroups) {
      group.material.map = group.defaultTexture;
      group.material.needsUpdate = true;
    }
  }
  function info() {
    return {
      count,
      winner: winnerLabel,
      signs: winnerLabel ? [winnerLabel] : DEFAULT_SIGNS.slice(),
      outsideLane: spectators.every(sp => sp.z <= -4.8 || Math.abs(sp.x) >= 8.05),
      spots: spectators.map(sp => ({ x: round(sp.x), z: round(sp.z) }))
    };
  }

  update(0, false);
  return { update, setWinner, clearWinner, info };
}
