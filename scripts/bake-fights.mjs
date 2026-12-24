import {combatPoses} from './combat-poses.mjs';
// Bake animation-only GLBs. The game never needs the original FBXs or a runtime
// retarget pass. Run with node scripts/bake-fights.mjs [source directory].
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import * as T from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { bakeKesari } from './kesari-pose.mjs';

const downloads = process.argv[2] || join(homedir(), 'Downloads');
const library = 'assets/3d/animations';
// Three's loaders/exporter use browser image and Blob APIs. No images are
// needed to read the bind transforms and only empty nodes are exported.
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({width:1, height:1});
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
function buffer(path) {
  const bytes = readFileSync(path);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
const glb = path => new GLTFLoader().parseAsync(buffer(path), '');
const mannequin = await glb(join(library, 'mannequin-man.glb'));
const moves = [
  // state, source, first/last frames at 30 fps. Cut lead-ins and dead holds.
  ['idleCombat', 'Fighting Idle', 0, 212],
  ['kick', 'Mma Kick', 2, 41],
  ['flyingKick', 'Flying Kick', 0, 40],
  ['sweep', 'Leg Sweep', 5, 42],
  ['swept', 'Sweep Fall', 16, 58],
  ['defeat', 'Falling Back Death', 1, 62],
  ['throw', 'Shoulder Throw, Aggressor', 36, 99],
  ['thrown', 'Shoulder Throw, Victim', 36, 99],
  ['walkForward', 'Walk'], ['walkBackward', 'Walk Backward'],
  ['jumpRise', 'Jump', 11, 33], ['crouching', 'Crouch', 0, 19],
  ['blocking', 'Block', 1, 12], ['punch', 'Punch', 0, 11],
  ['grab', 'Push', 0, 17], ['superAttack', 'Push'],
  ['hitReaction', 'Hit Reaction', 1, 24], ['victory', 'Cheering']
].map(([name, file, first = 0, last]) => {
  let scene = mannequin.scene;
  let clip = mannequin.animations.find(a => a.name === file);
  if (!clip) {
    scene = new FBXLoader().parse(buffer(join(downloads, file + '.fbx')), '');
    clip = scene.animations[0];
  }
  if (!clip || clip.duration < (last || 0) / 30 - .001) throw Error('Unexpected length for ' + file);
  return { name, scene, clip, first, last:last ?? Math.round(clip.duration * 30) };
});

const simple = { Hips:'Hips', Spine:'Spine', Chest:'Spine2', Neck:'Neck', Head:'Head' };
for (const [s, side] of [['L','Left'], ['R','Right']]) {
  for (const [to, from] of Object.entries({UpperArm:'Arm', LowerArm:'ForeArm', Hand:'Hand',
    UpperLeg:'UpLeg', LowerLeg:'Leg', Foot:'Foot'})) simple[to+'_'+s] = side+from;
}
const yAxis = new T.Vector3(0,1,0);
const world = node => node.getWorldQuaternion(new T.Quaternion());
const point = node => node.getWorldPosition(new T.Vector3());
function bake({name, scene, clip, first, last}, skeleton, map, guard) {
  const isFBX = scene !== mannequin.scene;
  const src = name => scene.getObjectByName('mixamorig' + name);
  const dst = name => skeleton.getBoneByName(name);
  const hip = dst('Hips');
  const base = hip.position.clone();
  const sourceHeight = point(src('Hips')).y;
  const unit = (base.y - point(dst('LeftFoot') || dst('Foot_L')).y) /
    (sourceHeight - point(src('LeftFoot')).y);
  // Both participants in a throw were captured in one X-axis coordinate system.
  // Rotate that system into each actor's local +Z. Game code moves their roots.
  const turn = name === 'throw' ? 1 : name === 'thrown' ? -1 : 0;
  const yaw = new T.Quaternion().setFromAxisAngle(yAxis, turn * Math.PI/2);
  const joints = Object.entries(map).map(([target, source]) => {
    const bone = dst(target), driver = src(source);
    const offset = world(driver).invert();
    // Source arms start in a T. Both target rigs start in an A, with different
    // elbow angles. Align rest-space segments before solving local rotations.
    let align = new T.Quaternion();
    if (/Arm$|Leg$|Hand$/.test(source)) {
      const limb = source.replace(/Hand$/, 'ForeArm');
      const joint = dst(Object.keys(map).find(key => map[key] === limb));
      const pivot = src(limb);
      const direction = node => point(node.children[0]).sub(point(node)).normalize();
      align.setFromUnitVectors(direction(joint), direction(pivot));
    }
    offset.multiply(align).multiply(world(bone));
    return {bone, driver, source, offset, values:[]};
  });
  const times = [], hips = [];
  const mixer = new T.AnimationMixer(scene);
  const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const walking = name.startsWith('walk');
  const keepGuard = walking || name === 'jumpRise' || name === 'crouching';
  const guardTracks = new Map(guard?.tracks.map(t => [t.name, t.createInterpolant()]));
  for (let i = first; i <= last; i++) {
    const t = (i-first)/30;
    times.push(t);
    mixer.setTime(Math.min(clip.duration, i/30));
    scene.updateMatrixWorld(true);
    const pos = point(src('Hips')).applyQuaternion(yaw);
    // Preserve planted foot motion, falls, and crouches. Exclude world travel
    // for walking, the flying kick and the paired throw.
    const z = turn ? (pos.z + (turn === 1 ? -32 : 131)) * .01 :
      name === 'flyingKick' || walking ? 0 : pos.z * unit;
    hips.push(base.x + (turn ? pos.x * .01 : pos.x * unit), base.y + (pos.y-sourceHeight)*unit, base.z + z);
    for (const j of joints) {
      j.global = yaw.clone().multiply(world(j.driver)).multiply(j.offset).normalize();
      // Relax the rear glove just below eye level for both silhouettes.
      if (name === 'idleCombat' && ['RightArm','RightForeArm','RightHand'].includes(j.source)) {
        const angle = j.source === 'RightArm' ? .2 : .4;
        j.global.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0), angle));
      }
      const parent = joints.find(p => p.bone === j.bone.parent);
      const local = parent ? parent.global.clone().invert().multiply(j.global) : j.global.clone();
      if (keepGuard && /Arm|Shoulder|Hand|Spine|Neck|Head/.test(j.source)) {
        const phase = t * 2 * Math.PI / ((last-first)/30);
        const sample = guardTracks.get(j.bone.name + '.quaternion').evaluate(.2 + .2 * Math.sin(phase));
        if (/Arm|Shoulder|Hand/.test(j.source)) {
          local.fromArray(sample);
          // Let the guard counter-swing with the planted foot.
          if (walking && /RightArm|LeftArm/.test(j.source)) {
            const sign = j.source === 'LeftArm' ? 1 : -1;
            local.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),sign*.105*Math.sin(phase)));
          }
        } else if (walking) {
          local.slerp(new T.Quaternion().fromArray(sample),.46);
        }
      }
      if (!isFBX && name === 'punch' && j.source === 'Hips') {
        // Aim the lead hand down the fighting lane.
        local.premultiply(new T.Quaternion().setFromAxisAngle(yAxis, -.38));
      }
      if (j.values.length && local.dot(new T.Quaternion().fromArray(j.values, j.values.length-4)) < 0) {
        local.set(-local.x,-local.y,-local.z,-local.w);
      }
      j.values.push(...local.toArray());
    }
  }
  mixer.stopAllAction();
  scene.updateMatrixWorld(true);
  const tracks = joints.map(j => new T.QuaternionKeyframeTrack(j.bone.name + '.quaternion', times, j.values));
  tracks.push(new T.VectorKeyframeTrack('Hips.position', times, hips));
  const result = new T.AnimationClip(name, -1, tracks).optimize();
  if (!result.validate()) throw Error('Invalid output for ' + name);
  return result;
}
// Between throws, both roots reverse direction. Counter-rotate the final
// hip transform to preserve the exact world pose, then come through a low
// stance into the initial grip for the next throw.
function throwLink(clip, crouch) {
  const tracks=clip.tracks.map(track=>{
    const size=track.getValueSize();
    const start=track.values.slice(-size);
    const end=track.values.slice(0,size);
    const low=crouch.tracks.find(t=>t.name===track.name).values.slice(-size);
    if(track.name==='Hips.quaternion'){
      new T.Quaternion().setFromAxisAngle(yAxis,Math.PI)
        .multiply(new T.Quaternion().fromArray(start)).toArray(start);
    }
    if(track.name==='Hips.position'){
      start[0]*=-1;
      // The combat controller has already applied the Z track to world X.
      start[2]=end[2]=0;
      low[2]=-.155; // Give the heads room as both lean into the grip.
    }
    return new track.constructor(track.name,[0,.24,.42],[...start,...low,...end]);
  });
  return new T.AnimationClip(clip.name+'Link',-1,tracks);
}

