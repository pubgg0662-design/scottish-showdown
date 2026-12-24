import {gud} from './gud-meteor.js';
import {kesari} from './kesari.js';
// Named tracks bind directly to the cloned skeleton. Only immutable clips are
// shared across matches. Each actor has a mixer, blend weights and travel curve.
export const durations = {
  walkForward:1.0, walkBackward:1.12, crouching:.22, blocking:.14,
  jumpRise:.72, airKick:.48, knockdown:1.45, getUp:.82, punch:.39, cross:.48, uppercut:.64, kick:.66,
  flyingKick:.84, sweep:.79, swept:1.08, grab:.4, throw:1.02, thrown:1.02, throwLink:.42, thrownLink:.42,
  idleCombat:8.15, superAttack:1.05, hitReaction:.3, victory:1.4, defeat:1.26,
  kesari:kesari.duration, gudMeteor:gud.duration, churaToss:gud.duration-gud.lift
};

export function combatMixer(THREE, model, library, punches = {}) {
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  const travel = {};
  for (const original of library.animations) {
    const clip = original.clone();
    const key = clip.name;
    const hips = clip.tracks.find(t => t.name === 'Hips.position');
    if (!hips || clip.tracks.some(t => !model.getObjectByName(t.name.split('.')[0]))) {
      throw Error('Incompatible animation rig for ' + key);
    }
    if (key === 'throw' || key === 'thrown') {
      // Hand off paired travel to the collision controller, preserving hip
      // elevation and the lateral offset between the two bodies in the clip.
      const z = hips.values.filter((_,i) => i % 3 === 2);
      travel[key] = new THREE.LinearInterpolant(hips.times, z, 1);
      for (let i=2; i<hips.values.length; i+=3) hips.values[i] = 0;
    }
    if (key === 'idleCombat' && punches.punch) clip.name = 'Chandra_Boxing_Guard';
    actions[key] = mixer.clipAction(clip);
  }
  for (const [key, original] of Object.entries(punches)) {
    if (!original) continue;
    // The jab has a long lead-in and almost two seconds of settling. Its
    // authored strike points diagonally across the source scene.
    const clip = key === 'punch' ? THREE.AnimationUtils.subclip(original, original.name, 16, 36, 30) : original.clone();
    if (key === 'punch') {
      const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), .82);
      const hips = clip.tracks.find(t => t.name === 'Hips.quaternion');
      const rotation = new THREE.Quaternion();
      for (let i=0; i<hips.values.length; i+=4) {
        rotation.fromArray(hips.values,i).premultiply(facing).toArray(hips.values,i);
      }
    }
    actions[key] = mixer.clipAction(clip);
  }
  {
    // Blend the lower-body keys into a real knee bend for the low jab. Keep
    // the original jab's fingers, shoulders and timing.
    const low = actions.punch.getClip().clone();
    const crouch = actions.crouching.getClip();
    const q = new THREE.Quaternion(), target = new THREE.Quaternion();
    for (const track of low.tracks) {
      const bend = crouch.tracks.find(t => t.name === track.name);
      if (!bend) continue;
      if (track.name === 'Hips.position') {
        for (let i=1; i<track.values.length; i+=3) track.values[i] -= .38;
      } else if (/Leg|Foot|Toe|Hips/.test(track.name)) {
        target.fromArray(bend.values, bend.values.length-4);
        for (let i=0; i<track.values.length; i+=4) {
          q.fromArray(track.values,i).slerp(target,.66).toArray(track.values,i);
        }
      }
    }
    actions.lowJab = mixer.clipAction(low);
  }
  actions.airborneHit = actions.hitReaction;
  actions.jumpAnticipation = actions.landing = actions.crouching;
  actions.airborneMovement = actions.jumpRise;
  const looped = new Set(['idleCombat','walkForward','walkBackward','victory']);
  const active = new Map();
  let elapsed = 0, fade = 0;
  mixer.animations = actions;
  mixer.animationController = {
    actions, travel, currentName:null,
    play(name, seconds=.12, restart=false, move) {
      const action = actions[move === 'lowJab' ? move : name] || actions.idleCombat;
      this.currentName = name;
      if (action === mixer.currentAction && !restart) return;
      // Start from the actual weights, including any interrupted transition.
      // This avoids one frame of bind pose on fast chains or direction changes.
      for (const a of active.keys()) active.set(a, a.getEffectiveWeight());
      const weight = active.get(action) ?? 0;
      active.set(action, weight);
      action.reset().setEffectiveWeight(weight);
      action.clampWhenFinished = !looped.has(name);
      action.setLoop(looped.has(name) ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      const duration = durations[action.getClip().name] || durations[name] ||
        (action === actions.crouching ? durations.crouching : null);
      if (duration) action.setDuration(duration);
      mixer.currentAction = action;
      action.play();
      elapsed = 0;
      fade = active.size === 1 ? 0 : seconds;
      this.blend(0);
    },
    blend(dt) {
      elapsed += dt;
      const t = fade ? Math.min(1, elapsed / fade) : 1;
      const k = t*t*(3-2*t);
      for (const [a, start] of active) {
        const goal = a === mixer.currentAction ? 1 : 0;
        a.setEffectiveWeight(start + (goal-start)*k);
        if (t === 1 && !goal) {
          a.stop();
          active.delete(a);
        }
      }
    }
  };
  mixer.animationController.play('idleCombat',0);
  mixer.update(0);
  return mixer;
}

