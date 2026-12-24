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

  // Stagger the raised row by half a seat. The ends wrap around the
  // planters and benches, leaving the foreground open to the camera.
  const floor = .035, rise = .39, pitch = .60;
  const spots = [];
  for (let i = 0; i < 25; i++) {
    spots.push({ x: (i - 12) * pitch, y: floor, z: -5.06 });
  }
  for (let i = 0; i < 24; i++) {
    spots.push({ x: (i - 11.5) * pitch, y: floor + rise, z: -5.78, sign: i % 3 === 1 });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      spots.push({ x: side * 8.22, y: floor, z: -2.66 + i * pitch });
    }
    for (let i = 0; i < 14; i++) {
      spots.push({ x: side * 9.04, y: floor + rise, z: -5.36 + i * pitch, sign: i % 4 === 0 });
    }
  }

  let signCount = 0, capCount = 0;
  const spectators = spots.map((spot, i) => ({
    ...spot,
    yaw: Math.atan2(-spot.x, .2 - spot.z) * .84 + (rand() - .5) * .18,
    scale: .84 + rand() * .15,
    phase: rand() * Math.PI * 2,
    rate: 2.05 + rand() * .95,
    amp: .035 + rand() * .055,
    shirt: pick(SHIRTS), pants: pick(PANTS), skin: pick(SKINS), hair: pick(HAIRS),
    tint: pick(BOARD_TINTS),
    gesture: Math.floor(rand() * 4),
    capSlot: (i * 7) % 11 < 3 ? capCount++ : -1,
    signGroup: spot.sign ? signCount % DEFAULT_SIGNS.length : -1,
    stickSlot: spot.sign ? signCount++ : -1,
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
    // Compress longer names horizontally before shrinking their cap height.
    g.font = `900 ${Math.max(112, size)}px Arial, Helvetica, sans-serif`;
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
  const detailGeo = new THREE.SphereGeometry(1, 6, 4);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 7);
  const paint = new THREE.MeshLambertMaterial();

  const tiers = new THREE.InstancedMesh(unitBox, new THREE.MeshLambertMaterial({ color: 0x6d7880 }), 3);
  tiers.setMatrixAt(0, part(0, floor + rise / 2, -5.78, 14.6, rise, .76));
  for (const side of [-1, 1]) {
    tiers.setMatrixAt(side < 0 ? 1 : 2, part(side * 9.04, floor + rise / 2, -1.46, .74, rise, 8.5));
  }
  tiers.receiveShadow = true;
  stageGroup.add(tiers);

  // Padded courtside barrier, with a contrasting top edge on each run.
  const rail = new THREE.InstancedMesh(unitBox, paint, 6);
  for (const [i, x, z, width, depth] of [
    [0, 0, -4.69, 12.45, .10],
    [1, -7.8, .04, .10, 6.04],
    [2,  7.8, .04, .10, 6.04]
  ]) {
    rail.setMatrixAt(i, part(x, .24, z, width, .46, depth));
    rail.setColorAt(i, new THREE.Color(0x243555));
    rail.setMatrixAt(i+3, part(x, .48, z, width + .02, .045, depth + .02));
    rail.setColorAt(i+3, new THREE.Color(0xffb532));
  }
  rail.receiveShadow = true;
  stageGroup.add(rail);

  const meshes = [];
  function instanced(geometry, material, count, casts = true) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    stageGroup.add(mesh);
    meshes.push(mesh);
    return mesh;
  }

  const count = spectators.length;
  const legs = instanced(cylinder, paint, count * 2);
  const torsos = instanced(new THREE.CylinderGeometry(1, .87, 1, 10), paint, count);
  const heads = instanced(headGeo, paint, count);
  const hairs = instanced(hairGeo, paint, count, false);
  const brims = instanced(detailGeo, paint, capCount, false);
  const faces = instanced(detailGeo, paint, count * 3, false);
  const hands = instanced(detailGeo, paint, count * 2, false);
  const arms = instanced(cylinder, paint, count * 4);
  const sticks = instanced(cylinder, paint, signCount, false);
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
    const cap = sp.capSlot >= 0;
    for (let side = 0; side < 2; side++) {
      legs.setColorAt(i * 2 + side, color.setHex(sp.pants));
      arms.setColorAt(i * 4 + side * 2, color.setHex(sp.shirt));
      arms.setColorAt(i * 4 + side * 2 + 1, color.setHex(sp.skin));
      hands.setColorAt(i * 2 + side, color.setHex(sp.skin));
      faces.setColorAt(i * 3 + side, color.setHex(0x1b1613));
    }
    torsos.setColorAt(i, color.setHex(sp.shirt));
    heads.setColorAt(i, color.setHex(sp.skin));
    hairs.setColorAt(i, color.setHex(cap ? sp.shirt : sp.hair));
    if (cap) brims.setColorAt(sp.capSlot, color.setHex(sp.shirt));
    faces.setColorAt(i * 3 + 2, color.setHex(0x581f1e));
    if (sp.sign) sticks.setColorAt(sp.stickSlot, color.setHex(0x4a3626));
  });
  for (const mesh of meshes) {
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  // Part positions are authored for a one-unit tall set of primitives. The
  // spectator root supplies the per-person scale, position and facing.
  function part(tx, ty, tz, sx, sy, sz) {
    return new THREE.Matrix4().compose(new THREE.Vector3(tx, ty, tz), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
  }
  function arm(from, to, radius) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a), length = dir.length();
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, new THREE.Vector3(radius, length + .04, radius));
  }
  const legL = part(-.10, .29, 0, .089, .58, .10);
  const legR = part(.10, .29, 0, .089, .58, .10);
  const torso = part(0, .83, 0, .228, .56, .156);
  const head = part(0, 1.285, 0, .185, .201, .185);
  const hair = part(0, 1.383, -.021, .197, .145, .195);
  const brim = part(0, 1.375, .158, .189, .024, .129);
  const eyeL = part(-.062, 1.299, .164, .022, .031, .018);
  const eyeR = part(.062, 1.299, .164, .022, .031, .018);
  const chant = part(0, 1.221, .173, .039, .041, .017);
  const smile = part(0, 1.221, .173, .053, .017, .017);

  // Precompute each bent arm relative to its shoulder. A single rotation
  // then pumps the whole arm while the sign holders keep a steady grip.
  const shoulder = .19, height = 1.04;
  const poses = [
    [[.31, 1.23, .12], [.29, 1.49, .11]],
    [[.29, .81, .04], [.24, .91, .29]],
    [[.26, .94, .18], [.14, 1.18, .30]],
    [[.22, 1.35, .21], [.05, 1.62, .19]]
  ].map(([elbow, hand]) => [-1, 1].map(side => {
    const local = ([x, y, z]) => [side * (x - shoulder), y - height, z];
    return {
      sleeve: arm([0,0,0], local(elbow), .079),
      forearm: arm(local(elbow), local(hand), .054),
      fist: part(...local(hand), .073, .075, .07)
    };
  }));
  const gestures = [[0, 0], [1, 0], [0, 1], [2, 2]];
  const stick = part(0, 1.65, .19, .022, .28, .022);
  const boardPivot = new THREE.Vector3(0, 1.73, .19);
  const boardOffset = new THREE.Matrix4().makeTranslation(0, .26, 0).multiply(new THREE.Matrix4().makeScale(.86, .52, .045));
  const identity = new THREE.Vector3(1, 1, 1);
  const pivot = new THREE.Matrix4();

  const root = new THREE.Matrix4(), tmp = new THREE.Matrix4(), boardLocal = new THREE.Matrix4();
  const pos = new THREE.Vector3(), scale = new THREE.Vector3();
  const rootRot = new THREE.Quaternion(), boardRot = new THREE.Quaternion(), euler = new THREE.Euler();
  let winnerLabel = null;
  let reducedRendered = false;
  let lastTime = 0, cheerTime = 0;

  function put(mesh, index, template, parent = root) {
    tmp.multiplyMatrices(parent, template);
    mesh.setMatrixAt(index, tmp);
  }

  function update(time = 0, reduced = false) {
    // Advance the rhythm continuously when a round ends or the game resumes.
    const dt = Math.max(0, Math.min(.08, time - lastTime));
    lastTime = time;
    // In reduced-motion mode the crowd can stand still; update once.
    if (reduced && reducedRendered) return;
    reducedRendered = reduced;
    const excited = winnerLabel !== null;
    if (!reduced) cheerTime += dt * (excited ? 1.8 : 1);
    const ampBoost = excited ? 2.15 : 1;
    for (let i = 0; i < count; i++) {
      const sp = spectators[i];
      const phase = cheerTime * sp.rate + sp.phase;
      const beat = Math.max(0, Math.sin(phase));
      const hop = reduced ? 0 : sp.amp * ampBoost * beat ** 1.35;
      const sway = reduced ? 0 : Math.sin(cheerTime * 1.12 + sp.phase * 1.3) * .02;
      rootRot.setFromEuler(euler.set(0, sp.yaw, sway, 'YXZ'));
      scale.setScalar(sp.scale);
      root.compose(pos.set(sp.x, sp.y + hop, sp.z), rootRot, scale);
      put(legs, i * 2, legL);
      put(legs, i * 2 + 1, legR);
      put(torsos, i, torso);
      put(heads, i, head);
      put(hairs, i, hair);
      if (sp.capSlot >= 0) put(brims, sp.capSlot, brim);
      put(faces, i * 3, eyeL);
      put(faces, i * 3 + 1, eyeR);
      put(faces, i * 3 + 2, excited || i % 3 === 0 ? chant : smile);
      const pump = reduced ? 0 : Math.sin(phase * 1.8);
      for (let side = 0; side < 2; side++) {
        const gesture = sp.sign ? 3 : gestures[sp.gesture][side];
        const pose = poses[gesture][side];
        const angle = gesture === 3 ? 0 : gesture === 0 ? .29 + .36 * pump : .21 * pump;
        pivot.makeRotationX(angle).setPosition(side ? shoulder : -shoulder, height, 0).premultiply(root);
        put(arms, i * 4 + side * 2, pose.sleeve, pivot);
        put(arms, i * 4 + side * 2 + 1, pose.forearm, pivot);
        put(hands, i * 2 + side, pose.fist, pivot);
      }
      if (!sp.sign) continue;
      put(sticks, sp.stickSlot, stick);
      const group = boardGroups[sp.signGroup];
      const wave = reduced ? 0 : Math.sin(cheerTime * 2.75 + sp.phase * 1.9) * (excited ? .22 : .055);
      boardRot.setFromEuler(euler.set(0, -sp.yaw * .52, wave, 'YXZ'));
      boardLocal.compose(boardPivot, boardRot, identity).multiply(boardOffset);
      tmp.multiplyMatrices(root, boardLocal);
      group.mesh.setMatrixAt(sp.boardSlot, tmp);
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  }

  function setWinner(profile) {
    const label = String(profile?.name || '').trim().toUpperCase();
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