const targets=[
  ['01-chandra-mohan','roster'],['chandra-mohan-punch','chandra'],
  ['02-sahil-rigged','sahil'],['04-sanjay-biswas-rigged','sanjay'],
  ['11-geet-avinash-rigged','geet'],['14-skt-rigged','skt'],['21-bihu-rigged','bihu']
];
for (const [model, id] of targets) {
  const detailed=id!=='roster'&&id!=='chandra';
  const target = await glb('assets/3d/characters/' + model + '.glb');
  let skeleton;
  target.scene.traverse(node => { if (node.isSkinnedMesh) skeleton = node.skeleton; });
  // The KinemIQ export opens in the first jab frame, not its actual bind pose.
  skeleton.pose();
  target.scene.updateMatrixWorld(true);
  const map = id === 'roster' ? simple : Object.fromEntries(skeleton.bones
    .filter(b => /^(Hips|Spine[12]?|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand|UpLeg|Leg|Foot|ToeBase))$/.test(b.name))
    .map(b => [b.name,b.name]));
  const nodes = new T.Group();
  const exported=Object.keys(map);
  if(detailed)exported.push(...skeleton.bones.map(b=>b.name).filter(name=>/Hand.+[123]$/.test(name)));
  for (const key of exported) {
    const node = new T.Object3D();
    node.name = key;
    nodes.add(node);
  }
  const animations = [];
  for (const move of moves) animations.push(bake(move, skeleton, map, animations[0]));
  for(const key of ['throw','thrown']){
    animations.push(throwLink(animations.find(a=>a.name===key), animations.find(a=>a.name==='crouching')));
  }
  if(!detailed)animations.push(bakeKesari(skeleton, animations[0]));
  combatPoses(skeleton, animations, id);
  const output = await new GLTFExporter().parseAsync(nodes, {binary:true, animations});
  writeFileSync(join(library, id+'-combat.glb'), new Uint8Array(output));
  console.log(id, animations.length, 'clips,', output.byteLength, 'bytes');
}