// Preselect extremal vertices for each body segment once. This keeps footwear,
// elbows, backs and heads above the court even during rolls and knockouts.
const supports = new WeakMap();
function supportIndices(geometry) {
  if (supports.has(geometry)) return supports.get(geometry);
  const {position,skinIndex,skinWeight} = geometry.attributes;
  const extremes = new Map();
  for (let i=0; i<position.count; i++) {
    let k=0;
    for (let j=1; j<4; j++) if (skinWeight.getComponent(i,j)>skinWeight.getComponent(i,k)) k=j;
    const bone = skinIndex.getComponent(i,k);
    for (let a=0; a<3; a++) {
      const v=position.getComponent(i,a);
      for (const sign of [-1,1]) {
        const key=(bone*3+a)*2+(sign===1?1:0);
        if (!extremes.has(key) || extremes.get(key).v < sign*v) extremes.set(key,{v:sign*v,i});
      }
    }
  }
  const indices = [...new Set(Array.from(extremes.values(), e => e.i))];
  supports.set(geometry,indices);
  return indices;
}

export function groundProbes(THREE, model) {
  const samples = [];
  model.traverse(mesh => {
    if (mesh.isSkinnedMesh) samples.push({mesh,indices:supportIndices(mesh.geometry)});
  });
  return {samples, point:new THREE.Vector3(), rawMinY:0, correctedMinY:0, correction:0};
}

export function plantFeet(fighter) {
  const u = fighter.userData;
  const contact = u.groundContact;
  if (!contact) return;
  fighter.updateMatrixWorld(true);
  let bottom = Infinity;
  for (const {mesh,indices} of contact.samples) {
    for (const i of indices) {
      mesh.getVertexPosition(i,contact.point).applyMatrix4(mesh.matrixWorld);
      bottom = Math.min(bottom,contact.point.y);
    }
  }
  // Allow the authored airborne portion of each stunt to leave the floor.
  const airborne = ['flyingKick','swept','thrown','defeat'].includes(u.action);
  const correction = fighter.position.y - bottom;
  contact.rawMinY = bottom;
  contact.correction = airborne ? Math.max(0,correction) : correction;
  contact.correctedMinY = bottom + contact.correction;
  // Ground samples are in world space. The body is local to the scaled fighter.
  u.body.position.y += contact.correction / fighter.scale.y;
}

// The export includes dangling cloth chains between the trouser legs. The
// mocap rig has no cloth tracks. Let these vertices follow the nearest thigh
// during wide stances and kicks, preserving all other skin weights.
const fittedGeometry = new WeakMap();
export function stabilizeTrousers(mesh) {
  const original = mesh.geometry;
  if (!fittedGeometry.has(original)) {
    const geometry = original.clone();
    const {position,skinIndex} = geometry.attributes;
    const bones=mesh.skeleton.bones;
    const left=bones.indexOf(mesh.skeleton.getBoneByName('LeftUpLeg'));
    const right=bones.indexOf(mesh.skeleton.getBoneByName('RightUpLeg'));
    const support=bones.map(b=>b.name.startsWith('kq_cloth_'));
    for(let i=0;i<position.count;i++){
      const leg=position.getX(i)>-.003?left:right;
      for(let j=0;j<4;j++){
        if(support[skinIndex.getComponent(i,j)])skinIndex.setComponent(i,j,leg);
      }
    }
    fittedGeometry.set(original,geometry);
  }
  mesh.geometry=fittedGeometry.get(original);
}
