import {MultiplayerManager,generateRoomCode} from './net/multiplayerManager.js';
import {Duel,movement,movementMask} from './net/duel.js';
import {prepareSahilSkin} from './sahil-fx.js';
import {sahil,preloadSahil,buildSahil} from './sahil.js';
import {campus,preloadCampus,buildCampus} from './campus.js';
import {loadSuperAssets,playSuperClip,warmSuperKit} from './super-kit.js';
import {jhatka,preloadJhatka,warmJhatka,buildJhatka} from './jhatka.js';
import {bapu,buildBapu,warmBapu} from './bapu.js';
import {prepareBapu} from './bapu-sketch.js';
import {gud, buildGudMeteor, churaHeight} from './gud-meteor.js';
import {Round} from './round.js';
import {signature} from './super-timing.js';
import {kesari, buildKesariSequence} from './kesari.js';
import {stabilizeTrousers, combatMixer, durations, groundProbes, plantFeet} from './motion.js';
import {buildAudience} from './audience.js';
const androidApp=navigator.userAgent.includes('ScottishShowdownAndroid');
const mobileGraphics=document.body.classList.contains('mobile-game');
document.body.classList.toggle('android-app',androidApp);
// Graphics presets, FPS cap, touch override and the FPS counter persist locally.
// First launch (no saved preference) auto-detects a safe preset for the device.
const SETTINGS_KEY='scottish-showdown:settings-v1';
const lowEndDevice=mobileGraphics&&(((navigator.deviceMemory!==undefined)&&navigator.deviceMemory<=4)||(Number(navigator.hardwareConcurrency)||8)<=2);
const QUALITY_PRESETS={
  high:{label:'High',dprCap:1.5,renderScale:1,shadows:true,shadowSize:1024,bloom:true,lights:true,crowdEvery:2,particleScale:1},
  balanced:{label:'Smooth',dprCap:1,renderScale:.85,shadows:false,shadowSize:512,bloom:false,lights:true,crowdEvery:3,particleScale:.6},
  saver:{label:'Power Saver',dprCap:1,renderScale:.8,shadows:false,shadowSize:512,bloom:false,lights:false,crowdEvery:0,particleScale:.25}
};
const defaultSettings={quality:lowEndDevice?'saver':mobileGraphics?'balanced':'high',fpsCap:lowEndDevice?30:60,showFps:false,touch:'auto'};
const settings={...defaultSettings};
try{
  const saved=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'null');
  if(saved&&typeof saved==='object'){
    if(['high','balanced','saver'].includes(saved.quality))settings.quality=saved.quality;
    if(saved.fpsCap===60||saved.fpsCap===30)settings.fpsCap=saved.fpsCap;
    if(typeof saved.showFps==='boolean')settings.showFps=saved.showFps;
    if(['auto','on','off'].includes(saved.touch))settings.touch=saved.touch;
  }
}catch{}
let quality=settings.quality;
let fpsCap=settings.fpsCap;
let uiReady=false;
let THREE, GLTFLoader = null, SkeletonUtils = null;
try {
  THREE = await import('three');
} catch (primaryError) {
  try {
    THREE = await import('https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js');
  } catch (firstError) {
    try { THREE = await import('https://unpkg.com/three@0.161.0/build/three.module.js'); }
    catch (secondError) {
      document.body.innerHTML = '<main style="min-height:100vh;display:grid;place-items:center;background:#07101b;color:#f5f7fb;font:16px system-ui;padding:24px;text-align:center"><section><h1>Scottish Showdown could not load</h1><p>Three.js could not be downloaded. Connect to the internet and reload the page.</p></section></main>';
      throw secondError;
    }
  }
}
try {
  const [loaderModule, skeletonModule] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/utils/SkeletonUtils.js')
  ]);
  GLTFLoader = loaderModule.GLTFLoader;
  SkeletonUtils = skeletonModule;
} catch (assetModuleError) {
  console.warn('Rigged character modules unavailable; procedural characters remain enabled.', assetModuleError);
}
const gltfLoader = GLTFLoader ? new GLTFLoader() : null;
const characterAssetCache = new Map();
// Post-processing modules are optional; the game falls back to a plain renderer if
// they cannot be loaded (offline/CI environments).
let EffectComposer = null, RenderPass = null, UnrealBloomPass = null, OutputPass = null;
// Mobile uses the direct renderer to avoid full-screen blur buffers.
if(!mobileGraphics && settings.quality!=='saver')try {
  const [composerModule, renderPassModule, bloomModule, outputModule] = await Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'),
    import('three/addons/postprocessing/RenderPass.js'),
    import('three/addons/postprocessing/UnrealBloomPass.js'),
    import('three/addons/postprocessing/OutputPass.js')
  ]);
  EffectComposer = composerModule.EffectComposer;
  RenderPass = renderPassModule.RenderPass;
  UnrealBloomPass = bloomModule.UnrealBloomPass;
  OutputPass = outputModule.OutputPass;
} catch (postFxError) {
  console.warn('Post-processing unavailable; using the base renderer.', postFxError);
}
// The baked clips must match the move names and timing used by this build.
const combatRevision = new URL(import.meta.url).search;
const COMBAT_LIBRARY = './assets/3d/animations/roster-combat.glb' + combatRevision;
const CHANDRA_LIBRARY = './assets/3d/animations/chandra-combat.glb' + combatRevision;
const CHANDRA_KINEMIQ_RIG_URL = './assets/3d/characters/chandra-mohan-punch.glb';
const CHANDRA_CROSS_ANIMATION_URL = './assets/3d/characters/chandra-cross-animation.glb';
const CHANDRA_UPPERCUT_ANIMATION_URL = './assets/3d/characters/chandra-uppercut-animation.glb';
// The School Playground is an original Three.js environment informed by the school
// Game Court gallery; no school photograph is used as the fighting backdrop.
const roster = [
  {id:1,name:'KESARI KING',role:'Math Teacher',superName:'BOLO ZUBAAN KESARI',superKey:'kesari',superDuration:signature.duration,portrait:'./assets/3d/portraits/chandra-mohan.webp',skin:'#a86f53',hair:'#24201e',shirt:'#aeb9cb',pants:'#202e45',build:.94,hairStyle:'short',moustache:true,glasses:true,accessory:'lanyard'},
  {id:2,name:'BODYBUILDER',role:'Science Teacher',superName:sahil.title,superKey:'sahil',superDuration:sahil.end,bannerDuration:sahil.transform,portrait:'./assets/3d/portraits/sahil.webp',skin:'#9a684e',hair:'#17191a',shirt:'#e9e8e2',pants:'#3e4e3a',build:1.24,hairStyle:'short',beard:true,sleeveless:true},
  {id:4,name:'BAPUU FAN',role:'SST Teacher',superName:bapu.title,superKey:'bapu',superDuration:bapu.end,bannerDuration:bapu.banner,portrait:'./assets/3d/portraits/sanjay-biswas.webp',skin:'#a56f50',hair:'#272320',shirt:'#f1eee8',pants:'#253143',build:1.02,hairStyle:'short',moustache:true,glasses:true},
  {id:11,name:'DIRECTOR BABU',role:'Director',superName:campus.title,bannerTitle:campus.title,superKey:'campus',superDuration:campus.end,bannerDuration:campus.barrier,portrait:'./assets/3d/portraits/geet-avinash.webp',skin:'#986c51',hair:'#211d1b',shirt:'#c5d3da',pants:'#252b34',build:1.13,hairStyle:'short',beard:true,glasses:true,coat:true},
  {id:14,name:'Dahi chura king',role:'Sanskrit Teacher',superName:'GUD METEOR',superKey:'gud-meteor',superDuration:signature.duration,portrait:'./assets/3d/portraits/skt.webp',skin:'#a27359',hair:'#28211e',shirt:'#71899a',pants:'#303745',build:.98,hairStyle:'short',moustache:true,accessory:'lanyard'},
  {id:21,name:'BHUBHU',role:'Robotics',superName:jhatka.title,superKey:'jhatka',superDuration:jhatka.end,bannerDuration:jhatka.snare,portrait:'./assets/3d/portraits/bihu.webp',skin:'#a7775c',hair:'#151719',shirt:'#344c65',pants:'#202832',build:.97,hairStyle:'short',accessory:'lanyard'}
];

// Rigbake exports have individual limb lengths. Load the matching baked
// library for each. Chandra's fallback uses the generic rig.
const rigLibraries={2:'sahil',4:'sanjay',11:'geet',14:'skt',21:'bihu'};
const characterModelUrls = {
  1: './assets/3d/characters/01-chandra-mohan.glb',
  2: './assets/3d/characters/02-sahil-rigged.glb',
  4: './assets/3d/characters/04-sanjay-biswas-rigged.glb',
  11: './assets/3d/characters/11-geet-avinash-rigged.glb',
  14: './assets/3d/characters/14-skt-rigged.glb',
  21: './assets/3d/characters/21-bihu-rigged.glb'
};
roster.forEach(profile => { profile.modelUrl = characterModelUrls[profile.id] || null; });

const stages = [
  {id:'playground',name:'PLAYGROUND',subtitle:'SCOTTISH PUBLIC SCHOOL',detail:'Open-air school court',thumb:'stage-thumb--playground'}
];
const difficulties = {
  easy:  {opener:.40, think:.35, attackChance:.68, blockChance:.40, comboChance:.56, counterChance:.48},
  normal:{opener:.23, think:.20, attackChance:.88, blockChance:.64, comboChance:.83, counterChance:.67},
  hard:  {opener:.10, think:.11, attackChance:1,   blockChance:.84, comboChance:1}
};

const $ = (id) => document.getElementById(id);
const el = {
  backdrop:$('arena-backdrop'), canvas:$('game-canvas'), start:$('start-screen'), select:$('select-screen'), hud:$('fight-hud'),
  playerGrid:$('player-grid'), cpuGrid:$('cpu-grid'), playerPreview:$('player-preview'), cpuPreview:$('cpu-preview'),
  fightButton:$('fight-button'), touch:$('touch-controls'), banner:$('combat-banner'), toast:$('toast'),
  pause:$('pause-overlay'), result:$('result-overlay'), help:$('help-overlay'), notice:$('satire-notice'), rotate:$('rotate-phone'),
  friendButton:$('friend-button'), onlineLobby:$('online-lobby'), createRoomButton:$('create-room-button'),
  createRoomView:$('create-room-view'), roomCodeView:$('room-code-view'), onlineSelectView:$('online-select-view'), roomCode:$('room-code'),
  copyCodeButton:$('copy-code-button'), shareWhatsappButton:$('share-whatsapp-button'), waitingText:$('waiting-text'), roomInput:$('room-input'),
  joinNowButton:$('join-now-button'), connectionStatus:$('connection-status'), readyStatus:$('ready-status'), readyButton:$('ready-button'),
  backLobbyButton:$('back-lobby-button'), settings:$('settings-dialog'), settingsButton:$('settings-button'),
  pauseSettings:$('pause-settings'), settingsClose:$('settings-close'), fullscreenButton:$('fullscreen-button')
};

let selectedPlayer = roster[0];
let selectedCpu = roster[1];
let selectedStage = stages[0];
let difficultyKey = 'easy';
let gameState = 'start';
let paused = false;
let roundPlayer = 0, roundCpu = 0, roundNumber = 1;
const verdictTime=1.55;
let playerFighter = null, cpuFighter = null;
let keys = new Set();
// Physical keys/buttons held right now, even while control is locked. They
// are merged into `keys` once gameplay input opens, so holding a direction
// through the round intro moves as soon as the FIGHT cue ends.
const heldKeys = new Set();
const movementKeys = new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift']);
// Android app virtual joystick state. Inactive in the desktop/browser build.
const joystick={pointerId:null,x:0,y:0,cx:0,cy:0,radius:0};
let lastTime = 0, gameTime = 0, roundTimer = 0, matchOver = false;
let matchStarting = false;
// Both peers simulate damage locally. Reject clients with older guard rules.
const duelVersion=4;
let room=null;
const round=new Round(playAnnouncement);
const callFiles=Object.fromEntries(['round-1','round-2','final-round','fight','ghee-khatam']
  .map(name=>[name,'./assets/audio/announcer/'+name+'.mp3'+combatRevision]));
const activeCalls=new Set();
let announcer=null;
let toastTimer = null, roundTransitionTimer = null;
let roundTransitionPending = false;
let audioCtx = null;
let soundEnabled=true;
const effects = [];
let activeSuperSequence = null;
let bapuFigure = null;
let jhatkaKit = null;
let campusKit = null;
let kesariAudio=null;
let meteorAudio=null;
let sahilKit=null;
const multiHitSupers={bapu,jhatka,campus,sahil};

// Three.js scene: perspective 2.5D camera with a deep, fully modelled school playground.
let renderer;
try {
  renderer = new THREE.WebGLRenderer({canvas:el.canvas,alpha:false,antialias:quality!=='saver',powerPreference:'high-performance'});
} catch (webglErr) {
  console.error('Scottish Showdown: WebGL renderer could not be created', webglErr);
  document.body.innerHTML = '<main style="min-height:100vh;display:grid;place-items:center;background:#07101b;color:#f5f7fb;font:16px system-ui;padding:24px;text-align:center"><section><h1>Scottish Showdown could not start</h1><p>Your browser could not create the 3D renderer (WebGL). Please try a modern browser with hardware acceleration enabled.</p></section></main>';
  throw webglErr;
}
const gl=renderer.getContext();
const rendererInfo=gl.getExtension('WEBGL_debug_renderer_info');
const softwareGraphics=rendererInfo && /SwiftShader|llvmpipe|software/i.test(gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL));
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function displayScale(){
  const q=QUALITY_PRESETS[quality];
  if(softwareGraphics)return Math.min(1,560/window.innerWidth)*q.renderScale;
  // Cap only the 3D buffer on phones. The HUD and text stay at native resolution.
  const cap=mobileGraphics?Math.min(q.dprCap,Math.sqrt(960000/(innerWidth*innerHeight))):q.dprCap;
  return Math.min(window.devicePixelRatio||1,cap)*q.renderScale;
}
renderer.setPixelRatio(displayScale());
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const shadowsAllowed=QUALITY_PRESETS[quality].shadows&&!softwareGraphics;
renderer.shadowMap.enabled = shadowsAllowed;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Phone clients reuse the court's static shadows and the fighters' animated
// ground shadows. Desktop also renders moving shadows on alternate frames.
renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
function createSkyTexture(){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  const sky=c.createLinearGradient(0,0,0,512);
  sky.addColorStop(0,'#1d5478');sky.addColorStop(.38,'#4f8fa8');
  sky.addColorStop(.64,'#a9c9c2');sky.addColorStop(.82,'#f2d4a2');sky.addColorStop(1,'#e6c08d');
  c.fillStyle=sky;c.fillRect(0,0,1024,512);
  // Warm late-afternoon sun glow low on the right side of the sky.
  const sun=c.createRadialGradient(720,150,8,720,150,230);
  sun.addColorStop(0,'rgba(255,247,214,.98)');sun.addColorStop(.12,'rgba(255,232,170,.85)');
  sun.addColorStop(.38,'rgba(255,203,120,.35)');sun.addColorStop(1,'rgba(255,190,100,0)');
  c.fillStyle=sun;c.fillRect(0,0,1024,512);
  // Soft cloud puffs keep the background from reading as a flat colour.
  const clouds=[[250,122,1],[455,96,.85],[610,158,1.12],[850,112,.9],[140,198,.8],[720,214,1.02]];
  for(const [cx,cy,s] of clouds){
    for(const [dx,dy,r,a] of [[-58,6,34,.13],[-24,-8,44,.16],[18,-2,50,.15],[56,8,36,.12],[0,12,38,.10]]){
      const px=cx+dx*s,py=cy+dy*s,pr=r*s;
      const g=c.createRadialGradient(px,py,1,px,py,pr);
      g.addColorStop(0,`rgba(255,250,240,${a})`);g.addColorStop(.55,`rgba(255,246,232,${a*.55})`);g.addColorStop(1,'rgba(255,246,232,0)');
      c.fillStyle=g;c.beginPath();c.arc(px,py,pr,0,Math.PI*2);c.fill();
    }
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;tex.needsUpdate=true;
  return tex;
}
scene.background = createSkyTexture();
scene.fog = new THREE.Fog(0xffce9e, 9, 33);
const camera = new THREE.PerspectiveCamera(31.5, window.innerWidth/window.innerHeight, .1, 120);
// Pulling back on tall screens should keep the fight lane in the foreground.
function updateCameraFog(){
  const offset=Math.max(0,camera.position.z-12.5);
  scene.fog.near=9+offset;
  scene.fog.far=33+offset;
}
camera.position.set(0,2.98,14.9);
camera.lookAt(0,1.3,-.75);
scene.add(new THREE.HemisphereLight(0xfff7e9,0xb4c5df,1.25));
const keyLight = new THREE.DirectionalLight(0xffe2be,2.45);
keyLight.position.set(-8,14,8);
keyLight.castShadow=shadowsAllowed;
keyLight.shadow.mapSize.setScalar(QUALITY_PRESETS[quality].shadowSize);
keyLight.shadow.camera.left=-13;keyLight.shadow.camera.right=13;
keyLight.shadow.camera.top=12;keyLight.shadow.camera.bottom=-9;
keyLight.shadow.camera.near=.5;keyLight.shadow.camera.far=38;
keyLight.shadow.bias=-.00018;keyLight.shadow.normalBias=.025;
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0xffdda4,2.35);fillLight.position.set(8,6,-5);scene.add(fillLight);
const rimLight = new THREE.PointLight(0xffbf7a,.7,28);rimLight.position.set(0,5.5,-4);scene.add(rimLight);
fillLight.visible=rimLight.visible=QUALITY_PRESETS[quality].lights;
// Cinematic post-processing: subtle bloom on emissive lights plus a clean final pass.
// Created only when the optional modules loaded; otherwise the base renderer is used.
let composer = null;
if (!softwareGraphics && EffectComposer && RenderPass && UnrealBloomPass && OutputPass) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.17, 0.36, 0.9);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  composer.setSize(window.innerWidth, window.innerHeight);
}

const stageGroup = new THREE.Group();
scene.add(stageGroup);
const stageMaterialCache = new Map();
const stageBoxGeometry = new THREE.BoxGeometry(1,1,1);
const stageSphereGeometry = new THREE.SphereGeometry(1,16,12);
const stageDummy = new THREE.Object3D();
function stageMaterial(color,roughness=.82,metalness=.02,transparent=false,opacity=1){
  const key=[color,roughness,metalness,transparent,opacity].join(':');
  if(!stageMaterialCache.has(key))stageMaterialCache.set(key,new THREE.MeshStandardMaterial({color,roughness,metalness,transparent,opacity}));
  return stageMaterialCache.get(key);
}
// The court and the breakable school must stay in separate batches. Within
// each section, solid boxes with identical lighting share one draw call.
const stageBoxes=new Map();
function stageBox(parent,w,h,d,color,x,y,z,opts={}){
  const mat=stageMaterial(0xffffff,opts.roughness??.82,opts.metalness??.02);
  const cast=opts.castShadow!==false;
  const key=mat.id+':'+cast;
  if(!stageBoxes.has(key))stageBoxes.set(key,{parent,mat,cast,items:[]});
  stageBoxes.get(key).items.push({w,h,d,color,x,y,z});
}
function flushStageBoxes(){
  const tint=new THREE.Color();
  for(const {parent,mat,cast,items} of stageBoxes.values()){
    const mesh=new THREE.InstancedMesh(stageBoxGeometry,mat,items.length);
    items.forEach(({w,h,d,color,x,y,z},i)=>{
      stageDummy.matrix.makeScale(w,h,d).setPosition(x,y,z);
      mesh.setMatrixAt(i,stageDummy.matrix);
      mesh.setColorAt(i,tint.setHex(color));
    });
    mesh.castShadow=cast;
    mesh.receiveShadow=true;
    parent.add(mesh);
  }
  stageBoxes.clear();
}
function stageSphere(parent,r,color,x,y,z,sx=1,sy=1,sz=1){
  const m=new THREE.Mesh(stageSphereGeometry,stageMaterial(color,.9));m.position.set(x,y,z);m.scale.set(r*sx,r*sy,r*sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
const stageCylinderGeometryCache=new Map();
function stageCylinder(parent,rTop,rBottom,h,color,x,y,z,segments=14){
  const key=[rTop,rBottom,h,segments].join(':');
  if(!stageCylinderGeometryCache.has(key))stageCylinderGeometryCache.set(key,new THREE.CylinderGeometry(rTop,rBottom,h,segments));
  const m=new THREE.Mesh(stageCylinderGeometryCache.get(key),stageMaterial(color,.76,.08));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function stageInstancedBoxes(parent,color,items,opts={}){
  if(!items.length)return null;
  const mesh=new THREE.InstancedMesh(stageBoxGeometry,stageMaterial(color,opts.roughness??.8,opts.metalness??.04),items.length);
  items.forEach((v,i)=>{stageDummy.position.set(v[0],v[1],v[2]);stageDummy.rotation.set(v[6]||0,v[7]||0,v[8]||0);stageDummy.scale.set(v[3],v[4],v[5]);stageDummy.updateMatrix();mesh.setMatrixAt(i,stageDummy.matrix)});
  mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function stageInstancedSpheres(parent,items){
  if(!items.length)return null;
  const mesh=new THREE.InstancedMesh(stageSphereGeometry,stageMaterial(0xffffff,.88,.02),items.length);
  items.forEach((v,i)=>{
    stageDummy.position.set(v[0],v[1],v[2]);stageDummy.rotation.set(0,0,0);stageDummy.scale.set(v[3],v[4],v[5]);stageDummy.updateMatrix();
    mesh.setMatrixAt(i,stageDummy.matrix);mesh.setColorAt(i,new THREE.Color(v[6]));
  });
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function stageLabel(text,x,y,z,width=3.6,color='#f4d59b',height=.46){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=180;const c=canvas.getContext('2d');
  c.clearRect(0,0,1024,180);c.textAlign='center';c.textBaseline='middle';c.font='700 80px Arial';c.fillStyle=color;c.shadowColor='#17232c';c.shadowBlur=8;c.fillText(text,512,90,975);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));mesh.position.set(x,y,z);stageGroup.add(mesh);return mesh;
}
function addWindow(x,y,z,w=1.12,h=.92,frameInstances=[]){
  stageBox(stageGroup,w+.16,h+.16,.12,0x675b4c,x,y,z+.025);
  stageBox(stageGroup,w,h,.035,0x6d9fb1,x,y,z+.105,{roughness:.28,metalness:.08});
  const t=.055,front=z+.15;
  frameInstances.push([x,y+h/2+t/2,front,w+.17,t,.08],[x,y-h/2-t/2,front,w+.17,t,.08],
    [x-w/2-t/2,y,front,t,h,t*.9],[x+w/2+t/2,y,front,t,h,t*.9],
    [x,y,front,t*.72,h,.075],[x,y,front+.006,w,.025,.075]);
}
const treeFoliage=[];
function addTree(x,z,scale=1){
  stageCylinder(stageGroup,.15*scale,.22*scale,1.65*scale,0x76553c,x,.82*scale,z,12);
  treeFoliage.push(
    [x-.12*scale,1.62*scale,z+.18*scale,.713*scale,.527*scale,.589*scale,0x2e7048],
    [x,1.86*scale,z,.819*scale,.858*scale,.741*scale,0x3d8254],
    [x-.34*scale,2.15*scale,z+.10*scale,.52*scale,.546*scale,.494*scale,0x52955f],
    [x+.38*scale,2.14*scale,z-.13*scale,.5*scale,.525*scale,.475*scale,0x33774c],
    [x+.02*scale,2.5*scale,z-.02*scale,.4104*scale,.342*scale,.38*scale,0x74aa70],
    [x+.26*scale,2.4*scale,z+.14*scale,.28*scale,.238*scale,.28*scale,0x8fbd7c]
  );
}
function addBasketballHoop(x,z){
  stageCylinder(stageGroup,.09,.13,3.0,0x4e5b60,x,1.48,z,14);
  stageBox(stageGroup,1.02,.70,.12,0xe7e8df,x,2.63,z-.08);
  stageBox(stageGroup,.77,.49,.04,0x8db6c6,x,2.63,z+.0,{roughness:.38});
  stageBox(stageGroup,.055,.49,.05,0xdfe8e8,x,2.63,z+.04);
  stageBox(stageGroup,.77,.055,.05,0xdfe8e8,x,2.63,z+.04);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.31,.028,8,28),stageMaterial(0xd86a43,.42,.28));
  rim.rotation.x=Math.PI/2;rim.position.set(x,2.29,z+.34);rim.castShadow=true;stageGroup.add(rim);
  stageCylinder(stageGroup,.018,.018,.34,0xdfe5df,x,2.12,z+.34,8);
}
function addBench(x,z){
  stageBox(stageGroup,1.75,.12,.48,0x805b3f,x,.52,z);
  stageBox(stageGroup,1.75,.10,.10,0x986f4a,x,.78,z-.17);
  stageInstancedBoxes(stageGroup,0x505c62,[[-.68,.25,z-.15,.09,.5,.09],[.68,.25,z-.15,.09,.5,.09],[-.68,.25,z+.15,.09,.5,.09],[.68,.25,z+.15,.09,.5,.09]].map(v=>[v[0]+x,v[1],v[2],v[3],v[4],v[5]]));
}
function addCourtEmblem(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const c=canvas.getContext('2d');
  c.clearRect(0,0,512,512);c.translate(256,256);
  c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='rgba(255,241,214,.90)';
  c.font='900 168px Arial';c.fillText('SS',0,-28);
  c.font='900 24px Arial';c.fillText('SCOTTISH SHOWDOWN',0,92);
  c.fillStyle='rgba(255,200,92,.92)';
  for(const x of [-155,155]){c.beginPath();c.arc(x,-28,9,0,Math.PI*2);c.fill();}
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.56,1.56),new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:.72,depthWrite:false}));
  mesh.rotation.x=-Math.PI/2;mesh.position.set(0,.112,.20);stageGroup.add(mesh);
}
function addBunting(){
  const triGeo=new THREE.BufferGeometry();
  triGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.155,0,0,.155,0,0,0,-.36,0],3));
  triGeo.computeVertexNormals();
  const colors=[0xe2544c,0xf4c15a,0x3f9e8f,0xf2e6cf,0xe98d4a];
  const rows=[[-8.4,-2.95,3.98],[2.95,8.4,3.98]];
  const flags=[];
  rows.forEach(([x0,x1,baseY],rowIndex)=>{
    const count=13;const points=[];
    for(let i=0;i<=count;i++){
      const t=i/count;const x=x0+(x1-x0)*t;
      const y=baseY-.02-.24*4*t*(1-t);
      points.push(new THREE.Vector3(x,y,-9.29));
      if(i<count){
        const tx=(i+.5)/count;const fx=x0+(x1-x0)*tx;
        const fy=baseY-.02-.24*4*tx*(1-tx);
        flags.push({x:fx,y:fy-.015,z:-9.28,color:colors[(i+rowIndex)%colors.length]});
      }
    }
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x46382b,transparent:true,opacity:.7}));
    stageGroup.add(line);
  });
  const inst=new THREE.InstancedMesh(triGeo,new THREE.MeshStandardMaterial({roughness:.82,metalness:.02,side:THREE.DoubleSide}),flags.length);
  flags.forEach((f,i)=>{
    stageDummy.position.set(f.x,f.y,f.z);stageDummy.rotation.set(0,0,0);stageDummy.scale.set(1,1,1);stageDummy.updateMatrix();
    inst.setMatrixAt(i,stageDummy.matrix);inst.setColorAt(i,new THREE.Color(f.color));
  });
  inst.instanceMatrix.needsUpdate=true;if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
  stageGroup.add(inst);
}
let stageAmbient=null, audience=null;
function addAmbientMotes(){
  const count=70;const positions=new Float32Array(count*3);
  let seed=1337;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<count;i++){
    positions[i*3]=(rand()-.5)*19;
    positions[i*3+1]=.5+rand()*5.2;
    positions[i*3+2]=-8+rand()*12;
  }
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.BufferAttribute(positions,3));
  stageAmbient=new THREE.Points(geom,new THREE.PointsMaterial({color:0xffe7b3,size:.085,transparent:true,opacity:.62,depthWrite:false}));
  stageGroup.add(stageAmbient);
}
function updateStageAmbient(time){
  if(!stageAmbient)return;
  stageAmbient.position.y=Math.sin(time*.42)*.16;
  stageAmbient.rotation.y=Math.sin(time*.12)*.035;
}
function addSchoolCourt(){
  treeFoliage.length=0;
  // Full site slab and open concrete apron create a real foreground and depth plane.
  stageBox(stageGroup,26,.34,30,0x87958d,0,-.17,-3.25);
  stageBox(stageGroup,25.2,.035,29.2,0xa9b2a8,0,.012,-3.25,{roughness:.96});
  // Main school sports court, inset into the wider playground.
  stageBox(stageGroup,14.6,.055,9.65,0x2c625d,0,.045,.20,{roughness:.88});
  stageBox(stageGroup,14.25,.012,9.30,0x336662,0,.078,.20,{roughness:.88});
  stageBox(stageGroup,6.98,.013,9.26,0x276560,-3.57,.086,.20);
  stageBox(stageGroup,6.98,.013,9.26,0x30716d,3.57,.086,.20);
  const line=(w,d,x,z,color=0xfff1d8)=>stageBox(stageGroup,w,.016,d,color,x,.099,z,{roughness:.7,castShadow:false});
  line(13.92,.045,0,-4.36);line(13.92,.045,0,4.76);line(.045,9.1,-6.96,.20);line(.045,9.1,6.96,.20);line(.035,9.1,0,.20);
  const markingMat=stageMaterial(0xf0e8d7,.72);
  const centre=new THREE.Mesh(new THREE.TorusGeometry(.88,.018,8,56),markingMat);centre.rotation.x=Math.PI/2;centre.position.set(0,.108,.20);stageGroup.add(centre);
  for(const x of [-5.2,5.2]){const arc=new THREE.Mesh(new THREE.TorusGeometry(1.55,.017,8,48,Math.PI),markingMat);arc.rotation.x=Math.PI/2;arc.position.set(x,.108,.20);stageGroup.add(arc)}
  // Foreground walkway tiles and drains provide scale around the playing surface.
  const tileRows=[];
  for(let r=0;r<3;r++)for(let c=-7;c<=7;c++)tileRows.push([c*1.55,-.004,5.55+r*.70,1.48,.018,.62]);
  stageInstancedBoxes(stageGroup,0x9ca99e,tileRows,{roughness:.96});
  stageBox(stageGroup,13.9,.055,.18,0x596b68,0,-.01,5.05);
  flushStageBoxes();
  const facadeStart=stageGroup.children.length;
  // School building: separate wings, central entrance block, roof fascia and recessed veranda.
  stageBox(stageGroup,17.3,4.05,.92,0xe2d3b8,0,2.08,-10.05);
  stageBox(stageGroup,5.7,4.85,1.05,0xf0e3cc,0,2.44,-9.72);
  stageBox(stageGroup,17.65,.24,1.12,0xa84f42,0,4.24,-9.98);
  stageBox(stageGroup,6.05,.18,1.2,0x7d4a3f,0,4.92,-9.66);
  stageBox(stageGroup,17.15,.18,1.1,0xf4e8d4,0,.30,-9.95);
  // Wing windows: glass, recess, masonry frames and mullions are separate 3D geometry.
  const frames=[],flowerBoxes=[],flowerFoliage=[];
  for(const side of [-1,1])for(const xAbs of [3.85,6.55]){
    const x=side*xAbs;
    addWindow(x,2.78,-9.54,1.24,1.0,frames);
    addWindow(x,1.18,-9.54,1.24,.78,frames);
    // Flower boxes under the lower windows add colour and life to the facade.
    flowerBoxes.push([x,.74,-9.37,1.04,.16,.26]);
    flowerFoliage.push([x,.84,-9.33,.44,.11,.14,0x4d8a58]);
    for(const [dx,color] of [[-.34,0xe2544c],[-.12,0xf2c14e],[.10,0xe98d9a],[.32,0xf4e6c8]]){
      flowerFoliage.push([x+dx,.90,-9.30,.095,.085,.095,color]);
    }
  }
  stageInstancedBoxes(stageGroup,0xf0e5d2,frames,{roughness:.72});
  stageInstancedBoxes(stageGroup,0x84573a,flowerBoxes,{roughness:.86});
  stageInstancedSpheres(stageGroup,flowerFoliage);
  // Central entry portal, double doors, glazing and porch canopy.
  stageBox(stageGroup,2.35,2.55,.12,0x665346,0,1.62,-9.08);
  stageBox(stageGroup,1.02,2.22,.075,0x4a5a58,-.54,1.50,-8.99);
  stageBox(stageGroup,1.02,2.22,.075,0x3e504f,.54,1.50,-8.99);
  stageBox(stageGroup,.055,2.18,.09,0xc3aa83,0,1.50,-8.92);
  stageBox(stageGroup,.06,.06,.12,0xe6c57e,-.82,1.48,-8.90);
  stageBox(stageGroup,.06,.06,.12,0xe6c57e,.82,1.48,-8.90);
  stageBox(stageGroup,3.55,.18,1.55,0xb65f4c,0,3.14,-8.40);
  stageBox(stageGroup,3.28,.10,1.35,0xf0dfc5,0,3.27,-8.40);
  for(const x of [-1.48,1.48]){
    stageCylinder(stageGroup,.13,.17,2.85,0xeadbc2,x,1.68,-8.08,16);
    stageCylinder(stageGroup,.22,.22,.14,0x9c8570,x,.29,-8.08,16);
    stageCylinder(stageGroup,.20,.20,.14,0x9c8570,x,3.12,-8.08,16);
  }
  // Entry steps and ramp sit behind the fighting plane, not in the combat lane.
  stageBox(stageGroup,4.1,.18,1.0,0xb7a68d,0,.10,-7.68);
  stageBox(stageGroup,3.5,.16,.68,0xc8b79e,0,.26,-7.30);
  stageBox(stageGroup,2.9,.13,.40,0xd7c7ad,0,.405,-7.05);
  stageBox(stageGroup,5.85,.52,.14,0x9b5145,0,3.72,-8.96);
  stageLabel('SCOTTISH PUBLIC SCHOOL',0,3.73,-8.865,4.55,'#fff2d8',.62);
  // Warm porch sconces frame the entrance.
  for(const x of [-1.25,1.25]){
    stageBox(stageGroup,.12,.22,.10,0x3a2a22,x,1.98,-8.88);
    const lamp=new THREE.Mesh(stageSphereGeometry,new THREE.MeshStandardMaterial({color:0xffe6b0,emissive:0xffb347,emissiveIntensity:1.4,roughness:.4}));
    lamp.position.set(x,2.0,-8.80);lamp.scale.set(.08,.12,.08);stageGroup.add(lamp);
  }
  // Wall pilasters and ventilator windows make the façade read as a school building.
  const pilasters=[];
  for(const x of [-8.1,-5.0,-2.65,2.65,5.0,8.1])pilasters.push([x,2.05,-9.47,.13,3.85,.18]);
  stageInstancedBoxes(stageGroup,0xf0e3cc,pilasters);
  flushStageBoxes();
  const facade=stageGroup.children.slice(facadeStart);
  // Perimeter wall and metal fencing, with a central gate opening aligned to the entrance.
  stageBox(stageGroup,7.65,.64,.24,0xbaa98f,-5.65,.34,-6.30);
  stageBox(stageGroup,7.65,.64,.24,0xbaa98f,5.65,.34,-6.30);
  const fencePosts=[],fenceRails=[];
  for(let x=-9.15;x<=9.151;x+=.52){if(Math.abs(x)<1.72)continue;fencePosts.push([x,.98,-6.28,.055,1.05,.055]);}
  fenceRails.push([-5.5,.70,-6.28,7.4,.07,.075],[5.5,.70,-6.28,7.4,.07,.075],[-5.5,1.39,-6.28,7.4,.07,.075],[5.5,1.39,-6.28,7.4,.07,.075]);
  stageInstancedBoxes(stageGroup,0x5c6b70,fencePosts,{metalness:.24});
  stageInstancedBoxes(stageGroup,0x75858a,fenceRails,{metalness:.2});
  for(const x of [-1.72,1.72]){
    stageBox(stageGroup,.17,1.52,.24,0x8f6551,x,.83,-6.28);
    stageBox(stageGroup,.30,.14,.34,0xc7ac86,x,1.64,-6.28);
  }
  // Side gate piers and subtle school colour bands.
  for(const x of [-9.5,9.5]){
    stageBox(stageGroup,.42,1.55,.42,0xdacbb1,x,.78,-6.25);
    stageBox(stageGroup,.52,.16,.52,0x9b5145,x,1.62,-6.25);
  }
  // Basketball hoops at the court ends, beyond the clear fighter lane.
  addBasketballHoop(-6.35,-3.55);addBasketballHoop(6.35,-3.55);
  // Trees, planters and low landscaping frame the school without obscuring fighters.
  for(const [x,z,scale] of [[-9.5,-7.4,1.12],[9.5,-7.6,1.10],[-9.8,-1.2,.95],[9.8,-1.0,.98],[-8.6,4.2,.82],[8.6,4.0,.84]])addTree(x,z,scale);
  for(const x of [-5.95,5.95])addTree(x,-7.24,1.09);
  stageInstancedSpheres(stageGroup,treeFoliage);
  for(const x of [-8.1,-6.9,6.9,8.1]){
    stageBox(stageGroup,1.15,.32,.72,0x9b8d77,x,.16,-4.55);
    stageSphere(stageGroup,.38,0x4d8258,x,.48,-4.55,1.45,.72,1.0);
    stageSphere(stageGroup,.27,0x67936a,x-.23,.55,-4.45,1.0,.9,1.0);
  }
  addBench(-7.55,-3.45);addBench(7.55,-3.45);
  // A small notice board and water station add familiar school-ground details.
  stageBox(stageGroup,1.32,1.10,.12,0x79583d,-8.25,1.55,-5.35);
  stageBox(stageGroup,1.16,.78,.035,0x315345,-8.25,1.55,-5.27);
  stageLabel('SPORTS',-8.25,1.56,-5.235,.82,'#f1e5ca',.20);
  stageBox(stageGroup,.52,.82,.48,0x81969a,8.22,.41,-5.15);
  stageBox(stageGroup,.58,.10,.53,0x566e75,8.22,.86,-5.15);
  // Distant treeline breaks the horizon and reinforces environmental depth.
  const distant=[];
  for(let x=-12;x<=12;x+=1.6)distant.push([x,2.9,-13.1,1.1,2.6,1.0]);
  stageInstancedBoxes(stageGroup,0x4f775c,distant,{roughness:1});
  flushStageBoxes();
  addCourtEmblem();
  const flagsStart=stageGroup.children.length;
  addBunting();
  stageGroup.userData.facade=facade.concat(stageGroup.children.slice(flagsStart));
  addAmbientMotes();
  audience=buildAudience(THREE,stageGroup);
  renderer.shadowMap.needsUpdate=true;
}
// Fighter-model helpers (procedural 3D character parts; no image textures).
function material(color, roughness = .8, metalness = .05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}
function ball(parent, radius, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function box(parent, w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cylinder(parent, rTop, rBottom, h, mat, x, y, z, segments = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function limb(parent,mat,kind,skinColor='#b98261'){
  const pivot=new THREE.Group();parent.add(pivot);
  const isArm=kind==='arm';
  const length=isArm?.62:.72;
  const rad=isArm?.112:.145;
  const part=new THREE.Mesh(new THREE.CapsuleGeometry(rad,length*.68,6,12),mat);
  part.position.y=-length*.36;part.castShadow=true;part.receiveShadow=true;pivot.add(part);
  if(isArm){
    const cuff=new THREE.Mesh(new THREE.CylinderGeometry(rad*.94,rad*1.02,.085,14),mat);
    cuff.position.y=-length*.60;pivot.add(cuff);
    const hand=ball(pivot,.105,material(skinColor),0,-length*.76,.035,.88,.95,.9);
    pivot.userData.hand=hand;
  }
  return pivot;
}
function addHair(head,p){
  const hairMat=material(p.hair||'#272321',.94);
  if(p.hairStyle==='bald')return;
  // A solid 3D hair cap with a real silhouette; no part of the portrait is pasted onto it.
  const cap=new THREE.Mesh(new THREE.SphereGeometry(.285,28,18,0,Math.PI*2,0,Math.PI*.57),hairMat);
  cap.position.set(0,.105,-.012);cap.scale.set(1.02,.86,.96);cap.castShadow=true;head.add(cap);
  if(p.hairStyle==='long'){
    const back=ball(head,.245,hairMat,0,-.12,-.115,.96,1.38,.78);
    const left=ball(head,.105,hairMat,-.205,-.18,-.055,.88,1.65,.82);
    const right=ball(head,.105,hairMat,.205,-.18,-.055,.88,1.65,.82);
    back.castShadow=left.castShadow=right.castShadow=true;
  }else{
    // Small swept locks shape the front hairline and make the head read in profile.
    for(let i=-2;i<=2;i++){
      const lock=ball(head,.082,hairMat,i*.085,.205,.158,.78,.58,.72);
      lock.rotation.z=-i*.09;lock.castShadow=true;
    }
    if(p.hairStyle==='side'){
      const side=ball(head,.105,hairMat,.19,.12,.055,.72,.92,.88);side.rotation.z=-.35;
    }
  }
}
function addFaceCurve(parent,points,radius,mat){
  const curve=new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(v[0],v[1],v[2])));
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,20,radius,7,false),mat);
  mesh.castShadow=true;parent.add(mesh);return mesh;
}
function addFacialHair(head,p,hairMat){
  if(p.beard){
    const beardShape=new THREE.Shape();
    beardShape.moveTo(-.218,.025);beardShape.quadraticCurveTo(-.205,-.10,-.135,-.205);
    beardShape.quadraticCurveTo(0,-.295,.135,-.205);beardShape.quadraticCurveTo(.205,-.10,.218,.025);
    beardShape.quadraticCurveTo(.12,-.035,0,-.055);beardShape.quadraticCurveTo(-.12,-.035,-.218,.025);
    const beard=new THREE.Mesh(new THREE.ShapeGeometry(beardShape,24),hairMat);
    beard.position.set(0,-.035,.205);beard.castShadow=true;head.add(beard);
    for(const x of [-1,1])ball(head,.075,hairMat,x*.205,-.055,.085,.7,1.35,.7);
  }
  if(p.moustache){
    if(p.moustacheStyle==='thin'){
      addFaceCurve(head,[[-.112,-.104,.245],[-.064,-.119,.272],[0,-.112,.281],[.064,-.119,.272],[.112,-.104,.245]],.009,hairMat);
    }else{
      for(const sign of [-1,1]){
        const half=ball(head,.078,hairMat,sign*.062,-.112,.245,1.08,.43,.44);
        half.rotation.z=sign*.13;
      }
    }
  }
}
function addSculptedFace(head,p,skin,hairMat){
  const featureDark=material('#332724',.94),white=material('#f2e9dd',.48),iris=material(p.eyeColor||'#4b3428',.48),pupil=material('#171717',.35),lip=material('#7d4b43',.78);
  // Head is an actual ellipsoid mesh. Every feature is separate, volumetric geometry.
  const skull=new THREE.Mesh(new THREE.SphereGeometry(.285,40,32),skin);
  skull.scale.set(p.faceWidth||.88,p.faceHeight||1.08,p.faceDepth||.84);skull.castShadow=true;skull.receiveShadow=true;head.add(skull);
  // Cheeks, jaw and ears add a more human silhouette than a sphere with a flat image.
  for(const sign of [-1,1]){
    ball(head,.105,skin,sign*.158,-.065,.125,.85,.76,.62);
    ball(head,.072,skin,sign*.245,-.015,-.005,.72,1.15,.75);
  }
  // Eye sockets, sclera, irises and pupils are modelled as layered spheres.
  const spacing=p.eyeSpacing||.094;
  for(const sign of [-1,1]){
    ball(head,.055,white,sign*spacing,.035,.219,1.0,.67,.48);
    ball(head,.027,iris,sign*spacing,.032,.253,.92,.92,.55);
    ball(head,.013,pupil,sign*spacing,.031,.268,1,1,.55);
    addFaceCurve(head,[[sign*spacing-.058,.102,.226],[sign*spacing,.12,.238],[sign*spacing+.056,.105,.226]],.012,featureDark);
  }
  // Nose bridge, tip and nostrils project from the face in 3D.
  ball(head,.044,skin,0,-.015,.237,.82,1.6,1.0);
  ball(head,.055,skin,0,-.078,.267,1.0,.77,.92);
  for(const sign of [-1,1])ball(head,.012,featureDark,sign*.031,-.095,.297,.9,.65,.35);
  // A subtle mouth line and lower lip remain visible unless covered by a beard.
  addFaceCurve(head,[[-.067,-.158,.225],[-.033,-.166,.235],[0,-.169,.237],[.033,-.166,.235],[.067,-.158,.225]],.008,featureDark);
  addFaceCurve(head,[[-.045,-.185,.222],[0,-.19,.228],[.045,-.185,.222]],.009,lip);
  addFacialHair(head,p,hairMat);
}
function setupFighterMixer(body){
  const mixer=new THREE.AnimationMixer(body);
  const animations={};
  const clipNames=[
    'idleBreathing','idleCombat','walkForward','walkBackward','running',
    'jumpAnticipation','jumpRise','airborneMovement','landing','crouching',
    'blocking','punch','kick','grab','hitReaction','knockback',
    'airborneHit','knockdown','getUp','victory','defeat','superAttack','gudMeteor','churaToss','bihuCast','campusCast','sahilCast'
  ];
  const eulerTrack=(objectName,eulerAtTimes)=>{
    const times=[],values=[];
    for(const key of eulerAtTimes){
      times.push(key[0]);
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(key[1],key[2],key[3],'XYZ'));
      values.push(q.x,q.y,q.z,q.w);
    }
    return new THREE.QuaternionKeyframeTrack(`${objectName}.quaternion`,times,values);
  };
  const createClip=(name,duration,tracks)=>animations[name]=new THREE.AnimationClip(name,duration,tracks);

  createClip('idleBreathing',1.2,[eulerTrack('LeftShoulderArm',[[0,-.48,0,-.10],[.6,-.43,0,-.08],[1.2,-.48,0,-.10]]),eulerTrack('RightShoulderArm',[[0,-.40,0,.10],[.6,-.35,0,.08],[1.2,-.40,0,.10]])]);
  createClip('idleCombat',1.2,[eulerTrack('LeftShoulderArm',[[0,-.48,0,-.10],[.6,-.52,0,-.12],[1.2,-.48,0,-.10]]),eulerTrack('RightShoulderArm',[[0,-.40,0,.10],[.6,-.44,0,.12],[1.2,-.40,0,.10]])]);
  createClip('walkForward',.76,[eulerTrack('LeftUpperLeg',[[0,.48,0,0],[.38,-.52,0,0],[.76,.48,0,0]]),eulerTrack('RightUpperLeg',[[0,-.52,0,0],[.38,.48,0,0],[.76,-.52,0,0]]),eulerTrack('LeftShoulderArm',[[0,.32,0,-.10],[.38,-.30,0,-.10],[.76,.32,0,-.10]]),eulerTrack('RightShoulderArm',[[0,-.30,0,.10],[.38,.32,0,.10],[.76,-.30,0,.10]])]);
  createClip('walkBackward',.76,[eulerTrack('LeftUpperLeg',[[0,-.48,0,0],[.38,.52,0,0],[.76,-.48,0,0]]),eulerTrack('RightUpperLeg',[[0,.52,0,0],[.38,-.48,0,0],[.76,.52,0,0]])]);
  createClip('running',.48,[eulerTrack('LeftUpperLeg',[[0,.78,0,0],[.24,-.82,0,0],[.48,.78,0,0]]),eulerTrack('RightUpperLeg',[[0,-.82,0,0],[.24,.78,0,0],[.48,-.82,0,0]]),eulerTrack('HipsAndTorso',[[0,.05,0,0],[.24,.02,0,0],[.48,.05,0,0]])]);
  createClip('jumpAnticipation',.18,[eulerTrack('HipsAndTorso',[[0,0,0,0],[.18,.18,0,0]]),eulerTrack('LeftUpperLeg',[[0,0,0,0],[.18,-.25,0,0]]),eulerTrack('RightUpperLeg',[[0,0,0,0],[.18,-.25,0,0]])]);
  createClip('jumpRise',.5,[eulerTrack('LeftUpperLeg',[[0,-.25,0,0],[.5,.48,0,0]]),eulerTrack('RightUpperLeg',[[0,-.25,0,0],[.5,.48,0,0]])]);
  createClip('airborneMovement',.8,[eulerTrack('LeftUpperLeg',[[0,.48,0,0],[.4,-.25,0,0],[.8,.48,0,0]]),eulerTrack('RightUpperLeg',[[0,-.25,0,0],[.4,.48,0,0],[.8,-.25,0,0]])]);
  createClip('landing',.32,[eulerTrack('HipsAndTorso',[[0,.22,0,0],[.32,0,0,0]]),eulerTrack('LeftUpperLeg',[[0,.35,0,0],[.32,0,0,0]]),eulerTrack('RightUpperLeg',[[0,.35,0,0],[.32,0,0,0]])]);
  createClip('crouching',.35,[eulerTrack('HipsAndTorso',[[0,0,0,0],[.35,.18,0,0]]),eulerTrack('LeftUpperLeg',[[0,0,0,0],[.35,.58,0,0]]),eulerTrack('RightUpperLeg',[[0,0,0,0],[.35,.58,0,0]])]);
  createClip('blocking',.5,[eulerTrack('LeftShoulderArm',[[0,-.48,0,-.10],[.12,-.25,0,-.90],[.5,-.25,0,-.90]]),eulerTrack('RightShoulderArm',[[0,-.40,0,.10],[.12,-.25,0,.90],[.5,-.25,0,.90]])]);
  createClip('punch',.24,[eulerTrack('RightShoulderArm',[[0,-.40,0,.10],[.10,-1.55,.15,.05],[.24,-.40,0,.10]]),eulerTrack('HipsAndTorso',[[0,0,0,0],[.10,0,.10,.10],[.24,0,0,0]])]);
  createClip('kick',.32,[eulerTrack('RightUpperLeg',[[0,-.52,0,0],[.17,-1.65,.12,0],[.32,-.52,0,0]]),eulerTrack('HipsAndTorso',[[0,0,0,0],[.17,0,-.12,-.08],[.32,0,0,0]])]);
  createClip('grab',.38,[eulerTrack('LeftShoulderArm',[[0,-.48,0,-.10],[.18,-1.12,0,-.55],[.38,-.48,0,-.10]]),eulerTrack('RightShoulderArm',[[0,-.40,0,.10],[.18,-1.12,0,.55],[.38,-.40,0,.10]])]);
  createClip('hitReaction',.24,[eulerTrack('HipsAndTorso',[[0,0,0,0],[.12,0,.05,.18],[.24,0,0,0]]),eulerTrack('LeftShoulderArm',[[0,-.48,0,-.10],[.12,.8,0,-.10],[.24,-.48,0,-.10]]),eulerTrack('RightShoulderArm',[[0,-.40,0,.10],[.12,.8,0,.10],[.24,-.40,0,.10]])]);
  createClip('knockback',.5,[eulerTrack('HipsAndTorso',[[0,0,0,0],[.25,.25,0,-.35],[.5,.15,0,-.55]])]);
  createClip('airborneHit',.44,[eulerTrack('HipsAndTorso',[[0,0,0,0],[.22,.55,0,-.28],[.44,.72,0,-.48]]),eulerTrack('NeckAndHead',[[0,0,0,0],[.44,0,0,-.18]])]);
  createClip('knockdown',.7,[eulerTrack('HipsAndTorso',[[0,0,0,0],[.35,1.35,0,-.25],[.7,1.55,0,-.75]]),eulerTrack('LeftUpperLeg',[[0,0,0,0],[.7,.8,0,0]]),eulerTrack('RightUpperLeg',[[0,0,0,0],[.7,.8,0,0]])]);
  createClip('getUp',.8,[eulerTrack('HipsAndTorso',[[0,1.55,0,-.75],[.8,0,0,0]])]);
  createClip('victory',1.4,[eulerTrack('LeftShoulderArm',[[0,-.48,0,-.10],[.35,-2.35,0,-.25],[1.4,-2.35,0,-.25]]),eulerTrack('RightShoulderArm',[[0,-.40,0,.10],[.35,-2.35,0,.25],[1.4,-2.35,0,.25]])]);
  createClip('defeat',1.0,[eulerTrack('HipsAndTorso',[[0,0,0,0],[.5,.75,0,.35],[1,1.55,0,.65]])]);
  createClip('gudMeteor',gud.duration,[eulerTrack('RightShoulderArm',[
    [0,-.4,0,.1],[.28,-.78,.2,.12],[.71,-2.88,.1,.25],[gud.drop,-2.96,.1,.3],
    [gud.contact,-.96,0,.17],[3.6,-.66,0,.14],[gud.duration,-.4,0,.1]])]);
  createClip('sahilCast',8.8,['LeftShoulderArm','RightShoulderArm'].map((arm,i)=>{
    const d=i?1:-1;
    return eulerTrack(arm,[[0,-.44,0,.1*d],[.8,-1.4,0,.35*d],[1.3,-1.6,0,.44*d],
      [1.55,-.2,0,-.72*d],[3.24,-1.52,0,.37*d],[3.5,-.14,0,-.84*d],[7,-.23,0,-.47*d],[8.8,-.44,0,.1*d]]);
  }));
  createClip('campusCast',8.8,['LeftShoulderArm','RightShoulderArm'].map((arm,i)=>{
    const d=i?1:-1;
    return eulerTrack(arm,[[0,-.44,0,.1*d],[.24,-1.24,0,-.54*d],[.46,-1.65,0,.66*d],
      [1.1,-1.83,0,.66*d],[6.9,-1.72,0,.66*d],[7.1,-1.12,0,-.72*d],[8.8,-.44,0,.1*d]]);
  }));
  createClip('bihuCast',8.8,['LeftShoulderArm','RightShoulderArm'].map((arm,i)=>eulerTrack(arm,[
    [0,-.4,0,.1],[.58,-2.68,0,.2],[.84,-.76,0,.1],[1.38,-1.6,0,.1],[2.9,-.77,0,.1],
    ...Array.from({length:16},(_,j)=>[3.1+.11*j,-1.35+.17*((i+j)%2),0,.1]),
    [5.18,-1.61,0,.1],[6.72,-2.33,0,.1],[7,-1.61,0,.1],[8.8,-.4,0,.1]
  ])));
  createClip('churaToss',gud.duration-gud.lift,[eulerTrack('HipsAndTorso',[
    [0,0,0,0],[.45,-.42,0,.25],[1,-.2,.48,-.3],[1.65,-.38,-.4,.21],
    [gud.contact-gud.lift,-.25,0,0],[gud.floor-gud.lift,-1.48,0,0]])]);
  createClip('superAttack',.72,[eulerTrack('LeftShoulderArm',[[0,-.48,0,-.10],[.31,-1.5,0,-.35],[.72,-.48,0,-.10]]),eulerTrack('RightShoulderArm',[[0,-.40,0,.10],[.31,-1.5,0,.35],[.72,-.40,0,.10]]),eulerTrack('HipsAndTorso',[[0,0,0,0],[.31,0,.25,.06],[.72,0,0,0]])]);

  const actions={};
  for(const name of clipNames)actions[name]=mixer.clipAction(animations[name]);
  mixer.animations=animations;
  actions.idleCombat.play();
  mixer.currentAction=actions.idleCombat;
  mixer.animationController={actions,clipNames,currentName:'idleCombat',
    play(name,crossfade=.12){
      const action=actions[name];
      if(!action||this.currentName===name)return;
      if(mixer.currentAction)action.reset().fadeIn(crossfade);else action.reset();
      if(mixer.currentAction)mixer.currentAction.crossFadeTo(action,crossfade,false);
      action.play();
      mixer.currentAction=action;this.currentName=name;
    }};
  return mixer;
}
function updateFighterFacing(fighter,opponent,dt=0,snap=false){
  if(!fighter||!opponent||fighter.userData.stayDown&&!snap)return;
  const dx=opponent.position.x-fighter.position.x;
  if(Math.abs(dx)<.025)return;
  // Character local forward is +Z. Face directly along the shared combat lane.
  const targetYaw=Math.sign(dx)*(Math.PI/2-.06);
  if(snap){fighter.rotation.y=targetYaw;return;}
  const delta=Math.atan2(Math.sin(targetYaw-fighter.rotation.y),Math.cos(targetYaw-fighter.rotation.y));
  // Frame-rate independent easing keeps turns smooth on slow and fast displays.
  fighter.rotation.y+=delta*(1-Math.exp(-11*dt));
}

function buildFighter(p,side){
  const root=new THREE.Group();root.position.set(side==='left'?-2.45:2.45,0,side==='left'?.12:-.12);
  root.name=side==='left'?'PlayerFighter':'CpuFighter';
  const body=new THREE.Group();root.add(body);
  body.name='HipsAndTorso';
  const skin=material(p.skin||'#a9785b',.9),shirt=material(p.shirt||'#55728b',.82),pants=material(p.pants||'#263545',.9),hair=material(p.hair||'#241f1d',.92);
  const accent=material('#d5b779',.48,.16);
  // Legs use tapered, rounded geometry and separate shoes instead of block-like toy limbs.
  const legL=limb(body,pants,'leg'),legR=limb(body,pants,'leg');
  legL.name='LeftUpperLeg';legR.name='RightUpperLeg';
  legL.position.set(-.185,.89,0);legR.position.set(.185,.89,0);
  const shoesMat=material(p.shoeColor||'#242a30',.68);
  for(const leg of [legL,legR]){
    const cuff= new THREE.Mesh(new THREE.CylinderGeometry(.137,.145,.105,16),pants);cuff.position.set(0,-.665,0);leg.add(cuff);
    const shoe=ball(leg,.155,shoesMat,0,-.73,.115,1.0,.48,1.48);shoe.castShadow=true;
    ball(leg,.145,material('#171b20'),0,-.79,.125,1.0,.19,1.48);
  }
  // Natural waist and a tailored torso built from a lathed silhouette.
  const hips=new THREE.Mesh(new THREE.CapsuleGeometry(.235,.18,6,16),pants);hips.position.set(0,1.05,0);hips.castShadow=true;body.add(hips);
  const torsoProfile=[new THREE.Vector2(.19,0),new THREE.Vector2(.27,.08),new THREE.Vector2(.31,.24),new THREE.Vector2(.365,.48),new THREE.Vector2(.355,.66),new THREE.Vector2(.285,.83),new THREE.Vector2(.16,.90)];
  const torsoGeo=new THREE.LatheGeometry(torsoProfile,32);torsoGeo.computeVertexNormals();
  const torso=new THREE.Mesh(torsoGeo,shirt);torso.position.set(0,1.10,0);torso.scale.set((p.build||1)*(p.female?.95:1),1,.78);torso.castShadow=true;torso.receiveShadow=true;body.add(torso);
  // Soft shoulder forms blend into upper arms and retain the selected body silhouette.
  for(const x of [-.355,.355])ball(body,.185,shirt,x,1.82,0,1.0,.94,.92);
  if(p.coat){
    const coatMat=material(p.coatColor||'#333c45',.82);
    box(body,.69*(p.build||1),.72,.11,coatMat,0,1.57,.17);
    const lapelL=box(body,.105,.45,.04,accent,-.12,1.69,.235);lapelL.rotation.z=.20;
    const lapelR=box(body,.105,.45,.04,accent,.12,1.69,.235);lapelR.rotation.z=-.20;
    for(let i=0;i<3;i++)ball(body,.018,material('#d7d4c7'),0,1.75-i*.13,.24);
  }else if(!p.sleeveless){
    const collarMat=material(p.collarColor||'#e7e5df',.86);
    const collarL=box(body,.14,.13,.045,collarMat,-.095,1.91,.225);collarL.rotation.z=.2;
    const collarR=box(body,.14,.13,.045,collarMat,.095,1.91,.225);collarR.rotation.z=-.2;
    box(body,.025,.40,.018,accent,0,1.63,.282);
    for(let i=0;i<4;i++)ball(body,.014,material('#e9e2d0'),0,1.78-i*.105,.3);
    for(const sign of [-1,1]){
      const seam=box(body,.012,.40,.012,material('#ffffff',.92),sign*.24,1.54,.25);seam.rotation.z=sign*.035;
    }
    if(p.pinstripe){
      const stripeMat=material(p.stripeColor||'#e3e8eb',.92);
      for(const x of [-.205,-.135,.135,.205]){
        addFaceCurve(body,[[x*.55,1.91,.18],[x*.82,1.74,.255],[x,1.52,.278],[x*.92,1.29,.20]],.0055,stripeMat);
      }
    }
  }else{
    box(body,.68,.61,.10,shirt,0,1.57,.20);
    const edge=material('#c9c3b8');for(const x of [-.30,.30])box(body,.06,.39,.025,edge,x,1.76,.26);
  }
  if(p.tie){
    const tieMat=material(p.tieColor||'#1c2d4b',.66,.04);
    const tieShape=new THREE.Shape();
    tieShape.moveTo(-.045,1.91);tieShape.lineTo(.045,1.91);tieShape.lineTo(.052,1.48);tieShape.lineTo(0,1.36);tieShape.lineTo(-.052,1.48);tieShape.closePath();
    const tieMesh=new THREE.Mesh(new THREE.ShapeGeometry(tieShape),tieMat);tieMesh.position.z=.326;tieMesh.castShadow=true;body.add(tieMesh);
    const knot=box(body,.086,.072,.025,tieMat,0,1.91,.337);knot.rotation.z=.02;
  }
  // Sleeves and arms are articulated; neutral pose is a guarded fighting stance.
  const armL=limb(body,shirt,'arm',p.skin||'#a9785b'),armR=limb(body,shirt,'arm',p.skin||'#a9785b');
  armL.name='LeftShoulderArm';armR.name='RightShoulderArm';
  armL.position.set(-.415,1.79,.005);armR.position.set(.415,1.79,.005);
  armL.rotation.set(-.48,0,-.10);armR.rotation.set(-.40,0,.10);
  // A small sleeve cuff and forearm seam give the arms a tailored finish.
  for(const a of [armL,armR]){
    ball(a,.108,skin,0,-.48,.035,.94,.9,.94);
    const seam= new THREE.Mesh(new THREE.TorusGeometry(.112,.012,6,18),accent);seam.position.set(0,-.42,.02);seam.rotation.x=Math.PI/2;a.add(seam);
  }
  cylinder(body,.095,.115,.19,skin,0,2.00,0);
  const head=new THREE.Group();body.add(head);head.position.set(0,2.27,.015);
  head.name='NeckAndHead';
  addHair(head,p);addSculptedFace(head,p,skin,hair);
  if(p.accessory==='lanyard'){
    const strap=box(body,.025,.50,.018,material(p.lanyardColor||'#9c3338'),-.045,1.57,.30);strap.rotation.z=-.12;
    box(body,.10,.10,.025,material('#e5e7e2'),.015,1.30,.32);
  }
  if(p.accessory==='dupatta'){
    const dupatta=box(body,.12,.70,.055,material('#e7d3a7'),.34,1.54,.22);dupatta.rotation.z=-.16;
  }
  if(p.glasses){
    const spectacleMat=material('#25282b',.35,.25);
    if(p.glassesStyle==='rect'){
      for(const x of [-.10,.10]){
        box(head,.142,.012,.012,spectacleMat,x,.095,.278);
        box(head,.142,.012,.012,spectacleMat,x,-.025,.278);
        box(head,.012,.12,.012,spectacleMat,x-.071,.035,.278);
        box(head,.012,.12,.012,spectacleMat,x+.071,.035,.278);
      }
    }else{
      for(const x of [-.10,.10]){
        const lens=new THREE.Mesh(new THREE.TorusGeometry(.075,.008,6,24),spectacleMat);lens.position.set(x,.035,.26);lens.scale.set(1.04,.72,.5);head.add(lens);
      }
    }
    addFaceCurve(head,[[-.025,.035,.276],[0,.045,.282],[.025,.035,.276]],.008,spectacleMat);
  }
  // Badge, belt and cloth hem complete the silhouette.
  box(body,.105,.105,.025,accent,.24,1.70,.29);
  box(body,.49*(p.build||1),.055,.30,material('#25292d'),0,1.08,.01);
  // Facing is assigned from the opponent's world position after both fighters exist.
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.55,28),new THREE.MeshBasicMaterial({color:0x02070c,transparent:true,opacity:.34,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.026;shadow.scale.set(1.2,.65,1);root.add(shadow);
  const mixer=setupFighterMixer(body);
  root.userData={
    profile:p,side,body,armL,armR,legL,legR,head,shadow,mixer,animations:mixer.animations,
    action:'idle',actionTime:0,actionElapsed:0,cooldown:0,health:100,meter:0,
    blocking:false,crouching:false,vy:0,hitFlash:0,aiThink:0,move:0,alive:true,
    jumpState:'grounded',jumpAnticipationTimer:0,landingTimer:0,
    characterHeight:2.8
  };
  scene.add(root);
  const fighterBounds=new THREE.Box3().setFromObject(root);
  root.userData.characterHeight=fighterBounds.getSize(new THREE.Vector3()).y;
  return root;
}
function normalizeClipName(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findSkinnedMesh(root) {
  let result = null;
  root?.traverse?.(node => {
    if (!result && node.isSkinnedMesh && node.skeleton) result = node;
  });
  return result;
}

// Four 2K maps per fighter can fill a phone's graphics memory after cycling
// through the roster. Resize each shared source once, before its first upload.
async function fitPhoneTextures(asset){
  const sources=new Set();
  asset.scene.traverse(node=>{
    if(!node.isSkinnedMesh)return;
    for(const texture of Object.values(node.material)){
      if(texture?.isTexture)sources.add(texture.source);
    }
  });
  await Promise.all([...sources].map(async source=>{
    const image=source.data;
    const maxSide=quality==='saver'?512:1024;
    if(!image||Math.max(image.width,image.height)<=maxSide)return;
    const scale=maxSide/Math.max(image.width,image.height);
    const width=Math.max(1,Math.round(image.width*scale)),height=Math.max(1,Math.round(image.height*scale));
    if(window.createImageBitmap){
      try{
        const bitmap=await createImageBitmap(image,{resizeWidth:width,resizeHeight:height,colorSpaceConversion:'none'});
        if(bitmap.width===width&&bitmap.height===height){source.data=bitmap;return;}
        bitmap.close();
      }catch{ /* Some WebKit versions lack bitmap resizing. */ }
    }
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    ctx.drawImage(image,0,0,width,height);
    source.data=canvas;
  }));
  return asset;
}

function loadCharacterGltf(url) {
  if (!gltfLoader || !url) return Promise.reject(new Error('GLTFLoader or model URL is unavailable.'));
  if (!characterAssetCache.has(url)) {
    const loaded=gltfLoader.loadAsync(url);
    const model=mobileGraphics&&url.includes('/characters/')?loaded.then(fitPhoneTextures):loaded;
    const pending = model.catch(error => {
      characterAssetCache.delete(url);
      throw error;
    });
    characterAssetCache.set(url, pending);
  }
  return characterAssetCache.get(url);
}

function loadCharacterGltfWithTimeout(url, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timed out loading 3D character asset: ' + url)), timeoutMs);
    loadCharacterGltf(url).then(
      value => { clearTimeout(timeout); resolve(value); },
      error => { clearTimeout(timeout); reject(error); }
    );
  });
}

async function loadOptionalChandraAnimation(url, expectedName) {
  try {
    const gltf = await loadCharacterGltfWithTimeout(url,15000);
    const clip = (gltf.animations || []).find(item =>
      normalizeClipName(item.name) === normalizeClipName(expectedName)
    );
    if (!clip) throw new Error('Expected clip ' + expectedName + ' was not found.');
    return clip;
  } catch (error) {
    console.info('Optional Chandra animation is not installed yet:',url,error?.message || error);
    return null;
  }
}

const idleBounds = new WeakMap();
function buildRiggedFighter(profile, side, asset, library, extras) {
  const model = SkeletonUtils.clone(asset.scene);
  const targetSkin = findSkinnedMesh(model);
  if (!targetSkin) throw Error('Missing skinned fighter mesh');
  const bones = targetSkin.skeleton.bones.filter(b => !b.name.startsWith('kq_cloth_'));
  const jab = extras && asset.animations.find(a => normalizeClipName(a.name) === 'punchjabright');
  if (extras && !jab) throw Error('Missing Chandra jab');
  if(extras)stabilizeTrousers(targetSkin);
  const mixer = combatMixer(THREE, model, library, {...extras, punch:jab});
  const root = new THREE.Group(), body = new THREE.Group();
  root.name = side === 'left' ? 'PlayerFighter' : 'CpuFighter';
  body.name = 'RiggedFighterPoseRoot';
  model.updateMatrixWorld(true);
  if (!idleBounds.has(asset)) idleBounds.set(asset,new THREE.Box3().setFromObject(model,true));
  const bounds = idleBounds.get(asset);
  const height = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(height) || height < .5) throw Error('Invalid animated height');
  const scale = 1.95 / height;
  model.scale.multiplyScalar(scale);
  model.position.y = (model.position.y - bounds.min.y) * scale;
  const materials = new Map();
  model.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = QUALITY_PRESETS[quality].shadows;
    node.receiveShadow = false;
    node.frustumCulled = false;
    // Hit flashes belong to one fighter even in a mirror match.
    if (!materials.has(node.material)) materials.set(node.material, node.material.clone());
    node.material = materials.get(node.material);
  });
  body.add(model);
  root.add(body);
  const shadow = makeShadow();
  root.add(shadow);
  root.userData = {
    profile, side, body, model, targetSkin, materials, shadow, mixer, animations:mixer.animations,
    action:'idle', actionTime:0, actionElapsed:0, cooldown:0, health:100, meter:0,
    vy:0, hitFlash:0, aiThink:0, move:0, blocking:false, crouching:false,
    jumpState:'grounded',  jumpAnticipationTimer:0, landingTimer:0,
    characterHeight:height * scale,
    rigged:true, externalAssets:true, modelUrl:extras ? CHANDRA_KINEMIQ_RIG_URL : profile.modelUrl,
    coreBoneCount:bones.length,
    fingerBoneCount:bones.filter(b => /Hand.+[0-9]$/.test(b.name)).length,
    customPunchClipName:jab?.name,
    customPunchFingerTrackCount:jab?.tracks.filter(t => /RightHand.+quaternion/.test(t.name)).length,
    boxingGuardClipName:mixer.animations.idleCombat.getClip().name,
    customChandraAnimations:{cross:extras?.cross?.name,uppercut:extras?.uppercut?.name},
    groundContact:groundProbes(THREE, model)
  };
  plantFeet(root);
  scene.add(root);
  return root;
}

let shadowTexture;
function makeShadow(){
  if (!shadowTexture) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=128;
    const ctx=canvas.getContext('2d');
    const grad=ctx.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'#060d19');grad.addColorStop(.5,'#060d1977');grad.addColorStop(1,'#060d1900');
    ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
    shadowTexture=new THREE.CanvasTexture(canvas);
  }
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    map:shadowTexture, transparent:true, depthWrite:false
  }));
  shadow.rotation.x=-Math.PI/2;
  shadow.name='GroundShadow';
  return shadow;
}

async function loadRiggedFighter(profile, side) {
  if (!profile?.modelUrl || !gltfLoader || !SkeletonUtils?.clone) return buildFighter(profile,side);
  if (profile.id === 1) {
    try {
      const [model,library,cross,uppercut] = await Promise.all([
        loadCharacterGltfWithTimeout(CHANDRA_KINEMIQ_RIG_URL),
        loadCharacterGltfWithTimeout(CHANDRA_LIBRARY),
        loadOptionalChandraAnimation(CHANDRA_CROSS_ANIMATION_URL,'Punch_-_cross_right_2'),
        loadOptionalChandraAnimation(CHANDRA_UPPERCUT_ANIMATION_URL,'Punch_-_uppercut')
      ]);
      return buildRiggedFighter(profile,side,model,library,{cross,uppercut});
    } catch (error) {
      profile.chandraRigError = String(error);
      console.warn('Trying shared Chandra rig',error);
    }
  }
  try {
    const name=rigLibraries[profile.id];
    const combatUrl=name?'./assets/3d/animations/'+name+'-combat.glb'+combatRevision:COMBAT_LIBRARY;
    const [model,library] = await Promise.all([
      loadCharacterGltfWithTimeout(profile.modelUrl),
      loadCharacterGltfWithTimeout(combatUrl)
    ]);
    return buildRiggedFighter(profile,side,model,library);
  } catch (error) {
    console.warn('Falling back to the procedural character for ' + profile.name,error);
    return buildFighter(profile,side);
  }
}

function disposeFighter(f){
  if(!f)return;
  const u=f.userData||{};
  scene.remove(f);
  u.mixer?.stopAllAction?.();
  if(u.externalAssets){
    u.materials.forEach(material => material.dispose());
    u.model.traverse(node => node.skeleton?.dispose());
    if(u.shadow?.geometry)u.shadow.geometry.dispose();
    if(u.shadow?.material)u.shadow.material.dispose();
    return;
  }
  f.traverse(o=>{
    if(o.geometry)o.geometry.dispose();
    if(o.material){
      if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());
      else o.material.dispose();
    }
  });
}

const previews = {player:null,cpu:null};
let previewVersion=0;
function releasePreviews(){
  previewVersion++;
  for(const key of Object.keys(previews)){
    disposeFighter(previews[key]);
    previews[key]=null;
  }
  document.body.classList.remove('preview-ready');
}

function positionPreviews(){
  const title=gameState==='start';
  if(!title && gameState!=='select')return;
  camera.position.set(0,1.5,8.8);
  updateCameraFog();
  camera.lookAt(0,1.37,0);
  const portrait=camera.aspect<.97;
  const span=title?2.24:2.84;
  const z=camera.position.z-span/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
  for(const [key,actor] of Object.entries(previews)){
    if(!actor)continue;
    const dir=key==='player'?1:-1;
    actor.visible=!portrait;
    actor.position.set(-dir*span*camera.aspect*(title?.355:.374),title?0:.09,z);
    actor.rotation.y=dir*(title?1.48:1.38);
    actor.userData.body.scale.x=dir;
    actor.userData.shadow.visible=false;
  }
  renderRequested=true;
}

function previewFighters(){
  const version=++previewVersion;
  document.body.classList.remove('preview-ready');
  const chosen=gameState==='start'?{player:roster[0],cpu:roster[1]}:{player:selectedPlayer,cpu:selectedCpu};
  positionPreviews();
  // Keep the heavy rigged character models out of the initial download: the
  // start/select screens use the lightweight procedural fighters for preview,
  // and the rigged models load later, during a match (after gameplayStart).
  for(const [slot,profile] of Object.entries(chosen)){
    if(previews[slot]?.userData.profile===profile)continue;
    // Avoid showing the previous choice under a new name during loading.
    if(previews[slot])previews[slot].visible=false;
    const actor=buildFighter(profile,slot==='player'?'left':'right');
    if(version!==previewVersion){disposeFighter(actor);continue;}
    disposeFighter(previews[slot]);
    previews[slot]=actor;
    actor.userData.mixer.update(slot==='player'?.18:1.26);
    plantFeet(actor);
    positionPreviews();
  }
  if(version===previewVersion)document.body.classList.add('preview-ready');
}

function showScreen(name){
  const wasFight = gameState === 'fight';
  gameState=name;
  document.body.classList.toggle('in-fight',name==='fight');
  document.body.dataset.screen=name;
  el.start.classList.toggle('active',name==='start');
  el.select.classList.toggle('active',name==='select');
  el.hud.classList.toggle('hidden',name!=='fight');
  if(name==='fight')audienceFrozen=false;
  if(name==='fight')window.CG?.gameplayStart?.();
  else if(wasFight)window.CG?.gameplayStop?.();
  el.touch.classList.toggle('hidden',name!=='fight'||!usesTouchControls());
  if(name!=='fight'){
    stopAnnouncement();
    clearTimeout(toastTimer);
    el.banner.classList.add('hidden');el.toast.classList.add('hidden');
    grapple=null;
    for(const f of [playerFighter,cpuFighter])disposeFighter(f);
    playerFighter=null;cpuFighter=null;
    updateEffects(1);
    setPicker('player');
    previewFighters();
  }
  renderRequested=true;
}
function openOnlineLobby(){
  if(room||matchStarting)return;
  el.createRoomView.hidden=false;
  el.roomCodeView.hidden=true;
  el.connectionStatus.textContent='Enter a 4-character code.';
  const code=new URLSearchParams(location.search).get('room');
  if(code&&/^[a-z0-9]{4}$/i.test(code))el.roomInput.value=code.toUpperCase();
  el.onlineLobby.showModal();
}

function roomBusy(busy){
  el.createRoomButton.disabled=el.joinNowButton.disabled=el.roomInput.disabled=busy;
}

function leaveRoom(reason=''){
  try { window.CG?.hideInviteButton?.(); } catch(e) {}
  const old=room;
  room=null;
  clearTimeout(old?.timeout);
  clearInterval(old?.hello);
  old?.transport.destroy();
  roomBusy(false);
  if(el.onlineLobby.open){
    if(reason)el.connectionStatus.textContent=reason;
    else el.onlineLobby.close();
    el.createRoomView.hidden=false;
    el.roomCodeView.hidden=true;
    return;
  }
  if(!old)return;
  if(!matchStarting)resetSelection();
  setOnlineLayout(false);
  if(reason)showToast(reason,3200);
}

function resetSelection(){
  el.select.inert=false;
  clearTimeout(roundTransitionTimer);
  roundTransitionTimer=null;
  roundTransitionPending=false;
  closeHelp();
  paused=false;
  el.pause.classList.add('hidden');
  el.result.classList.add('hidden');
  el.hud.inert=el.touch.inert=false;
  disposeSuperSequence();
  audience?.clearWinner();
  clearInput();
  showScreen('select');
  renderOptions();
}

function setOnlineLayout(connected){
  document.body.classList.toggle('online-room',connected);
  for(const selector of ['.tabs','.match-settings','.fight-actions']){
    el.select.querySelector(selector).hidden=connected;
  }
  el.onlineSelectView.hidden=el.readyStatus.hidden=!connected;
  $('back-start').textContent=connected?'‹ Leave':'‹ Back';
  el.select.querySelector('h2').textContent=connected?'Choose your fighter':'Choose your fighters';
  el.cpuGrid.setAttribute('aria-label',connected?'Player two fighter':'CPU fighter');
  document.querySelector('.left-hud small').textContent=connected?(room.host?'P1 · YOU':'P1'):'1P';
  document.querySelector('.right-hud small').textContent=connected?(room.host?'P2':'P2 · YOU'):'CPU';
  setPicker(connected&&!room.host?'cpu':'player');
  renderRoster();
}

function renderReady(){
  const mine=room.host?'host':'guest';
  const ready=room.ready[mine];
  const loading=room.phase==='loading';
  for(const side of ['host','guest']){
    const label=$(side+'-status');
    const id=side==='host'?'P1':'P2';
    const caption=side===mine?'YOU':side.toUpperCase();
    label.classList.toggle('mine',mine===side);
    label.classList.toggle('ready',room.ready[side]);
    label.innerHTML='<b>'+id+' · '+caption+'</b><span>'+(room.ready[side]?'READY ✓':'PICKING')+'</span>';
  }
  $('pick-hint').textContent=loading?'Both ready! Loading the arena…':ready?'Waiting for your friend…':
    (room.host?'You are P1':'You are P2')+' · Choose your fighter and press Ready';
  el.readyButton.textContent=loading?'Loading…':ready?'Cancel ready':'Ready';
  el.readyButton.dataset.ready=String(ready);
  el.readyButton.disabled=loading||room.pending;
  for(const card of (room.host?el.playerGrid:el.cpuGrid).children){
    card.disabled=loading||ready||room.pending||card.classList.contains(room.host?'picked-cpu':'picked-player');
  }
}

function roomDeadline(session,ms,message){
  clearTimeout(session.timeout);
  session.timeout=setTimeout(()=>{if(session===room)leaveRoom(message)},ms);
}

async function connectRoom(host){
  if(room||!el.onlineLobby.open)return;
  const code=host?generateRoomCode():el.roomInput.value.trim().toUpperCase();
  if(!/^[A-Z0-9]{4}$/.test(code)){
    el.connectionStatus.textContent='Enter a 4-character code.';
    return;
  }
  const transport=new MultiplayerManager();
  const session=room={host,transport,code,phase:'connecting',ready:{host:false,guest:false},
    pending:false,timeout:null,match:0,duel:null};
  roomBusy(true);
  el.connectionStatus.textContent=host?'Creating room…':'Connecting…';
  const fail=err=>{
    if(room!==session)return;
    const unavailable=err?.type==='peer-unavailable';
    leaveRoom(unavailable?'Room not found. Check the code and try again.':
      session.phase==='connecting'?'Could not connect. Check your connection and retry.':'Friend disconnected.');
  };
  roomDeadline(session,24000,'Connection timed out. Try again.');
  transport.onMessage=msg=>{if(room===session)handleOnlineMessage(msg)};
  transport.onClose=()=>fail();
  transport.onError=fail;
  transport.onOpen=()=>{
    if(room!==session||session.phase!=='connecting')return;
    roomDeadline(session,12000,'Could not sync the room. Both players should refresh.');
    if(host)el.waitingText.textContent='Friend connected. Syncing fighters…';
    else{
      const hello=()=>transport.send({type:'JOIN_HELLO',version:duelVersion});
      session.hello=setInterval(hello,800);
      hello();
    }
  };
  try{
    if(host){
      await transport.createHost(code);
      if(room!==session||session.phase!=='connecting')return;
      clearTimeout(session.timeout);
      el.roomCode.textContent=code;
      el.createRoomView.hidden=true;
      el.roomCodeView.hidden=false;
      el.waitingText.textContent='Waiting for your friend to join…';
      // CrazyGames invite button for hosted rooms.
      try { window.CG?.showInviteButton?.(code); } catch(e) {}
    }else await transport.joinGuest(code);
  }catch(err){fail(err)}
}

// The host owns both slots. One ordered update resolves simultaneous picks
// and prevents a stale Ready packet from locking a different character.
function publishRoster(reply=false){
  room.transport.send({type:'roster',player:selectedPlayer.id,cpu:selectedCpu.id,
    ready:{...room.ready},reply,match:room.match});
  if(room)showRoomPicks();
}
function showRoomPicks(){
  if(room.phase!=='picking'){
    clearTimeout(room.timeout);
    clearInterval(room.hello);
    room.phase='picking';
    room.duel=null;
    if(el.onlineLobby.open)el.onlineLobby.close();
    if(gameState==='fight')resetSelection();
    clearInput();
    setOnlineLayout(true);
  }else if(room.p1!==selectedPlayer||room.p2!==selectedCpu){
    renderRoster();
  }
  room.p1=selectedPlayer;
  room.p2=selectedCpu;
  if(room.ready.host&&room.ready.guest){
    room.phase='loading';
    room.match++;
    room.loaded=room.peerLoaded=false;
    renderReady();
    roomDeadline(room,90000,'Arena loading timed out. Try a new room.');
    startMatch();
  }else renderReady();
}

function toggleReady(){
  if(room?.phase!=='picking'||room.pending||matchStarting)return;
  ensureAudio();
  if(audioCtx?.state==='suspended')audioCtx.resume().catch(()=>{});
  if(room.host){
    room.ready.host=!room.ready.host;
    publishRoster();
  }else{
    room.pending=true;
    room.transport.send({type:'ready',ready:!room.ready.guest,id:selectedCpu.id});
    renderReady();
  }
}

function enterOnlineArena(){
  const session=room;
  if(session.host){
    if(!session.loaded||!session.peerLoaded)return;
    session.transport.send({type:'go',match:session.match});
  }
  clearTimeout(session.timeout);
  session.phase='fight';
  el.select.inert=false;
  session.duel=new Duel(session.host,(msg,fast)=>{
    const payload={...msg,match:session.match};
    if(fast&&session.transport.sendFast)session.transport.sendFast(payload);
    else session.transport.send(payload);
  },simulateDuel);
  clearInput();
  gameTime=0;
  round.reset(1);
  updateHUD();
  showScreen('fight');
  updateCamera(0,true);
}

function handleOnlineMessage(msg){
  if(!msg)return;
  // Duel messages use compact `t` keys; control messages use `type`.
  if(typeof msg.type==='string'){
    if(room.host&&msg.type==='JOIN_HELLO'&&['connecting','picking'].includes(room.phase)){
      if(msg.version!==duelVersion){leaveRoom('Both players need the same game version. Refresh and retry.');return;}
      publishRoster();
      return;
    }
    if(!room.host&&msg.type==='roster'&&msg.match===room.match&&
       ['connecting','picking','results','fight'].includes(room.phase)){
      const p=roster.find(f=>f.id===msg.player),c=roster.find(f=>f.id===msg.cpu);
      if(!p||!c||p===c||!msg.ready||matchStarting)return;
      selectedPlayer=p;
      selectedCpu=c;
      room.ready={host:msg.ready.host===true,guest:msg.ready.guest===true};
      if(msg.reply)room.pending=false;
      showRoomPicks();
      return;
    }
    if(room.phase==='picking'&&room.host){
      if(msg.type==='pick'){
        const pick=roster.find(f=>f.id===msg.id);
        if(!room.ready.guest&&pick&&pick!==selectedPlayer)selectedCpu=pick;
        publishRoster(true);
      }else if(msg.type==='ready'){
        if(msg.id===selectedCpu.id)room.ready.guest=msg.ready===true;
        publishRoster(true);
      }
      return;
    }
    if(msg.match!==room.match)return;
    if(room.phase==='loading'){
      if(room.host&&msg.type==='loaded'){room.peerLoaded=true;enterOnlineArena()}
      if(!room.host&&msg.type==='go'&&room.loaded)enterOnlineArena();
      return;
    }
    if(msg.type==='reselect'&&room.host&&['fight','results'].includes(room.phase)){
      return returnToRoster(msg.ready===true,false);
    }
    if(room.phase!=='fight')return;
    if(msg.type==='pause'&&typeof msg.value==='boolean'){
      setPause(msg.value,true);
    }else if(msg.type==='over'&&!room.host){
      room.duel?.drain?.();
      if(matchOver&&gameState==='fight')finishMatch();
    }
    return;
  }
  if(msg.match!==room.match||room.phase!=='fight'||paused)return;
  room.duel.receive(msg);
}

function returnToRoster(ready=false,local=true){
  if(!room){
    resetSelection();
    renderRoster();
  }else if(room.host){
    room.ready={host:local&&ready,guest:!local&&ready};
    publishRoster();
  }else room.transport.send({type:'reselect',match:room.match,ready});
}

function touchRequested(){
  if(settings.touch==='on')return true;
  if(settings.touch==='off')return false;
  return androidApp||mobileGraphics||matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0||('ontouchstart' in window);
}
function usesTouchControls(){return touchRequested();}
function isTouchDevice(){return usesTouchControls();}
function lowFx(){return reducedMotion.matches||quality==='saver';}
function updateStageBackdrop(){el.backdrop.className='';el.backdrop.style.background='linear-gradient(180deg,#2b6788 0%,#8fb9bf 48%,#f0d2a2 78%,#7f9388 100%)';$('stage-label').textContent='PLAYGROUND';addSchoolCourt();stageGroup.position.y=-.1;}
function setPicker(side){
  if(room?.phase==='picking')side=room.host?'player':'cpu';
  el.playerGrid.hidden=side!=='player';
  el.cpuGrid.hidden=side!=='cpu';
  document.querySelectorAll('[data-picker]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.picker===side));
}
function chooseFighter(side,profile){
  if(matchStarting)return;
  if(room){
    if(room.phase!=='picking'||room.pending||room.ready[room.host?'host':'guest'])return;
    if(room.host){
      if(side!=='player'||profile===selectedCpu||profile===selectedPlayer)return;
      selectedPlayer=profile;
      publishRoster();
    }else{
      if(side!=='cpu'||profile===selectedPlayer||profile===selectedCpu)return;
      room.pending=true;
      room.transport.send({type:'pick',id:profile.id});
      renderReady();
    }
    return;
  }
  if(side==='player'){
    if(profile===selectedCpu)selectedCpu=selectedPlayer;
    selectedPlayer=profile;
  }else{
    if(profile===selectedPlayer)return;
    selectedCpu=profile;
  }
  renderRoster();
}
function cycleFighter(side,step){
  setPicker(side);
  const current=roster.indexOf(side==='player'?selectedPlayer:selectedCpu);
  const rival=side==='player'?selectedCpu:selectedPlayer;
  let next=(current+step+roster.length)%roster.length;
  if(roster[next]===rival)next=(next+step+roster.length)%roster.length;
  chooseFighter(side,roster[next]);
}
function rosterCard(p,side){
  const card=document.createElement('button');
  card.className='roster-card';
  card.title=p.name+' · '+p.role;
  card.innerHTML=`<img src="${p.portrait}" alt=""><b>${escapeHtml(p.name)}</b>`;
  card.addEventListener('click',()=>chooseFighter(side,p));
  return card;
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function previewHTML(p,label){
  return `<small>${label} · ${escapeHtml(p.role)}</small><b>${escapeHtml(p.name)}</b><span>${escapeHtml(p.superName)}</span>`;
}
function renderRoster(){
  const online=document.body.classList.contains('online-room');
  for(const [side,grid] of [['player',el.playerGrid],['cpu',el.cpuGrid]]){
    if(!grid.children.length)roster.forEach(p=>grid.appendChild(rosterCard(p,side)));
    roster.forEach((p,i)=>{
      const card=grid.children[i];
      card.disabled=side==='cpu'?selectedPlayer===p:online&&selectedCpu===p;
      card.setAttribute('aria-label',card.disabled?p.name+' · Taken by '+(side==='player'?'P2':online?'P1':'1P'):p.name);
      card.classList.toggle('picked-player',selectedPlayer===p);
      card.classList.toggle('picked-cpu',selectedCpu===p);
      card.setAttribute('aria-pressed',p===(side==='player'?selectedPlayer:selectedCpu));
    });
  }
  el.playerPreview.innerHTML=previewHTML(selectedPlayer,online?'P1':'1P');
  el.cpuPreview.innerHTML=previewHTML(selectedCpu,online?'P2':'CPU');
  if(gameState==='select'&&!matchStarting)previewFighters();
}
function renderOptions(){
  document.querySelectorAll('[data-difficulty]').forEach(b=>b.classList.toggle('selected',b.dataset.difficulty===difficultyKey));
}
function showToast(text,duration=950){el.toast.textContent=text;el.toast.classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.toast.classList.add('hidden'),duration)}
async function preloadBapu(){
  if(bapuFigure)return;
  const [asset,{clips}]=await Promise.all([
    loadCharacterGltfWithTimeout('./assets/3d/summons/Mbapu-rigged.glb?v=1'),
    loadSuperAssets({anthem:'./assets/audio/sanjay-world-cup.mp3'},loadCharacterGltfWithTimeout,audioCtx)
  ]);
  bapuFigure=prepareBapu(THREE,renderer,asset);
  bapuFigure.anthem=clips.anthem;
}

async function startMatch(){
  try { if(room) window.CG?.hideInviteButton?.(); } catch(e) {}
  if (matchStarting || (room && room.phase!=='loading')) return;
  const session=room;
  matchStarting = true;
  try {
    closeHelp();
    releasePreviews();
    // Validate selections and stage before tearing down any existing match.
    const player = roster.find(p => p.id === selectedPlayer?.id) || null;
    const cpu = roster.find(p => p.id === selectedCpu?.id) || null;
    if (!player || !cpu) {
      throw new Error('Choose both a player and a CPU rival before starting the match.');
    }
    if(player.id===cpu.id)throw new Error('Choose a different fighter for the CPU.');
    selectedPlayer = player;
    selectedCpu = cpu;
    if (!Array.isArray(stages) || stages.length === 0) {
      throw new Error('The School Playground stage is unavailable.');
    }
    selectedStage = stages.find(s => s.id === 'playground') || stages[0];
    if (!selectedStage) {
      throw new Error('The School Playground stage is unavailable.');
    }

    // Clean up any previous match before building the next one.
    stopAnnouncement();
    disposeSuperSequence();
    if (playerFighter) { disposeFighter(playerFighter); playerFighter = null; }
    if (cpuFighter) { disposeFighter(cpuFighter); cpuFighter = null; }
    clearTimeout(roundTransitionTimer); roundTransitionTimer = null; roundTransitionPending = false;
    grapple=null;hitStop=0;shake=0;
    roundPlayer = 0; roundCpu = 0; roundNumber = 1; matchOver = false; paused = false; roundTimer = 0;
    keys.clear();
    resetTouchInput();
    $('pause-button').disabled=false;
    el.hud.inert=el.touch.inert=false;
    audience?.clearWinner();
    el.result.classList.add('hidden');
    el.pause.classList.add('hidden');
    // Clear leftover impact particles / timers from an interrupted match.
    clearEffects();
    clearTimeout(toastTimer);
    el.banner.classList.add('hidden');
    el.toast.classList.add('hidden');


    // Load licensed skinned characters and retarget real combat clips before entering the arena.
    el.select.inert=true;
    el.fightButton.disabled = true;
    el.fightButton.textContent = 'Loading…';
    const summon=[player,cpu].some(f=>f.superKey==='bapu');
    const electronics=[player,cpu].some(f=>f.superKey==='jhatka');
    const domain=[player,cpu].some(f=>f.superKey==='campus');
    const legendary=[player,cpu].some(f=>f.superKey==='sahil');
    const vimal=[player,cpu].some(f=>f.superKey==='kesari');
    const meteor=[player,cpu].some(f=>f.superKey==='gud-meteor');
    ensureAudio();
    if(audioCtx?.state==='suspended')audioCtx.resume().catch(()=>{});
    const calls=announcer||loadSuperAssets(callFiles,null,audioCtx);
    if(meteor)meteorAudio??=await loadSuperAssets({voice:'./assets/audio/skt-madara.mp3'},loadCharacterGltfWithTimeout,audioCtx);
    if(vimal)kesariAudio??=await loadSuperAssets({voice:'./assets/audio/kesari-vimal-full.mp3'},loadCharacterGltfWithTimeout,audioCtx);
    if(legendary)sahilKit??=await preloadSahil(THREE,loadCharacterGltfWithTimeout,audioCtx,stageGroup);
    if(domain)campusKit??=await preloadCampus(THREE,loadCharacterGltfWithTimeout,audioCtx);
    if(summon)await preloadBapu();
    if(electronics)jhatkaKit??=await preloadJhatka(THREE,loadCharacterGltfWithTimeout,audioCtx);
    [playerFighter, cpuFighter, announcer] = await Promise.all([
      loadRiggedFighter(player, 'left'),
      loadRiggedFighter(cpu, 'right'),
      calls
    ]);
    if (!playerFighter || !cpuFighter) {
      throw new Error('The fighters could not be created.');
    }
    playerFighter.position.set(-2.45, 0, .12);
    cpuFighter.position.set(2.45, 0, -.12);
    updateFighterFacing(playerFighter, cpuFighter, 0, true);
    updateFighterFacing(cpuFighter, playerFighter, 0, true);

    if(summon)await warmBapu(THREE,scene,camera,renderer,bapuFigure,bloomEnabled?composer:null);
    if(legendary){
      for(const actor of [playerFighter,cpuFighter]){
        if(actor.userData.profile.superKey==='sahil')prepareSahilSkin(actor);
      }
      await warmSuperKit(THREE,scene,camera,renderer,sahilKit.root);
    }
    if(domain)await warmSuperKit(THREE,scene,camera,renderer,campusKit.root);
    if(electronics)await warmJhatka(THREE,scene,camera,renderer,jhatkaKit,[playerFighter,cpuFighter]);
    if(session!==room)throw new Error('Friend disconnected.');
    if(session&&(!playerFighter.userData.rigged||!cpuFighter.userData.rigged)){
      throw new Error('Both fighter models must load for online play. Please retry.');
    }
    // Compile the fighter, crowd and stage programs during loading so the first
    // live frame starts warm instead of stalling mid-fight.
    if(renderer.compileAsync&&!softwareGraphics){try{await renderer.compileAsync(scene,camera);}catch{}}
    $('player-face').src=selectedPlayer.portrait;
    $('cpu-face').src=selectedCpu.portrait;
    $('player-name').textContent = selectedPlayer.name.toUpperCase();
    $('cpu-name').textContent = selectedCpu.name.toUpperCase();
    playerFighter.userData.meter=50;
    cpuFighter.userData.meter=50;
    if(session){
      session.loaded=true;
      $('pick-hint').textContent='Waiting for the other arena to load…';
      if(session.host)enterOnlineArena();
      else session.transport.send({type:'loaded',match:session.match});
      return;
    }
    round.reset(1);
    updateHUD();
    cpuFighter.userData.aiThink=difficulties[difficultyKey].opener;
    showScreen('fight');
    updateCamera(0,true);
  } catch (err) {
    if(session===room&&room)leaveRoom();
    console.error('Scottish Showdown: failed to start match',err);
    // Leave the game in a safe, selectable state and surface the error.
    try { if (playerFighter) disposeFighter(playerFighter); } catch (disposeErr) { console.error(disposeErr); }
    try { if (cpuFighter) disposeFighter(cpuFighter); } catch (disposeErr) { console.error(disposeErr); }
    playerFighter = null;
    cpuFighter = null;
    matchOver = false;
    paused = false;
    roundTimer = 0;
    keys.clear();
    showScreen('select');
    renderRoster();
    renderOptions();
    showToast((err && err.message) ? `Match could not start: ${err.message}` : 'Match could not start. Please try again.', 3200);
  } finally {
    matchStarting = false;
    el.select.inert=room?.phase==='loading';
    el.fightButton.disabled = false;
    el.fightButton.textContent = 'Fight!';
  }
}
// A render frame may contain several physics steps. Only write changed HUD
// values so an idle frame never rebuilds text or invalidates the control layout.
const hudState={};
function updateHUD(){
  if(!playerFighter||!cpuFighter)return;
  const p=playerFighter.userData,c=cpuFighter.userData;
  const stage=grapple?.landings?'THROW '+grapple.landings+' / '+THROW_COUNT:selectedStage.name;
  if(hudState.ph===p.health&&hudState.ch===c.health&&hudState.pm===p.meter&&hudState.cm===c.meter&&
     hudState.player===roundPlayer&&hudState.cpu===roundCpu&&hudState.title===round.title&&hudState.stage===stage)return;
  // Bars use composited transforms instead of layout-thrashing width writes.
  const bars=(side,u)=>{
    const health=$(side+'-health'),meter=$(side+'-meter');
    health.style.setProperty('--fill',String(Math.max(0,Math.min(1,u.health/100))));
    health.classList.toggle('danger',u.health<=25);
    meter.style.setProperty('--fill',String(Math.max(0,Math.min(1,u.meter/100))));
    meter.parentElement.classList.toggle('full',u.meter>=100);
  };
  if(hudState.ph!==p.health||hudState.pm!==p.meter){
    bars('player',p);

  }
  el.touch.classList.toggle('charged',(room&&!room.host?c:p).meter>=100);
  if(hudState.ch!==c.health||hudState.cm!==c.meter)bars('cpu',c);
  if(hudState.player!==roundPlayer||hudState.cpu!==roundCpu){
    $('player-score').textContent=roundPlayer;
    $('cpu-score').textContent=roundCpu;
    for(let i=1;i<=2;i++){
      $('p-round-'+i).classList.toggle('won',roundPlayer>=i);
      $('c-round-'+i).classList.toggle('won',roundCpu>=i);
    }
  }
  if(hudState.title!==round.title)$('round-label').textContent=round.title;
  if(hudState.stage!==stage)$('stage-label').textContent=stage;
  Object.assign(hudState,{ph:p.health,ch:c.health,pm:p.meter,cm:c.meter,player:roundPlayer,cpu:roundCpu,title:round.title,stage});
}
function ensureAudio(){
  try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();}catch{}
}
function stopAnnouncement(){
  for(const source of activeCalls)source.stop();
  activeCalls.clear();
}
function playAnnouncement(name){
  stopAnnouncement();
  if(soundEnabled)playSuperClip(audioCtx,announcer?.clips[name],activeCalls,.85);
}
function playTone(freq=260,duration=.08,type='triangle'){
  if(!soundEnabled)return;
  ensureAudio();
  if(!audioCtx)return;
  try{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.07,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration)}catch{}
}
// Resolve each tap against the last accepted move, even when several arrive
// before the next frame. Launchers and sweeps end the string.
const chainStarters=new Set(['punch','lowJab','cross','forwardPunch','kick']);
const MAX_CHAIN=3;
function requestStrike(f,action){
  const u=f.userData;
  if(u.action==='idle')return setAction(f,action);
  if(inputLocked()||grapple||u.jumpState!=='grounded'||
     !chainStarters.has(u.queue?.at(-1)??u.action)||
     u.chainLength+u.queue.length>=MAX_CHAIN||
     !u.mixer.animationController.actions[attackClip(u,action)])return false;
  u.queue.push(action);
  return true;
}

function handlePlayerPunchInput(f,input=localMovement()){
  const u=f.userData;
  if(!u.mixer.animationController.actions.uppercut||u.jumpState!=='grounded')return setAction(f,'punch');
  const recent=u.action==='idle'&&gameTime<u.punchUntil;
  const previous=u.queue?.at(-1)??(recent?u.lastResolvedPunch:u.action);
  const low=input.down||u.crouching;
  const toward=rivalOf(f).position.x>f.position.x?input.right:input.left;
  let action='punch';
  if(previous==='lowJab'||previous==='cross')action='uppercut';
  else if(previous==='punch'||previous==='forwardPunch')action='cross';
  else if(low)action='lowJab';
  else if(toward)action='forwardPunch';
  return requestStrike(f,action);
}

function handlePlayerAttackInput(f,action,input=localMovement()){
  if(action==='punch')return handlePlayerPunchInput(f,input);
  if(action!=='kick')return setAction(f,action);
  if(f.userData.rigged){
    const toward=rivalOf(f).position.x>f.position.x?input.right:input.left;
    if(f.userData.jumpState==='anticipation'&&f.userData.action==='idle'){
      // A quick Jump + Kick should extend the leg after the feet leave the floor.
      f.userData.kickOnTakeoff=true;
      return true;
    }
    if(f.userData.jumpState==='airborne')action='airKick';
    else if(input.down)action='sweep';
    else if(toward)action='flyingKick';
  }
  return requestStrike(f,action);
}

// Contact is a fraction of the trimmed clip, measured at full extension.
// A move can miss if the opponent moves out of reach during its wind-up.
const strikes = {
  punch:       {damage:5, reach:1.21, meter:7, contact:8/19, height:1.51},
  lowJab:      {damage:4, reach:1.21, meter:6, contact:8/19, height:1.06, clip:'punch'},
  cross:       {damage:5, reach:1.28, meter:8, contact:8/28, height:1.5},
  uppercut:    {damage:10,reach:1.35, meter:11, contact:9/31, height:1.72},
  forwardPunch:{damage:8, reach:1.3, meter:10, contact:8/28, height:1.49, clip:'cross', travel:.46},
  kick:        {damage:8, reach:1.64, meter:10, contact:18/39,height:1.17},
  flyingKick:  {damage:10,reach:1.35, meter:12, contact:11/40,height:1.62, travel:1.88, activeUntil:17/40},
  airKick:     {damage:8, reach:1.37, meter:9, contact:.26,height:.74, activeUntil:.59},
  sweep:       {damage:8, reach:1.64, meter:9, contact:21/37,height:.74},
  grab:        {damage:4, reach:1.22, meter:4,  contact:.37,  height:1.26},
  super:       {damage:24, meter:0,  contact:.42,  height:1.25, clip:'superAttack'}
};

let hitStop=0, shake=0, grapple=null;
const rivalOf=f=>f===playerFighter?cpuFighter:playerFighter;
const clampLane=x=>THREE.MathUtils.clamp(x,-5.75,5.75);
function beginPose(f,action,length){
  const u=f.userData;
  u.action=action;
  u.actionTime=length;
  u.actionElapsed=0;
  u.actionDone=false;
  u.move=0;
  u.walkSpeed=0;
  u.blocking=false;
  u.crouching=false;
  u.restartClip=true;
}

const down=u=>['knockdown','swept','getUp','recover'].includes(u.action);
// The get-up clip reaches its seated pose just before the first third.
const rising=u=>(u.action==='getUp' && u.actionTime<=durations.getUp*.64) ||
  (u.action==='recover' && u.actionTime<=.18);
const inputLocked=()=>gameState!=='fight'||paused||matchOver||roundTimer>0||round.intro>0||!!activeSuperSequence;
function attackClip(u,action){
  if(action==='super'){
    if(u.profile.superKey==='sahil')return 'sahilCast';
    if(u.profile.superKey==='campus')return 'campusCast';
    if(u.profile.superKey==='jhatka')return 'bihuCast';
    if(u.profile.superKey==='bapu'&&u.rigged)return 'bapuCast';
    if(u.profile.superKey==='kesari'&&u.rigged)return 'kesari';
    if(u.profile.superKey==='gud-meteor')return 'gudMeteor';
  }
  return strikes[action]?.clip||action;
}
function setAction(f,action,followup=false){
  if(!f||inputLocked()||grapple)return false;
  const u=f.userData, target=rivalOf(f), data=strikes[action];
  if(!data||!target||u.action==='hit'||down(u))return false;
  if(action==='super'&&(down(target.userData)||u.jumpState!=='grounded'))return false;
  if(!followup&&(u.cooldown>0||u.action!=='idle'))return false;
  if(['grab','sweep','flyingKick'].includes(action)&&u.jumpState!=='grounded')return false;
  const clip=attackClip(u,action);
  if(!u.mixer.animationController.actions[clip])return false;
  if(action==='super'&&u.meter<100){
    if(f===(room&&!room.host?cpuFighter:playerFighter))showToast('SHAKTI METER NOT FULL');
    return false;
  }
  if(!followup)u.queue=[];
  u.chainLength=followup?u.chainLength+1:1;
  const length=durations[clip]??u.mixer.animationController.actions[clip].getClip().duration;
  beginPose(f,action,length);
  u.cooldown=length;
  u.facing=Math.sign(target.position.x-f.position.x)||1;
  u.contactTime=length*data.contact;
  u.contactEnd=data.activeUntil?length*data.activeUntil:Math.min(length-.04,u.contactTime+.15);
  u.punchUntil=0;
  if(['punch','lowJab','cross','uppercut','forwardPunch'].includes(action)){
    u.lastResolvedPunch=action;
    u.punchUntil=gameTime+length+.1;
  }
  // Take a short step into a follow-up so the first hit's recoil doesn't
  // strand the rest of a string. Retreating beyond that step still evades it.
  const gap=Math.abs(f.position.x-target.position.x);
  const step=followup ? .62 : .20;
  const canStep=u.jumpState==='grounded' && (chainStarters.has(action)||action==='uppercut'||action==='sweep');
  u.travel=data.travel||(canStep?THREE.MathUtils.clamp(gap-data.reach+.12,0,step):0);
  u.travelled=0;
  u.stepBack=action==='kick'||action==='sweep'?Math.max(0,1.42-gap):0;
  if(action==='super'){
    u.meter=0;
    startCharacterSuper(f,target);
  }
  playTone(action==='kick'||action==='sweep'?115:180,.065);
  updateHUD();
  return true;
}

const THROW_COUNT=3;
function beginThrow(owner,target){
  const sign=owner.userData.facing;
  const mid=THREE.MathUtils.clamp((owner.position.x+target.position.x)/2,-4.6,4.6);
  grapple={owner,target,sign,mid,landings:0};
  for(const f of [owner,target]){
    const u=f.userData;
    u.queue=[];
    u.punchUntil=0;
    u.body.scale.x=1;
    u.push=0;
  }
  startThrowPhase(grapple,false);
}

function startThrowPhase(pair,link){
  pair.link=link;
  pair.landed=false;
  for(const f of [pair.owner,pair.target]){
    const victim=f===pair.target;
    const name=(victim?'thrown':'throw')+(link?'Link':'');
    beginPose(f,name,durations[name]);
    f.userData.cooldown=durations[name];
    f.userData.facing=pair.sign*(victim?-1:1);
    f.rotation.y=f.userData.facing*Math.PI/2;
  }
}

function advanceThrow(){
  const pair=grapple;
  const {owner,target,sign,mid,link}=pair;
  const elapsed=owner.userData.actionElapsed;
  if(link){
    const end=pair.landings===THROW_COUNT;
    if(elapsed>=(end?.24:durations.throwLink)){
      if(end){
        grapple=null;
        beginPose(owner,'idle',0);
        beginPose(target,'recover',.26);
      }else startThrowPhase(pair,false);
    }
    return;
  }
  const fraction=Math.min(1,elapsed/durations.throw);
  for(const f of [owner,target]){
    const u=f.userData, direction=f===owner?sign:-sign;
    const controller=u.mixer.animationController;
    const travel=controller.travel[u.action];
    const forward=travel.evaluate(fraction*controller.actions[u.action].getClip().duration)[0];
    f.position.x=THREE.MathUtils.lerp(f.position.x,mid+direction*(forward-.495),Math.min(1,elapsed/.12));
  }
  // Frame 87 is the first contact with the ground in the paired capture.
  if(!pair.landed && fraction>=(87-36)/63){
    pair.landed=true;
    pair.landings++;
    dealDamage(owner,target,strikes.grab,.22);
    if(target.userData.health<=0){
      grapple=null;
      target.userData.stayDown=true;
      return;
    }
  }
  if(fraction===1){
    pair.mid=(owner.position.x+target.position.x)/2;
    pair.sign*=-1;
    startThrowPhase(pair,true);
  }
}

function dealDamage(f,target,data,height,amount=data.damage,finisher=false){
  const u=f.userData,v=target.userData;
  const blocked=v.blocking && data!==strikes.grab && data!==strikes.super;
  const damage=blocked ? 0 : amount;
  v.health=Math.max(0,v.health-damage);
  const sweep=data===strikes.sweep;
  const launch=target.userData.rigged&&!grapple&&!sweep&&
    (finisher||data===strikes.uppercut||data===strikes.flyingKick||data===strikes.airKick||
     v.jumpState==='airborne'||v.action==='flyingKick');
  const heavy=launch||sweep||damage>=12||(data===strikes.grab&&grapple?.landings===THROW_COUNT);
  if(!blocked){
    u.meter=Math.min(100,u.meter+data.meter);
    if(!room&&f===cpuFighter && u.meter===100)u.queue=[];
    v.hitFlash=.14;
    // A trapped fighter already has a fall authored to the meteor's path.
    if(!grapple&&v.action!=='churaToss'){
      if(!activeSuperSequence)round.hit(u.side,!!strikes[v.action]&&!v.actionDone);
      v.queue=[];v.punchUntil=0;
      v.jumpState='grounded';v.vy=0;v.airSpeed=0;
      if(launch){
        beginPose(target,'knockdown',durations.knockdown);
        v.launchHeight=target.position.y;
        v.launchPeak=finisher?1.44:data===strikes.uppercut?1.27:.78;
        v.launchDistance=u.facing*(finisher?4.45:data===strikes.uppercut?1.68:1.28);
        v.launchStart=target.position.x;
        v.push=0;
      }else{
        beginPose(target,sweep?'swept':'hit',sweep?durations.swept:durations.hitReaction);
        v.push=u.facing*(sweep?.85:heavy?2.8:data===strikes.kick?1.35:.5);
      }
      v.cooldown=v.actionTime;
    }
  }else round.clearCombo();
  // These sequences supply pooled impact visuals and their own audio.
  if(['jhatka','campus','sahil'].includes(activeSuperSequence?.key)){
    v.hitFlash=0;
    updateHUD();
    return;
  }
  const hit=target.position.clone();
  hit.y+=height;
  if(!grapple && u.rigged && data!==strikes.super){
    const foot=['sweep','kick','flyingKick','airKick'].includes(u.action);
    const left=u.action==='flyingKick'||u.action==='airKick'||u.action==='uppercut'||(u.action==='punch'&&!u.customPunchClipName);
    const limb=foot?'Foot':'Hand';
    const bones=u.targetSkin.skeleton;
    const joint=bones.getBoneByName((left?'Left':'Right')+limb)||bones.getBoneByName(limb+(left?'_L':'_R'));
    joint.getWorldPosition(hit);
    // Allow for the shoe or knuckles beyond the joint. For close contact,
    // place the spark on the opponent's near side rather than behind them.
    const near=target.position.x-u.facing*.17;
    hit.x=u.facing*Math.min(near*u.facing,hit.x*u.facing+.1);
    hit.y=Math.min(hit.y,target.position.y+1.78);
  }
  hit.z=.42;
  spawnImpact(hit,heavy,blocked);
  hitStop=blocked?.026:heavy?.085:.052;
  shake=blocked?.012:heavy?.085:.038;
  if(!['gud-meteor','bapu'].includes(activeSuperSequence?.key))impactSound(heavy,blocked);
  updateHUD();
}

function advanceAttack(f){
  const u=f.userData, data=strikes[u.action];
  if(!data||grapple||u.health<=0)return;
  // Signature supers resolve on their own impact cue. The shared super
  // also targets the opponent directly, irrespective of lane separation.
  if(u.action==='super'){
    if(activeSuperSequence?.key==='standard'&&!u.actionDone&&u.actionElapsed>=u.contactTime){
      u.actionDone=true;
      dealDamage(f,activeSuperSequence.target,data,data.height);
    }
    return;
  }
  const target=rivalOf(f), v=target.userData;
  if(u.travel){
    const fraction=Math.min(1,u.actionElapsed/(u.action==='flyingKick'?.54:u.contactTime));
    const distance=u.travel*fraction;
    const room=(target.position.x-f.position.x)*u.facing-(u.action==='flyingKick'?1.15:1.01);
    f.position.x=clampLane(f.position.x+u.facing*Math.max(0,Math.min(distance-u.travelled,room)));
    u.travelled=distance;
  }
  if(u.actionDone){
    // A roundhouse needs more retraction time than a jab before the next hit.
    const link=u.action==='kick' ? .55 : u.contactTime+.075;
    if(u.queue?.length && u.actionElapsed>=link)setAction(f,u.queue.shift(),true);
    return;
  }
  if(u.actionElapsed<u.contactTime)return;
  const dx=(target.position.x-f.position.x)*u.facing;
  const dy=target.position.y-f.position.y;
  // Recheck throughout extension. A rising fighter can be struck once the
  // torso is up, but a prone opponent can neither be hit nor grabbed.
  const vulnerable=!down(v)||(rising(v)&&u.action!=='grab');
  const inReach=dx>=0 && dx<=data.reach && dy<=data.height-.18 && dy>=data.height-2.09;
  if(!vulnerable||!inReach||v.health<=0||(v.crouching&&data.height>1.44)){
    if(u.actionElapsed>=u.contactEnd)u.actionDone=true;
    return;
  }
  u.actionDone=true;
  if(u.action==='grab'){
    if(v.jumpState!=='grounded')return;
    if(u.rigged&&v.rigged)return beginThrow(f,target);
  }
  dealDamage(f,target,data,data.height);
}

function impactSound(heavy,blocked){
  if(!soundEnabled||!audioCtx)return;
  const ctx=audioCtx, now=ctx.currentTime;
  const osc=ctx.createOscillator(), gain=ctx.createGain();
  osc.frequency.setValueAtTime(heavy?149:215,now);
  osc.frequency.exponentialRampToValueAtTime(heavy?35:61,now+.105);
  gain.gain.setValueAtTime(blocked?.055:heavy?.32:.2,now);
  gain.gain.exponentialRampToValueAtTime(.001,now+.18);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);osc.stop(now+.2);
  const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.085),ctx.sampleRate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(1-i/samples.length)**4*.26;
  const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
  source.buffer=noise;filter.frequency.value=blocked?5100:heavy?1650:2750;
  source.connect(filter).connect(ctx.destination);source.start(now);
}

// Hit sparks reuse a fixed set of meshes, materials and geometry. Nothing is
// allocated or disposed per hit, so fights do not trigger GC hitching.
let impactKit=null;
const effectPool=[];
function getImpactKit(){
  if(impactKit)return impactKit;
  const basic=color=>new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,toneMapped:false});
  impactKit={
    geometry:new THREE.OctahedronGeometry(1),
    ringGeometry:new THREE.RingGeometry(.123,.14,36),
    shards:[basic(0xff8020),basic(0xffdb59),basic(0xfffbe8),basic(0x52c9ff),basic(0xe8fbff)],
    rings:[basic(0xffebac),basic(0x96edff)]
  };
  impactKit.rings[0].opacity=impactKit.rings[1].opacity=.9;
  return impactKit;
}
function takeEffect(kit,ring){
  const e=effectPool.pop()||{mesh:new THREE.Mesh(kit.geometry,kit.shards[0]),v:new THREE.Vector3(),life:0,maxLife:1,ring:false,sx:1,sy:1,sz:1,turned:false};
  e.mesh.geometry=ring?kit.ringGeometry:kit.geometry;
  e.mesh.visible=true;e.ring=ring;e.turned=false;
  return e;
}
function clearEffects(){
  for(const e of effects){scene.remove(e.mesh);e.mesh.visible=false;effectPool.push(e);}
  effects.length=0;
}
function spawnImpact(pos,big=false,blocked=false){
  const kit=getImpactKit();
  const count=Math.max(3,Math.round((big?19:11)*QUALITY_PRESETS[quality].particleScale));
  const group=blocked?3:0, life=big?.34:.24;
  for(let i=0;i<count;i++){
    const e=takeEffect(kit,false);
    e.life=e.maxLife=life;
    const mesh=e.mesh;
    mesh.material=kit.shards[group+(i%3)];
    const angle=(i+Math.random()*.7)*2*Math.PI/count;
    const sx=big?.18:.11,sy=.015+Math.random()*.018,sz=.016;
    e.sx=sx;e.sy=sy;e.sz=sz;
    mesh.scale.set(sx,sy,sz);
    mesh.rotation.z=angle;
    e.v.set(Math.cos(angle),Math.sin(angle),.12).multiplyScalar(1.1+Math.random()*(big?4:2.5));
    mesh.position.copy(pos).addScaledVector(e.v,.025);
    scene.add(mesh);
    effects.push(e);
  }
  const ring=takeEffect(kit,true);
  ring.life=ring.maxLife=.2;
  ring.mesh.material=kit.rings[blocked?1:0];
  ring.mesh.position.copy(pos);
  ring.mesh.rotation.set(0,0,0);
  ring.mesh.scale.setScalar(1);
  scene.add(ring.mesh);
  effects.push(ring);
}
function updateEffects(dt){
  for(let i=effects.length-1;i>=0;i--){
    const e=effects[i];e.life-=dt;
    if(e.ring){
      e.mesh.scale.setScalar(1+(.2-e.life)*14);
    }else{
      e.mesh.position.addScaledVector(e.v,dt);e.v.y-=6*dt;
      const fade=Math.min(1,Math.max(0,e.life/e.maxLife)*2.4);
      e.mesh.scale.set(e.sx*fade,e.sy*Math.max(.4,fade),e.sz);
    }
    if(e.life<=0){
      scene.remove(e.mesh);e.mesh.visible=false;
      effects.splice(i,1);effectPool.push(e);
    }
  }
}

function disposeSuperSequence(){
  if(!activeSuperSequence)return;
  if(activeSuperSequence.key==='gud-meteor')stageGroup.visible=true;
  const release=!!activeSuperSequence.cancel;
  if(release){
    const {owner,target}=activeSuperSequence;
    activeSuperSequence.cancel();
    if(owner.userData.action==='super'){
      beginPose(owner,'idle',0);
      owner.userData.cooldown=0;
    }
    const interrupted=activeSuperSequence.elapsed<activeSuperSequence.duration;
    if(target.userData.action==='hit'||(interrupted&&down(target.userData))){
      target.position.y=0;
      target.userData.stayDown=false;
      beginPose(target,'idle',0);
      target.userData.cooldown=0;
    }
    shake=hitStop=0;
  }
  activeSuperSequence.cleanup?.();
  const group=activeSuperSequence.group;
  scene.remove(group);
  group.traverse(node=>{
    if(node.isInstancedMesh)node.dispose();
    if(node.geometry)node.geometry.dispose();
    if(node.material){
      const materials=Array.isArray(node.material)?node.material:[node.material];
      for(const material of materials){
        material.map?.dispose?.();
        material.dispose?.();
      }
    }
  });
  activeSuperSequence=null;
  round.hideSuper();
  document.body.classList.remove('cinematic');
  $('pause-button').disabled=false;
  el.touch.inert=false;
  keys.clear();
  if(release)updateCamera(0,true);
}
window.addEventListener('pagehide',event=>{
  stopAnnouncement();
  if(!event.persisted){room?.transport.destroy();disposeSuperSequence();}
});
function startCharacterSuper(owner,target){
  const {superKey:key,superName:name}=owner.userData.profile;
  // A cast can start mid-turn after a crossover. Set both the root and
  // mirror immediately so the first pose and all prop anchors agree.
  updateFighterFacing(owner,target,0,true);
  if(owner.userData.rigged)owner.userData.body.scale.x=owner.userData.facing;
  const v=target.userData;
  // Break guard before building the cinematic. Input stays locked until it ends.
  v.blocking=false;
  resetTouchInput();
  keys.clear();
  round.clearCombo();
  for(const actor of [owner,target]){
    const u=actor.userData;
    u.queue=[];u.punchUntil=0;u.move=0;u.walkSpeed=0;u.push=0;u.airSpeed=0;
  }
  if(strikes[v.action]){beginPose(target,'idle',0);v.cooldown=0;}
  if(key==='sahil'){
    activeSuperSequence=buildSahil(THREE,scene,owner,target,sahilKit,lowFx(),rimLight);
    scene.add(activeSuperSequence.group);
  }else if(key==='campus'){
    activeSuperSequence=buildCampus(THREE,scene,stageGroup,owner,target,campusKit,lowFx(),rimLight);
    scene.add(activeSuperSequence.group);
  }else if(key==='jhatka'){
    activeSuperSequence=buildJhatka(THREE,scene,owner,target,jhatkaKit,lowFx(),rimLight);
    scene.add(activeSuperSequence.group);
  }else if(key==='bapu'){
    activeSuperSequence=buildBapu(THREE,scene,owner,target,bapuFigure,lowFx());
    scene.add(activeSuperSequence.group);
  }else if(key==='kesari'){
    activeSuperSequence=buildKesariSequence(THREE,owner,target,kesariAudio?.clips.voice);
    scene.add(activeSuperSequence.group);
  }else if(key==='gud-meteor'){
    activeSuperSequence=buildGudMeteor(THREE,owner,target,lowFx(),meteorAudio?.clips.voice);
    scene.add(activeSuperSequence.group);
  }else{
    activeSuperSequence={owner,target,name,key:'standard',duration:durations.superAttack,elapsed:0,group:new THREE.Group()};
  }
  document.body.classList.add('cinematic');
  $('pause-button').disabled=true;
  el.touch.inert=true;
  el.toast.classList.add('hidden');
  if(activeSuperSequence.clipAt)round.showSuper(owner.userData.profile,owner.userData.side);
  else round.announce(name||'SUPER!','super',1.25);
  if(key==='kesari')playTone(145,.42,'sawtooth');
}
// Keep a single real-time clock for the title, camera and both skeletons.
// The mapped clip time lets the windup breathe without slowing the impact.
function prepareSignature(s,dt){
  s.previousElapsed=s.elapsed;
  s.elapsed=Math.min(s.duration,s.elapsed+dt*(s.speed??1));
  s.previous=s.time;
  s.time=s.clipAt(s.elapsed);
  round.paintSuper(s.elapsed);
  s.prepare?.();
  if(s.key!=='gud-meteor')return;
  s.owner.position.x=clampLane(s.startX-s.stepBack*THREE.MathUtils.smoothstep(s.time,.08,.64));
  if(s.time<gud.lift)return;
  if(s.previous<gud.lift){
    s.liftY=s.target.position.y;
    s.target.userData.jumpState='grounded';
    s.target.userData.vy=0;
    beginPose(s.target,'churaToss',gud.duration-gud.lift);
  }
  s.target.position.y=churaHeight(s.time,s.liftY);
}
function updateSuperSequence(dt){
  const s=activeSuperSequence;
  const audio=soundEnabled?audioCtx:null;
  const cues=multiHitSupers[s.key];
  if(cues){
    const v=s.target.userData;
    const crossed=at=>s.previousElapsed<at&&s.elapsed>=at;
    s.update(camera,audio);
    if(s.shake!=null)shake=s.shake;
    if(s.contact!=null&&crossed(s.contact)){
      beginPose(s.target,'hit',cues.fire-s.contact+.08);
      v.cooldown=v.actionTime;
    }
    for(const at of s.pulses??cues.pulses){
      if(crossed(at)){
        dealDamage(s.owner,s.target,strikes.super,1.37,cues.tick);
        v.actionTime=v.cooldown=(cues===campus||cues===sahil)?cues.climax-s.elapsed+.08:
          cues===jhatka?(cues.climax-cues.fire)/cues.ticks+.08:.37;
        v.push=0;
        hitStop=0;
      }
    }
    if(s.shake==null&&s.elapsed>=cues.fire&&s.elapsed<cues.climax){
      shake=cues===campus&&s.elapsed>=cues.cross?0:s.key==='bapu'?.044:.068;
    }
    if(crossed(cues.climax)){
      dealDamage(s.owner,s.target,strikes.super,1.37,cues.finisher,true);
      hitStop=(cues.stop??.083)/(s.speed??1);
      shake=.16;
    }
  }else if(s.key==='kesari'){
    s.update(s.previous,height=>{
      dealDamage(s.owner,s.target,strikes.super,height,kesari.damage);
    },audio);
  }else if(s.key==='gud-meteor'){
    s.update(s.previous,audio);
    stageGroup.visible=!s.coverStage;
    if(s.previous<gud.contact&&s.time>=gud.contact){
      dealDamage(s.owner,s.target,strikes.super,s.contactY-s.target.position.y,gud.damage);
      hitStop=.115;
      shake=.22;
    }
    if(s.previous<gud.floor&&s.time>=gud.floor)shake=.16;
    if(s.elapsed>=s.duration){
      const v=s.target.userData;
      if(v.health>0){
        beginPose(s.target,v.rigged?'getUp':'recover',durations.getUp);
        v.cooldown=durations.getUp;
      }else v.stayDown=true;
    }
  }else s.elapsed+=dt;
  if(s.elapsed>=s.duration){
    if(s.owner.userData.action==='super'){
      beginPose(s.owner,'idle',0);
      s.owner.userData.cooldown=0;
    }
    disposeSuperSequence();
  }
}
const JUMP_ANTICIPATION=.095;
const LANDING_RECOVERY=.135;
const JUMP_HEIGHT=1.34;
const FIGHTER_SEPARATION=.96;

function beginFighterJump(f,direction){
  const u=f.userData;
  if(u.jumpState!=='grounded'||u.blocking||u.crouching||u.action!=='idle')return false;
  u.jumpState='anticipation';
  u.jumpAnticipationTimer=JUMP_ANTICIPATION;
  u.jumpDirection=direction;
  u.kickOnTakeoff=false;
  u.vy=0;
  u.move=0;
  u.walkSpeed=0;
  return true;
}

function updateFighterVertical(f,dt){
  const u=f.userData;
  if(u.action==='knockdown'){
    // Let the tucked pose open into a back fall just before court contact.
    const t=Math.min(1,u.actionElapsed/(durations.knockdown*.55));
    f.position.y=(1-t)*u.launchHeight+4*t*(1-t)*u.launchPeak;
    f.position.x=clampLane(u.launchStart+u.launchDistance*t*(1.24-.24*t));
    if(t===1&&!u.actionDone){
      u.actionDone=true;
      shake=.045;
      impactSound(false,false);
    }
    return;
  }
  if(u.jumpState==='anticipation'){
    u.jumpAnticipationTimer-=dt;
    if(u.jumpAnticipationTimer<=0){
      // Distance to the rival never changes the jump arc or takeoff speed.
      u.airSpeed=u.jumpDirection*2;
      u.flightElapsed=0;
      u.jumpState='airborne';
      if(u.kickOnTakeoff){
        u.kickOnTakeoff=false;
        setAction(f,'airKick');
      }
      dt=-u.jumpAnticipationTimer;
    }
  }
  if(u.jumpState==='airborne'){
    u.flightElapsed+=dt;
    const t=Math.min(1,u.flightElapsed/durations.jumpRise);
    u.vy=4*JUMP_HEIGHT*(1-2*t)/durations.jumpRise;
    f.position.y=4*JUMP_HEIGHT*t*(1-t);
    // Smooth air control: ease toward the requested direction and decay when released.
    const desiredAir=u.move?u.move*4.35:0;
    u.airSpeed=THREE.MathUtils.damp(u.airSpeed,desiredAir,u.move?8:4,dt);
    f.position.x=clampLane(f.position.x+u.airSpeed*dt);
    if(t===1){
      u.vy=0;
      playTone(82,.065);
      u.jumpState='landing';
      u.landingTimer=LANDING_RECOVERY;
      if(u.action==='airKick'){
        beginPose(f,'idle',0);
        u.cooldown=LANDING_RECOVERY;
      }
    }
  }else if(u.jumpState==='landing'){
    u.landingTimer-=dt;
    if(u.landingTimer<=0)u.jumpState='grounded';
  }
  if(f.position.y<0)f.position.y=0;
}

// The walk clips cover about 1.5 court units per full stride. Accelerate
// into a step, brake quickly when released, and leave jumps under air control.
const WALK_STRIDE=1.54;
function moveFighter(f,dt){
  const u=f.userData, cpu=f===cpuFighter;
  if(u.jumpState!=='grounded'||u.blocking||u.crouching||u.action!=='idle'){
    u.walkSpeed=0;
    return;
  }
  const dx=rivalOf(f).position.x-f.position.x;
  const toward=dx*u.move>0;
  const pace=toward?durations.walkForward:durations.walkBackward;
  const speed=WALK_STRIDE/pace*(cpu&&!room&&difficultyKey!=='hard'?.92:1);
  const limit=toward&&Math.abs(dx)<=FIGHTER_SEPARATION+.002;
  // Do not creep into the rival while grounded; settle to idle at the guard.
  if(limit){u.walkSpeed=0;return;}
  const desired=u.move*speed;
  // Smoother acceleration/deceleration: the damped speed ramps in and out
  // over several frames so starts, stops and direction changes do not snap.
  u.walkSpeed=THREE.MathUtils.damp(u.walkSpeed||0,desired,desired?10:18,dt);
  if(Math.abs(u.walkSpeed)<.035)u.walkSpeed=0;
  const before=f.position.x;
  f.position.x=clampLane(before+u.walkSpeed*dt);
  if(before===f.position.x)u.walkSpeed=0;
}
function localMovement(){
  return movement(movementMask(keys,joystickWantsBlock()));
}
function playerInput(dt,f=playerFighter,input=null){
  if(!f)return;
  if(!input){
    for(const k of movementKeys)if(heldKeys.has(k))keys.add(k);
    input=localMovement();
  }
  const u=f.userData;
  const {left,right,down,jump:up,block}=input;
  if(u.action!=='idle' && u.action!=='airKick'){
    if(rising(u))u.blocking=block;
    u.move=0;
    return;
  }
  u.blocking=block&&u.jumpState==='grounded';
  u.crouching=down&&!u.blocking&&u.jumpState==='grounded';
  let move=0;
  if(left&&!right)move=-1;
  else if(right&&!left)move=1;

  // Holding W/Up keeps jumping: each time the fighter fully lands and the
  // key is still held, start another jump. beginFighterJump only succeeds
  // while grounded, so this never interrupts an in-flight jump.
  if(up && u.jumpState==='grounded' && u.action==='idle' && !u.blocking && !u.crouching){
    beginFighterJump(f,(right?1:0)-(left?1:0));
  }

  if(u.jumpState==='anticipation'&&move)u.jumpDirection=move;
  // Airborne easing is handled centrally in updateFighterVertical.
  const canMove=!u.blocking&&!u.crouching&&u.jumpState!=='anticipation';
  u.move=canMove?move:0;
  moveFighter(f,dt);
}
// Commit to the same three-move strings as the player. A hit interrupts
// queued moves for either fighter. A full meter takes priority over a link.
function cpuAttack(f,first,cfg){
  if(!setAction(f,first)||!chainStarters.has(first)||Math.random()>=cfg.comboChance)return;
  if(first==='lowJab'){
    requestStrike(f,'kick');
    return;
  }
  if(first==='kick'){
    requestStrike(f,'punch');
    requestStrike(f,'kick');
    return;
  }
  requestStrike(f,'cross');
  requestStrike(f,Math.random()<.8?'uppercut':'kick');
}

function cpuAI(dt){
  const f=cpuFighter,u=f.userData,p=playerFighter.userData;
  const dx=playerFighter.position.x-f.position.x;
  const dist=Math.abs(dx),toward=Math.sign(dx);
  const cfg=difficulties[difficultyKey],hard=difficultyKey==='hard';
  const incoming=strikes[p.action]&&!p.actionDone;
  if(u.action!=='idle'){
    u.move=0;
    // Check for a wake-up guard at each level's usual reaction speed.
    if(down(u) && u.actionTime<.65){
      u.aiThink-=dt;
      if(u.aiThink<=0){
        if(rising(u))u.blocking=!!incoming && p.action!=='grab' && (u.blocking||Math.random()<cfg.blockChance);
        u.aiThink=cfg.think;
      }
    }
    return;
  }

  // A charged CPU casts at the first legal opportunity at any distance.
  // Wait out a knockdown, landing or cooldown without spending the meter.
  if(u.meter>=100){
    u.move=0;
    if(!down(p) && u.jumpState==='grounded' && u.cooldown<=0)setAction(f,'super');
    return;
  }
  if(down(p)){
    u.move=difficultyKey!=='easy' && dist>1.15 ? toward : 0;
    u.blocking=false;
    moveFighter(f,dt);
    return;
  }
  u.aiThink-=dt;
  if(u.aiThink<=0 && u.cooldown<=0 && u.jumpState==='grounded'){
    // Hard always punishes this opening. The other levels can hesitate.
    const counter=u.blocking && p.actionDone && strikes[p.action] &&
      (hard || Math.random()<cfg.counterChance);
    u.aiThink=cfg.think*(.75+Math.random()*.5);
    u.move=0;
    u.blocking=false;
    u.crouching=false;
    const reach=u.rigged?2.44:1.6;
    const threat=incoming && dist<=strikes[p.action].reach+(p.travel||0)+.22;
    if(threat && p.action!=='grab' && Math.random()<cfg.blockChance){
      // Cover the extension, then look for a counter in the recovery.
      u.blocking=true;
      u.aiThink=Math.max(.05,p.contactTime-p.actionElapsed+.02);
    }else if(dist>reach){
      u.move=toward;
    }else if(hard && p.blocking && u.rigged){
      if(dist<=strikes.grab.reach)setAction(f,'grab');
      else u.move=toward;
    }else if(hard && u.rigged && p.jumpState==='airborne' && dist<1.5){
      setAction(f,'uppercut');
    }else if(counter && dist<1.7 && u.rigged){
      cpuAttack(f,dist<=1.22?'punch':'forwardPunch',cfg);
    }else if(dist>1.7){
      if(u.rigged && Math.random()<cfg.attackChance*.78)setAction(f,'flyingKick');
      else u.move=toward;
    }else if(!hard && dist>1.15 && Math.random()<.10){
      beginFighterJump(f,toward);
    }else if(Math.random()<cfg.attackChance){
      let action;
      if(!u.rigged)action=dist<=1.2?'punch':'kick';
      else if(p.crouching)action=dist<=1.24?'lowJab':'sweep';
      else if(dist>1.25)action=Math.random()<.7?'forwardPunch':'kick';
      else{
        const roll=Math.random();
        action=roll<.64?'punch':roll<.83?'kick':roll<.93 && dist<=strikes.grab.reach?'grab':'sweep';
      }
      cpuAttack(f,action,cfg);
    }else if(dist>1.25)u.move=toward;
  }
  if(u.jumpState==='anticipation'||(u.jumpState==='grounded'&&dist<1.1))u.move=0;
  moveFighter(f,dt);
}
function animateModel(f,time,dt){
  const u=f.userData,s=activeSuperSequence;
  if(s?.clipAt){
    if(f===s.owner)dt=s.time-s.previous;
    else if(multiHitSupers[s.key]&&['knockdown','getUp'].includes(u.action)){
      // Fit a complete launch and get-up in the recovery. A KO stays down.
      const cues=multiHitSupers[s.key];
      dt=(s.elapsed-s.previousElapsed)*(durations.knockdown+durations.getUp+.085)/(cues.end-cues.climax);
      if(u.health<=0&&u.actionTime<=dt)u.stayDown=true;
    }
    else if(s.speed)dt=s.elapsed-s.previousElapsed;
    else if(u.action==='churaToss')dt=s.time-Math.max(gud.lift,s.previous);
  }
  u.cooldown=Math.max(0,u.cooldown-dt);
  u.hitFlash=Math.max(0,u.hitFlash-dt);
  u.actionElapsed+=dt;
  u.actionTime=Math.max(0,u.actionTime-dt);
  if(!u.actionTime && !u.stayDown && !grapple && !roundTransitionPending && u.action!=='idle' && u.action!=='churaToss'){
    // A tap in the last frame of recovery still gets its turn.
    if(u.queue?.length)setAction(f,u.queue.shift(),true);
    else if(u.action==='swept'||u.action==='knockdown'){
      if(u.rigged)beginPose(f,'getUp',durations.getUp);
      else beginPose(f,'recover',.43);
    }
    else {u.action='idle';u.restartClip=false;}
  }
  if(u.push){
    f.position.x=clampLane(f.position.x+u.push*dt);
    u.push*=Math.exp(-dt*10);
    if(Math.abs(u.push)<.01)u.push=0;
  }
  updateFighterVertical(f,dt);
  u.body.position.y=u.rigged?0:Math.max(0,Math.sin(time*3.3)*.018);
  u.body.rotation.x=0;
  if(u.action==='airKick'){
    // The baked leg stays extended to .245s and retracts at .39s. Pitch
    // around the hips near the apex, then unwind into the landing pose.
    const extension=THREE.MathUtils.smoothstep(u.actionElapsed,0,u.contactTime)
      *(1-THREE.MathUtils.smoothstep(u.actionElapsed,.245,.39));
    const pitch=.34*extension*THREE.MathUtils.smoothstep(f.position.y,.84,JUMP_HEIGHT);
    if(!u.actionDone){
      const gap=Math.max(FIGHTER_SEPARATION,Math.abs(rivalOf(f).position.x-f.position.x));
      u.stepBack=Math.max(0,1.24-gap);
    }
    u.body.rotation.x=pitch;
    u.body.position.z=-1.1*Math.sin(pitch)-extension*u.stepBack;
  }else if(u.stepBack && (u.action==='kick'||u.action==='sweep')){
    // Shift the weight onto the rear foot for a close-range roundhouse.
    const phase=u.actionElapsed/u.contactTime;
    u.body.position.z=-u.stepBack*Math.sin(Math.min(2,phase)*Math.PI/2)**2;
  }else{
    u.body.position.z=THREE.MathUtils.damp(u.body.position.z,0,18,dt);
  }
  const low=!u.rigged&&u.crouching;
  u.body.scale.y=THREE.MathUtils.damp(u.body.scale.y,low?.76:1,20,dt);
  const controller=u.mixer.animationController;
  const forwardSign=Math.sign(Math.sin(f.rotation.y))||1;
  let name='idleCombat', blend=.15;
  if(u.action==='victory'&&u.jumpState!=='grounded'){
    name=u.jumpState==='airborne'?'jumpRise':'landing';
    blend=.09;
  }else if(u.action==='hit'){
    name=u.jumpState==='airborne'?'airborneHit':'hitReaction';blend=.046;
  }else if(u.action==='recover'){
    // Roll into a crouch before returning to the standing guard.
    name=u.actionTime>.16?'crouching':'idleCombat';blend=name==='crouching'?.25:.16;
  }else if(u.action!=='idle'){
    name=attackClip(u,u.action);
    blend=(u.action==='defeat'||u.action==='sweep')?.12:.085;
    if(grapple&&(grapple.link||grapple.landings>0))blend=0;
  }else if(u.jumpState==='anticipation'){name='jumpAnticipation';blend=.075;}
  else if(u.jumpState==='landing'){name='landing';blend=.09;}
  else if(u.jumpState==='airborne'){name='jumpRise';blend=.085;}
  else if(u.blocking){name='blocking';blend=.08;}
  else if(u.crouching){name='crouching';blend=.22;}
  else if(u.walkSpeed){
    name=u.walkSpeed*forwardSign>0?'walkForward':'walkBackward';
    blend=.19;
  }
  if(u.rigged && !grapple && !u.stayDown){
    u.body.scale.x=forwardSign;
  }
  controller.play(name,blend,u.restartClip,u.action);
  if(s?.key==='jhatka'&&name==='hitReaction'&&s.elapsed<jhatka.fire){
    // The coiled leads hold the recoil until the first electrical tick.
    u.mixer.currentAction.time=Math.min(u.mixer.currentAction.time,u.mixer.currentAction.getClip().duration*.38);
  }
  if(name==='jumpRise'&&u.rigged){
    const jump=u.mixer.currentAction;
    jump.time=Math.max(0,u.flightElapsed-dt)*jump.getClip().duration/durations.jumpRise;
    jump.setEffectiveTimeScale(jump.getClip().duration/durations.jumpRise);
  }
  if(name==='walkForward'||name==='walkBackward'){
    const step=u.mixer.currentAction;
    step.setEffectiveTimeScale(step.getClip().duration*Math.abs(u.walkSpeed)/WALK_STRIDE);
  }
  u.restartClip=false;
  controller.blend?.(dt);
  u.mixer.update(dt);
  plantFeet(f);
  u.materials?.forEach(m=>{
    if(m.emissive){m.emissive.setHex(0xff5326);m.emissiveIntensity=u.hitFlash*1.8;}
  });
  u.shadow.position.y=.021-f.position.y;
  u.shadow.material.opacity=Math.max(.1,.56-f.position.y*.17);
  u.shadow.scale.set(.95,1.88,1);
}
function scheduleRoundTransition(){
  if(room)return; // Online rounds can advance only on the host's shared steps.
  clearTimeout(roundTransitionTimer);
  roundTransitionTimer=window.setTimeout(()=>{
    roundTransitionTimer=null;
    if(!roundTransitionPending||gameState!=='fight'||!playerFighter||!cpuFighter||paused)return;
    roundTransitionPending=false;
    roundTimer=0;
    if(matchOver)finishMatch();
    else advanceRound();
  },Math.max(0,roundTimer)*1000);
}
function endRound(winner,timeout=false){
  if(roundTimer>0||matchOver)return;
  roundTimer=2.72;
  resetTouchInput();
  keys.clear();
  grapple=null;
  if(winner==='player')roundPlayer++;else roundCpu++;
  disposeSuperSequence();
  const winningFighter=winner==='player'?playerFighter:cpuFighter;
  const losingFighter=winner==='player'?cpuFighter:playerFighter;
  for(const f of [winningFighter,losingFighter]){
    Object.assign(f.userData,{queue:[],punchUntil:0,move:0,walkSpeed:0,blocking:false,crouching:false,cooldown:0,push:0,airSpeed:0});
  }
  beginPose(winningFighter,'victory',durations.victory);
  if(['knockdown','swept'].includes(losingFighter.userData.action))losingFighter.userData.stayDown=true;
  else if(!losingFighter.userData.stayDown){
    beginPose(losingFighter,'defeat',durations.defeat);
  }
  updateHUD();
  round.finish(winningFighter.userData.profile.name,timeout);
  audience?.setWinner(winningFighter.userData.profile);
  if(timeout)playTone(winner==='player'?520:130,.3,'sawtooth');
  if(roundPlayer>=2||roundCpu>=2){
    matchOver=true;
    roundTimer+=verdictTime;
    $('pause-button').disabled=true;
  }

  // Resolve every round using both the animation-frame countdown and a
  // wall-clock fallback. Rendering pressure must not strand the match in
  // ROUND 1 when multiple WebGL tests are running in parallel.
  roundTransitionPending=true;
  scheduleRoundTransition();
}
function advanceRound(){
  if(roundTransitionTimer!==null){clearTimeout(roundTransitionTimer);roundTransitionTimer=null;}
  roundTransitionPending=false;
  roundTimer=0;
  roundNumber++;
  keys.clear();
  round.reset(roundNumber);
  playerFighter.userData.health=100;
  cpuFighter.userData.health=100;
  playerFighter.userData.meter=50;
  cpuFighter.userData.meter=50;
  playerFighter.position.set(-2.45,0,.12);
  cpuFighter.position.set(2.45,0,-.12);
  updateFighterFacing(playerFighter,cpuFighter,0,true);
  updateFighterFacing(cpuFighter,playerFighter,0,true);
  for(const f of [playerFighter,cpuFighter]){
    const u=f.userData;
    Object.assign(u,{stayDown:false,walkSpeed:0,queue:[],punchUntil:0,push:0,hitFlash:0,aiThink:difficulties[difficultyKey].opener,cooldown:0});
    u.action='idle';
    u.actionTime=0;
    u.actionElapsed=0;
    u.vy=0;
    u.jumpState='grounded';
    u.jumpAnticipationTimer=0;
    u.landingTimer=0;
    u.blocking=false;
    u.crouching=false;
    u.move=0;
    u.mixer.animationController.play('idleCombat',0);
  }
  disposeSuperSequence();
  audience?.clearWinner();
  updateCamera(0,true);
  updateHUD();
}
function finishMatch(){
  if(!matchOver||!playerFighter||!cpuFighter)return;
  window.CG?.gameplayStop?.();
  if(!el.result.classList.contains('hidden'))return;
  disposeSuperSequence();
  if(roundTransitionTimer!==null){clearTimeout(roundTransitionTimer);roundTransitionTimer=null;}
  roundTransitionPending=false;
  roundTimer=0;
  el.hud.classList.add('hidden');
  el.touch.classList.add('hidden');
  el.banner.classList.add('hidden');
  const p1Won=roundPlayer>roundCpu;
  const won=room&&!room.host?!p1Won:p1Won;
  const champion=p1Won?selectedPlayer:selectedCpu;
  if(room)room.phase='results';
  // Tell the guest to finish too: flush the final steps first so its replay
  // reaches matchOver, then the guest drains its buffer and closes the match.
  if(room?.host){
    room.duel?.flush?.();
    room.transport.send({type:'over',match:room.match});
  }
  const sweep=roundPlayer+roundCpu===2;
  const seconds=Math.ceil(round.seconds);
  const knockout=Math.min(playerFighter.userData.health,cpuFighter.userData.health)<=0;
  el.result.dataset.outcome=won?'win':'loss';
  $('result-date').textContent=new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $('result-title').textContent=won?'YOU WIN!':'YOU LOSE';
  $('result-portrait').src=champion.portrait;
  $('result-headline').textContent=champion.name+(sweep?' SWEEPS THE COURT!':' WINS THE DECIDER!');
  $('result-kicker').textContent=round.tiebreak?'Sudden death':knockout?'Knockout':'Time up';
  $('result-subtitle').textContent=round.tiebreak?'The first hit in overtime settled the match.':
    knockout?`The final blow landed with ${seconds} second${seconds===1?'':'s'} left on the clock.`:
    'A lead on health at the bell decided the match.';
  $('result-player-score').textContent=roundPlayer;
  $('result-cpu-score').textContent=roundCpu;
  $('result-player-name').textContent=selectedPlayer.name;
  $('result-cpu-name').textContent=selectedCpu.name;
  $('result-player-label').textContent=room?(room.host?'P1 · You':'P1'):'1P';
  $('result-cpu-label').textContent=room?(room.host?'P2':'P2 · You'):'CPU · '+difficultyKey;
  el.result.classList.remove('hidden');
  $('rematch-button').focus({preventScroll:true});
  renderRequested=true;
}
function localTap(action){
  if(inputLocked())return;
  if(room)room.duel.input(movementMask(keys,joystickWantsBlock()),action);
  else handlePlayerAttackInput(playerFighter,action);
}

function simulateDuel(dt,p1,p2,taps){
  if(room?.phase!=='fight'||paused)return;
  for(const [action,mask,side] of taps){
    if(inputLocked()||grapple)break;
    const f=side?cpuFighter:playerFighter, input=movement(mask);
    if(action==='jump')beginFighterJump(f,Number(input.right)-Number(input.left));
    else handlePlayerAttackInput(f,action,input);
  }
  const freeze=Math.min(hitStop,dt);
  hitStop-=freeze;
  dt-=freeze;
  if(!dt)return;
  gameTime+=dt;
  updateEffects(dt);
  updateGame(dt,gameTime,p1,p2);
}
function updateGame(dt,time,p1=null,p2=null){
  if(gameState!=='fight'||!playerFighter||!cpuFighter)return;
  if(paused)return;
  round.tick(dt);
  if(roundTimer>0){
    // Continue skeletal one-shots during the short round-result hold.
    animateModel(playerFighter,time,dt);
    animateModel(cpuFighter,time,dt);
    if(matchOver && roundTimer>verdictTime && roundTimer-dt<=verdictTime){
      const won=room&&!room.host?roundCpu>roundPlayer:roundPlayer>roundCpu;
      round.announce(won?'YOU WIN!':'YOU LOSE',won?'win':'loss',verdictTime-.05);
    }
    roundTimer=Math.max(0,roundTimer-dt);
    if(roundTimer<=0){
      if(matchOver)finishMatch();
      else advanceRound();
    }
    return;
  }
  if(matchOver){finishMatch();return;}

  if(round.intro>0){
    animateModel(playerFighter,time,dt);
    animateModel(cpuFighter,time,dt);
    return;
  }
  if(!grapple&&!activeSuperSequence){
    playerInput(dt,playerFighter,p1);
    if(p2)playerInput(dt,cpuFighter,p2);
    else cpuAI(dt);
  }
  if(activeSuperSequence?.clipAt)prepareSignature(activeSuperSequence,dt);
  animateModel(playerFighter,time,dt);
  animateModel(cpuFighter,time,dt);

  if(grapple)advanceThrow();
  else {
    if(activeSuperSequence){
      advanceAttack(activeSuperSequence.owner);
      updateSuperSequence(dt);
    }else{
      advanceAttack(playerFighter);
      advanceAttack(cpuFighter);
    }
  }
  if(grapple)return;
  // Keep the takeoff side through landing. A jumping fighter stops at the
  // rival's guard without pushing a stationary opponent across the court.
  const dx=cpuFighter.position.x-playerFighter.position.x;
  if(Math.abs(dx)<FIGHTER_SEPARATION){
    const playerJumping=playerFighter.userData.jumpState!=='grounded';
    const cpuJumping=cpuFighter.userData.jumpState!=='grounded';
    const push=(Math.sign(dx)||1)*(FIGHTER_SEPARATION-Math.abs(dx));
    const share=playerJumping===cpuJumping ? .5 : Number(playerJumping);
    playerFighter.position.x-=push*share;
    cpuFighter.position.x+=push*(1-share);
  }
  playerFighter.position.x=THREE.MathUtils.clamp(playerFighter.position.x,-5.75,5.75);
  cpuFighter.position.x=THREE.MathUtils.clamp(cpuFighter.position.x,-5.75,5.75);
  updateFighterFacing(playerFighter,cpuFighter,dt);
  updateFighterFacing(cpuFighter,playerFighter,dt);
  if(!activeSuperSequence){
    const p=playerFighter.userData.health,c=cpuFighter.userData.health;
    if(p<=0)endRound('cpu');
    else if(c<=0)endRound('player');
    else {
      const winner=round.countdown(dt,p,c);
      if(winner)endRound(winner,true);
    }
  }
  updateHUD();
}
function updateCamera(dt,snap=false){
  if(gameState!=='fight'||!playerFighter||!cpuFighter)return;
  // A fallen fighter's head and outstretched arms extend past their root.
  const extent=actor=>{
    const u=actor.userData;
    if(u.action==='churaToss'){
      const fall=THREE.MathUtils.smoothstep(u.actionElapsed+gud.lift,gud.contact,gud.floor);
      return actor.position.x+Math.sign(actor.position.x-rivalOf(actor).position.x)*fall*1.04;
    }
    if(!['knockdown','swept','getUp','defeat'].includes(u.action))return actor.position.x;
    const prone=u.action==='getUp'
      ?1-THREE.MathUtils.smoothstep(u.actionElapsed,0,.48*durations.getUp/.67)
      :u.action==='knockdown'
        ?THREE.MathUtils.smoothstep(u.actionElapsed,.22*durations.knockdown/1.2,.68*durations.knockdown/1.2)
        :THREE.MathUtils.smoothstep(u.actionElapsed,.22,.68);
    return actor.position.x+Math.sign(actor.position.x-rivalOf(actor).position.x)*prone*1.04;
  };
  const left=extent(playerFighter),right=extent(cpuFighter);
  const mid=(left+right)*.5;
  const spread=Math.abs(left-right);
  let jump=0;
  for(const f of [playerFighter,cpuFighter]){
    const u=f.userData;
    let j=0;
    if(u.action==='knockdown') j=Math.max(0,f.position.y-.57);
    else if(u.jumpState==='airborne') j=f.position.y*(u.action==='airKick'?.9:.8);
    if(j>jump)jump=j;
  }
  const s=activeSuperSequence;
  const wide=Math.max((spread+2.22)/camera.aspect,3.35+spread*.165+jump*1.08);
  const shot=s?.frameCamera&&(!reducedMotion.matches||s.key==='gud-meteor'||multiHitSupers[s.key])
    ?s.frameCamera(camera.aspect,mid,wide):null;
  const focus=shot?.focus??grapple?.mid??mid;
  const span=shot?.span??wide;
  const lift=shot?.lift??0;
  const depth=shot?.depth??0;
  const targetZ=depth+span/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
  const ease=(v,target,speed)=>snap||shot?.cut?target:THREE.MathUtils.damp(v,target,speed,dt);
  const framing=multiHitSupers[s?.key]&&!reducedMotion.matches;
  camera.position.z=Math.max(targetZ-.28,ease(camera.position.z,targetZ,framing?11:4.3));
  updateCameraFog();
  camera.position.x=ease(camera.position.x,focus,framing?20:shot?13:7.6);
  const kick=reducedMotion.matches?0:shake;
  const x=camera.position.x+(shot?.orbit||0)+kick*Math.sin(gameTime*117);
  const air=s?.key==='campus'&&s.elapsed<campus.climax?0:jump;
  const y=1.12+lift+air*.55+kick*Math.cos(gameTime*83);
  camera.position.y=1.53+lift*.65+air*.56-(shot?.low??0);
  if(shot?.azimuth){
    const radius=targetZ-depth;
    camera.position.x=focus+Math.sin(shot.azimuth)*radius;
    camera.position.z=depth+Math.cos(shot.azimuth)*radius;
    camera.lookAt(focus,y,depth);
  }else camera.lookAt(x,y,depth);
  s?.afterCamera?.(camera);
  shake*=Math.exp(-15*dt);
}
let renderRequested=true,shadowFrame=0,renderQuality=1,lastPreview=0;
let sampleTime=0,sampleFrames=0,fastWindows=0;
const defaultBloom=(!navigator.webdriver||new URLSearchParams(location.search).has('bloom'))&&!!composer;
let bloomEnabled=false;
let audienceFrozen=false;
let lastFrame=0,fpsFrames=0,fpsTime=0,fpsLabel='60 FPS';
function markMaterialsDirty(){
  scene.traverse(node=>{
    const materials=Array.isArray(node.material)?node.material:node.material?[node.material]:[];
    for(const material of materials)material.needsUpdate=true;
  });
}
function updateFpsCounter(){
  const node=$('fps-counter');
  if(!node)return;
  node.classList.toggle('hidden',!settings.showFps);
  if(settings.showFps)node.textContent=fpsLabel+' · '+QUALITY_PRESETS[quality].label+(fpsCap===30?' · 30 cap':'');
}
function applyRenderQuality(){
  renderer.setPixelRatio(displayScale()*renderQuality);
  composer?.setPixelRatio(renderer.getPixelRatio());
  renderRequested=true;
}
function applyGraphics(){
  const q=QUALITY_PRESETS[quality];
  for(const name of Object.keys(QUALITY_PRESETS))document.body.classList.toggle('quality-'+name,name===quality);
  const shadows=!!q.shadows&&!softwareGraphics;
  if(renderer.shadowMap.enabled!==shadows){renderer.shadowMap.enabled=shadows;markMaterialsDirty();}
  if(keyLight.castShadow!==shadows){keyLight.castShadow=shadows;markMaterialsDirty();}
  if(keyLight.shadow.mapSize.x!==q.shadowSize){
    keyLight.shadow.mapSize.setScalar(q.shadowSize);
    if(keyLight.shadow.map){keyLight.shadow.map.dispose();keyLight.shadow.map=null;}
    renderer.shadowMap.needsUpdate=true;
  }
  fillLight.visible=rimLight.visible=!!q.lights;
  bloomEnabled=!!q.bloom&&defaultBloom;
  fpsCap=settings.fpsCap;
  audienceFrozen=false;
  renderQuality=1;sampleTime=sampleFrames=fastWindows=0;
  applyRenderQuality();
  updateFpsCounter();
  if(uiReady){syncSettingsUI();syncTouchUI();}
  renderRequested=true;
}
function saveSettings(){
  try{localStorage.setItem(SETTINGS_KEY,JSON.stringify({quality,fpsCap:settings.fpsCap,showFps:settings.showFps,touch:settings.touch}));}catch{}
}
// Average sustained load, including alternating expensive and cheap frames.
// Never change the simulation timestep or the size of the HTML controls.
function adaptGraphics(dt){
  if(dt<=0||dt>.1)return;
  sampleTime+=dt;
  if(++sampleFrames<30)return;
  const avg=sampleTime/sampleFrames;
  sampleTime=sampleFrames=0;
  // Compare against the active frame budget so a 30 FPS cap is not seen as lag.
  const budget=1/Math.max(30,fpsCap||60);
  fastWindows=avg<budget*1.1?fastWindows+1:0;
  if(avg>budget*1.28){
    if(bloomEnabled){bloomEnabled=false;return;}
    if(renderQuality<=.7)return;
    renderQuality=renderQuality===1?.85:.7;
  }else if(fastWindows>=6&&renderQuality<1){
    renderQuality=renderQuality===.7?.85:1;
    fastWindows=0;
  }else return;
  applyRenderQuality();
}
function frame(t){
  requestAnimationFrame(frame);
  // Background tabs do not simulate or draw. Online pings keep their own timer.
  if(document.hidden){lastTime=t;lastFrame=t;return;}
  // Optional frame cap: whole frames are skipped, then the next processed frame
  // catches up with the real elapsed time so match speed never changes.
  if(fpsCap>0&&lastFrame&&t-lastFrame<1000/fpsCap-1.5)return;
  if(!lastFrame)lastFrame=t-1000/(fpsCap||60);
  lastFrame=t;
  const time=t/1000, rawDt=(t-lastTime)/1000;
  // Clamp long spikes but allow several fixed substeps below so very slow
  // devices advance in real time instead of drifting into slow motion.
  const dt=Math.min(.05,rawDt||.016);
  lastTime=t;
  const live=gameState==='fight'&&!paused&&el.result.classList.contains('hidden');
  if(live){
    if(room){
      if(!inputLocked())for(const k of movementKeys)if(heldKeys.has(k))keys.add(k);
      room.duel.input(inputLocked()?0:movementMask(keys,joystickWantsBlock()));
      room.duel.advance(dt);
    }else{
      const freeze=Math.min(hitStop,dt);
      hitStop-=freeze;
      // Substep dropped frames so limbs cannot skip over a contact pose.
      let remaining=dt-freeze;
      while(remaining>1e-6 && !hitStop){
        const step=Math.min(remaining,1/30);
        gameTime+=step;
        updateEffects(step);
        updateGame(step,time);
        remaining-=step;
      }
    }
    updateCamera(dt);
    const q=QUALITY_PRESETS[quality];
    if(q.lights)updateStageAmbient(time);
    // High animates the crowd often, Balanced less, Power Saver freezes it.
    if(stageGroup.visible){
      if(q.crowdEvery>0){if(shadowFrame%q.crowdEvery===0)audience?.update(time,reducedMotion.matches);}
      else if(!audienceFrozen){audience?.update(time,true);audienceFrozen=true;}
    }
    // Sample the real frame interval for adaptive resolution and the FPS readout.
    fpsFrames++;fpsTime+=rawDt;
    if(fpsTime>=.5){
      fpsLabel=Math.round(fpsFrames/fpsTime)+' FPS';
      fpsFrames=0;fpsTime=0;
      if(settings.showFps)updateFpsCounter();
    }
    if(rawDt<.1)adaptGraphics(rawDt);
  }
  // Render continuously only during live combat. Menu and loading screens keep
  // the last scene frame, so their CPU/GPU time goes to asset loading instead.
  if(gameState!=='fight' && !matchStarting && !reducedMotion.matches && !softwareGraphics &&
     !el.notice.open && !el.rotate.open && !el.onlineLobby.open && !el.settings?.open &&
     el.help.classList.contains('hidden') &&
     (quality==='high'||time-lastPreview>=(quality==='balanced'?.032:.066))){
    const previewDt=Math.min(.08,time-lastPreview);
    lastPreview=time;
    for(const actor of Object.values(previews)){
      if(!actor?.visible)continue;
      actor.userData.mixer.update(previewDt*.83);
      plantFeet(actor);
      renderRequested=true;
    }
  }
  // Software WebGL is a fallback only; keep the simulation at full speed but
  // rasterise occasionally so the canvas does not stall the main thread.
  const renderThisFrame=!softwareGraphics||shadowFrame%30===0;
  if((live||renderRequested)&&renderThisFrame){
    shadowFrame++;
    if(QUALITY_PRESETS[quality].shadows&&(shadowFrame&1)===0)renderer.shadowMap.needsUpdate=true;
    if(bloomEnabled&&composer)composer.render();else renderer.render(scene,camera);
    renderRequested=false;
  }else if(live||renderRequested){
    shadowFrame++;
  }
}
applyGraphics();
requestAnimationFrame(frame);

function setPause(value,fromPeer=false){
  if(activeSuperSequence||matchOver||gameState!=='fight')return;
  if(room){
    // Flush unsent steps before the pause message so the guest replays them
    // after resume and never misses a step.
    if(value&&room.host)room.duel?.flush?.();
    if(room.host||!fromPeer)room.transport.send({type:'pause',match:room.match,value});
    if(!room.host&&!fromPeer)return;
    if(value)room.duel?.pauseClear?.();
    if(!value&&!el.help.classList.contains('hidden')){
      resumeAfterHelp=false;closeHelp();
    }
  }
  if(value){
    resetTouchInput();
    stopAnnouncement();
    $('pause-round').textContent=round.title;
    $('pause-mode').textContent=room?'Online':difficultyKey;
  }
  if(value&&roundTransitionTimer!==null){clearTimeout(roundTransitionTimer);roundTransitionTimer=null;}
  paused=value;
  if(value)window.CG?.gameplayStop?.();else window.CG?.gameplayStart?.();
  el.pause.classList.toggle('hidden',!value);
  el.hud.inert=value;
  el.touch.inert=value;
  if(value)$('resume-button').focus({preventScroll:true});
  keys.clear();
  if(!value&&roundTransitionPending&&roundTransitionTimer===null)scheduleRoundTransition();
}
let resumeAfterHelp=false;
function openHelp(){
  if(activeSuperSequence||gameState==='fight'&&matchOver)return;
  if(!el.help.classList.contains('hidden'))return;
  resumeAfterHelp=gameState==='fight'&&!paused&&!matchOver;
  if(resumeAfterHelp)setPause(true);
  el.pause.inert=true;
  el.help.classList.remove('hidden');
  el.help.querySelector('.help-card').scrollTop=0;
  $('close-help').focus({preventScroll:true});
}
function closeHelp(){
  el.help.classList.add('hidden');
  el.pause.inert=false;
  if(resumeAfterHelp)setPause(false);
  else if(paused)$('pause-help').focus({preventScroll:true});
  resumeAfterHelp=false;
}
document.querySelectorAll('[data-picker]').forEach(b=>b.addEventListener('click',()=>setPicker(b.dataset.picker)));
$('start-button').addEventListener('click',()=>{renderRoster();renderOptions();showScreen('select')});
$('how-button').addEventListener('click',openHelp);$('select-help').addEventListener('click',openHelp);$('close-help').addEventListener('click',closeHelp);
$('back-start').addEventListener('click',()=>room?leaveRoom():showScreen('start'));
el.fightButton.addEventListener('click',()=>{if(!room)startMatch()});
el.friendButton.addEventListener('click',openOnlineLobby);
el.createRoomButton.addEventListener('click',()=>connectRoom(true));
el.joinNowButton.addEventListener('click',()=>connectRoom(false));
el.roomInput.addEventListener('keydown',e=>{if(e.key==='Enter')connectRoom(false)});
el.backLobbyButton.addEventListener('click',()=>leaveRoom());
el.onlineLobby.addEventListener('cancel',e=>{e.preventDefault();leaveRoom()});
el.copyCodeButton.addEventListener('click',async()=>{
  if(!room)return;
  const text = (typeof window.CG?.getInviteLink === 'function' ? window.CG.getInviteLink(room.code) : null) || room.code;
  try{
    await navigator.clipboard.writeText(text);
    el.waitingText.textContent='Code copied! Waiting for your friend…';
  }catch{el.waitingText.textContent='Share the code above with your friend.'}
});
el.shareWhatsappButton.addEventListener('click',()=>{
  if(!room)return;
  const inviteLink = (typeof window.CG?.getInviteLink === 'function') ? window.CG.getInviteLink(room.code) : null;
  const base=androidApp?document.querySelector('link[rel=canonical]').href:location.origin+location.pathname;
  const url=inviteLink || (base+'?room='+room.code);
  const text=encodeURIComponent('Join my Scottish Showdown room! Code: '+room.code+' '+url);
  if(androidApp)location.href='https://wa.me/?text='+text;
  else window.open('https://wa.me/?text='+text,'_blank','noopener');
});
el.readyButton.addEventListener('click',toggleReady);
document.querySelectorAll('[data-difficulty]').forEach(b=>b.addEventListener('click',()=>{difficultyKey=b.dataset.difficulty;renderOptions()}));
$('pause-button').addEventListener('click',()=>setPause(true));$('resume-button').addEventListener('click',()=>setPause(false));
$('pause-help').addEventListener('click',openHelp);
$('pause-settings')?.addEventListener('click',openSettings);
$('sound-button').addEventListener('click',({currentTarget:button})=>{
  soundEnabled=!soundEnabled;
  button.setAttribute('aria-pressed',String(soundEnabled));
  button.querySelector('b').textContent=soundEnabled?'On':'Off';
  if(soundEnabled&&audioCtx?.state==='suspended')audioCtx.resume().catch(()=>{});
});
window.addEventListener('cg-mute',({detail})=>{
  const muted=!!detail?.muted;
  if(soundEnabled === !muted)return;
  soundEnabled=!muted;
  const button=$('sound-button');
  if(button){button.setAttribute('aria-pressed',String(soundEnabled));const b=button.querySelector('b');if(b)b.textContent=soundEnabled?'On':'Off';}
});
$('graphics-button').addEventListener('click',()=>{
  // Quick switch between full and smooth. Power Saver lives in Settings.
  quality=quality==='high'?'balanced':'high';
  settings.quality=quality;
  settings.fpsCap=quality==='saver'?30:60;
  saveSettings();
  applyGraphics();
});
$('quit-button').addEventListener('click',()=>returnToRoster());
$('rematch-button').addEventListener('click',()=>{
  if(room)returnToRoster(true);
  else {el.result.classList.add('hidden');startMatch()}
});
$('result-select-button').addEventListener('click',()=>returnToRoster());
// Start jumps on the press edge so a short tap between two frames is
// still a jump. Direction can change during the preparation crouch.
function holdKey(key){
  if(inputLocked()||keys.has(key))return;
  keys.add(key);
  if(!grapple&&(key==='w'||key==='arrowup')){
    const direction=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
    if(room)localTap('jump');else beginFighterJump(playerFighter,direction);
  }
}
const keyAliases={' ':'space'};
window.addEventListener('keydown',e=>{
  if(el.rotate.open||el.notice.open||el.onlineLobby.open)return;
  const k=keyAliases[e.key]||e.key.toLowerCase();
  if(k==='space'&&e.target.closest?.('.overlay button, #select-screen button'))return;
  if(room&&gameState==='select'&&el.help.classList.contains('hidden')){
    if(room.phase!=='picking')return;
    if(k==='escape'){leaveRoom();return;}
    if(k.startsWith('arrow')){
      e.preventDefault();
      cycleFighter(room.host?'player':'cpu',k==='arrowleft'||k==='arrowup'?-1:1);
      return;
    }
    if(k==='enter'){
      if(e.target.tagName!=='BUTTON'||e.target.matches('.roster-card')){
        e.preventDefault();
        if(!e.repeat)toggleReady();
      }
      return;
    }
    if(k==='?'||k==='/')openHelp();
    return;
  }
  if(['arrowleft','arrowright','arrowup','arrowdown',' '].includes(e.key.toLowerCase()))e.preventDefault();
  // Remember holds from menus, loading and round intros so a direction held
  // before FIGHT moves at once. New presses during a super or pause stay ignored.
  if(movementKeys.has(k)&&!activeSuperSequence&&!(gameState==='fight'&&paused))heldKeys.add(k);
  if(matchStarting||activeSuperSequence)return;
  if(e.key==='Escape'){
    if(!el.help.classList.contains('hidden'))closeHelp();else if(gameState==='fight'&&!matchOver)setPause(!paused);return;
  }
  if(!el.help.classList.contains('hidden'))return;
  if(k==='enter' && e.target.tagName==='BUTTON' && !e.target.matches('.roster-card, .option-button'))return;
  if(k==='enter'&&gameState==='select')e.preventDefault();
  if(k==='enter'&&gameState==='start'&&!e.repeat){$('start-button').click();return;}
  if(k==='?'||k==='/'){openHelp();return}
  if(gameState==='select'){
    if(k==='arrowleft'||k==='arrowright'){
      cycleFighter('player',k==='arrowright'?1:-1);return;
    }
    if(k==='arrowup'||k==='arrowdown'){
      cycleFighter('cpu',k==='arrowdown'?1:-1);return;
    }
    if(['1','2','3'].includes(k)){difficultyKey=({1:'easy',2:'normal',3:'hard'})[k];renderOptions();return;}
    if(k==='enter'){ startMatch(); return; }
    return;
  }
  if(inputLocked())return;
  if(!keys.has(k)&&!e.repeat){
    if(k==='j')localTap('punch');
    if(k==='k')localTap('kick');
    if(k==='i')localTap('grab');
    if(k==='l'||k==='space')localTap('super');
  }
  if(!e.repeat)holdKey(k);
});
window.addEventListener('keyup',e=>{const k=keyAliases[e.key]||e.key.toLowerCase();heldKeys.delete(k);keys.delete(k)});
function clearInput(){resetTouchInput();heldKeys.clear();keys.clear();room?.duel?.input(0);}
el.rotate.addEventListener('toggle',()=>{
  if(!el.rotate.open)return;
  clearInput();
  if(!paused)setPause(true);
});
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)clearInput();
  else{lastTime=performance.now();lastFrame=0;}
});
// Mobile controls: momentary directional keys and action buttons.
document.querySelectorAll('.touch-movement [data-key]').forEach(btn=>{
  const key=btn.dataset.key.toLowerCase();const down=e=>{e.preventDefault();if(movementKeys.has(key)&&!activeSuperSequence&&!(gameState==='fight'&&paused))heldKeys.add(key);holdKey(key)};const up=e=>{e.preventDefault();heldKeys.delete(key);keys.delete(key)};
  btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('pointerleave',up);
});
// The stick owns just one pointer. A second thumb can strike or queue
// a follow-up without releasing or stealing the direction.
const joystickPad=$('touch-joystick');
const joystickKnob=joystickPad.querySelector('.joystick-knob');
const actionPointers=new Map();
function joystickWantsBlock(){
  if(joystick.x===0||joystick.y<0)return false;
  const self=room&&!room.host?cpuFighter:playerFighter;
  if(!self||!rivalOf(self))return false;
  const away=joystick.x*(rivalOf(self).position.x-self.position.x)<0;
  const rival=rivalOf(self).userData;
  // Backpedal on open ground, guard through an attack, or hold down-back.
  return away && (joystick.y>0 || !!strikes[rival.action] || rival.meter>=100);
}

function setStickAxes(x,y){
  if(joystick.x===x&&joystick.y===y)return;
  const oldX=joystick.x,oldY=joystick.y;
  joystick.x=x;
  joystick.y=y;
  // Use the same move resolver as the keyboard, including diagonal takeoffs.
  if(oldX!==x){
    if(oldX)keys.delete(oldX<0?'a':'d');
    if(x)holdKey(x<0?'a':'d');
  }
  if(oldY!==y){
    if(oldY)keys.delete(oldY<0?'w':'s');
    if(y)holdKey(y<0?'w':'s');
  }
}
function moveStick(e){
  const {cx,cy,radius}=joystick;
  let x=(e.clientX-cx)/radius,y=(e.clientY-cy)/radius;
  const length=Math.hypot(x,y);
  if(length>1){x/=length;y/=length;}
  const travel=radius*.55;
  joystickKnob.style.transform='translate(-50%,-50%) translate3d('+x*travel+'px,'+y*travel+'px,0)';
  // Eight sectors with a radial dead zone. Slight vertical drift while
  // walking must not trigger a jump or crouch.
  if(length<.23){setStickAxes(0,0);return;}
  const dx=Math.abs(x),dy=Math.abs(y);
  setStickAxes(dx>dy*.43?Math.sign(x):0,dy>dx*.48?Math.sign(y):0);
}
function resetJoystick(){
  const id=joystick.pointerId;
  if(id===null)return;
  joystick.pointerId=null;
  setStickAxes(0,0);
  joystickKnob.style.transform='';
  joystickPad.classList.remove('active');
  if(joystickPad.hasPointerCapture(id))joystickPad.releasePointerCapture(id);
}
function resetTouchInput(){
  resetJoystick();
  for(const button of actionPointers.values())button.classList.remove('pressed');
  actionPointers.clear();
}
// The same joystick drives the Android app and every touch browser.
joystickPad.addEventListener('pointerdown',e=>{
  if(e.button!==0||joystick.pointerId!==null||inputLocked())return;
  e.preventDefault();
  // Read geometry once per drag, never during the pointermove hot path.
  const rect=joystickPad.getBoundingClientRect();
  joystick.cx=rect.left+rect.width/2;
  joystick.cy=rect.top+rect.height/2;
  joystick.radius=rect.width/2;
  joystick.pointerId=e.pointerId;
  joystickPad.classList.add('active');
  try{joystickPad.setPointerCapture(e.pointerId);}catch{}
  moveStick(e);
});
joystickPad.addEventListener('pointermove',e=>{
  if(e.pointerId===joystick.pointerId)moveStick(e);
});

function endTouch(e){
  if(e.pointerId===joystick.pointerId)resetJoystick();
  const button=actionPointers.get(e.pointerId);
  if(button){
    actionPointers.delete(e.pointerId);
    button.classList.remove('pressed');
  }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,endTouch);
for(const button of el.touch.querySelectorAll('[data-action]')){
  const activate=()=>localTap(button.dataset.action);
  button.addEventListener('pointerdown',e=>{
    if(e.button!==0||inputLocked())return;
    e.preventDefault();
    button.classList.add('pressed');
    actionPointers.set(e.pointerId,button);
    activate();
  });
  // Keyboard and accessibility activations have no pointerdown.
  button.addEventListener('click',e=>{if(e.detail===0)activate();});
}
el.touch.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('resize',()=>{
  resetTouchInput();
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth,window.innerHeight,false);
  applyRenderQuality();
  composer?.setSize(window.innerWidth,window.innerHeight);
  positionPreviews();
});

// Title, character select and Recess all open the same device-specific guide.
// Mobile browsers and the Android app share one joystick + four-button layout.
const keyboardGuideHTML=$('keyboard-guide').innerHTML;
const touchGuideHTML=$('touch-guide').innerHTML;
function syncHelpGuide(){
  const panel=el.help.querySelector('.help-card');
  const guide=$('keyboard-guide');
  if(!guide)return;
  if(touchRequested()){
    panel.classList.add('phone-help');
    if(guide.dataset.mode!=='touch'){guide.innerHTML=touchGuideHTML;guide.dataset.mode='touch';}
  }else{
    panel.classList.remove('phone-help');
    if(guide.dataset.mode==='touch'){guide.innerHTML=keyboardGuideHTML;guide.dataset.mode='keyboard';}
  }
}
function syncTouchUI(){
  const touch=touchRequested();
  document.body.classList.toggle('touch-ui',touch);
  el.touch.classList.toggle('hidden',gameState!=='fight'||!touch);
  syncHelpGuide();
}
function syncSettingsUI(){
  for(const button of document.querySelectorAll('#settings-dialog [data-quality]')){
    button.setAttribute('aria-pressed',String(button.dataset.quality===quality));
  }
  for(const button of document.querySelectorAll('#settings-dialog [data-fps]')){
    button.setAttribute('aria-pressed',String(Number(button.dataset.fps)===settings.fpsCap));
  }
  for(const button of document.querySelectorAll('#settings-dialog [data-touch]')){
    button.setAttribute('aria-pressed',String(button.dataset.touch===settings.touch));
  }
  const showFps=document.querySelector('#settings-dialog [data-show-fps]');
  if(showFps)showFps.setAttribute('aria-pressed',String(settings.showFps));
  const graphics=$('graphics-button');
  if(graphics)graphics.querySelector('b').textContent=QUALITY_PRESETS[quality].label;
  const fps=$('fps-counter');
  if(fps)fps.classList.toggle('hidden',!settings.showFps);
}
function openSettings(){
  if(!el.settings)return;
  syncSettingsUI();
  if(el.settings.showModal&&!el.settings.open)el.settings.showModal();
}
function closeSettings(){
  try{el.settings?.close();}catch{}
}
if(el.settings){
  el.settings.addEventListener('cancel',()=>syncSettingsUI());
  el.settingsClose?.addEventListener('click',closeSettings);
  el.settings.addEventListener('click',event=>{if(event.target===el.settings)closeSettings();});
  document.querySelectorAll('#settings-dialog [data-quality]').forEach(button=>button.addEventListener('click',()=>{
    const next=button.dataset.quality;
    if(!QUALITY_PRESETS[next])return;
    if(next===quality){syncSettingsUI();return;}
    quality=next;
    settings.quality=next;
    settings.fpsCap=next==='saver'?30:60;
    saveSettings();
    applyGraphics();
  }));
  document.querySelectorAll('#settings-dialog [data-fps]').forEach(button=>button.addEventListener('click',()=>{
    settings.fpsCap=Number(button.dataset.fps)===30?30:60;
    saveSettings();
    applyGraphics();
  }));
  document.querySelectorAll('#settings-dialog [data-touch]').forEach(button=>button.addEventListener('click',()=>{
    settings.touch=button.dataset.touch;
    saveSettings();
    syncSettingsUI();
    syncTouchUI();
  }));
  document.querySelector('#settings-dialog [data-show-fps]')?.addEventListener('click',()=>{
    settings.showFps=!settings.showFps;
    saveSettings();
    updateFpsCounter();
    syncSettingsUI();
  });
  $('settings-button')?.addEventListener('click',openSettings);
}
const fullscreenButton=el.fullscreenButton;
if(fullscreenButton){
  const root=document.documentElement;
  const request=root.requestFullscreen||root.webkitRequestFullscreen;
  const exit=document.exitFullscreen||document.webkitExitFullscreen;
  const fsElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
  if(request&&document.fullscreenEnabled!==false&&!androidApp){
    fullscreenButton.hidden=false;
    const sync=()=>{fullscreenButton.textContent=fsElement()?'Exit fullscreen':'Fullscreen';};
    fullscreenButton.addEventListener('click',()=>{
      try{
        if(fsElement())exit?.call(document)?.catch?.(()=>{});
        else request.call(root,{navigationUI:'hide'})?.catch?.(()=>{});
      }catch{}
      queueMicrotask(sync);
    });
    document.addEventListener('fullscreenchange',sync);
    document.addEventListener('webkitfullscreenchange',sync);
    sync();
  }
}
uiReady=true;
syncSettingsUI();
syncTouchUI();

// Build the single school playground once; it remains loaded for the whole session.
updateStageBackdrop();renderRoster();renderOptions();showScreen('start');

// CrazyGames multiplayer auto-join / instant multiplayer.
// Off-platform these helpers return null/false, so normal flow is unchanged.
(function setupCrazyGamesMultiplayer(){
  const roomId = (typeof window.CG?.getInviteRoomId === 'function') ? window.CG.getInviteRoomId() : null;
  const instant = (typeof window.CG?.isInstantMultiplayer === 'function') ? window.CG.isInstantMultiplayer() : false;
  if(!roomId && !instant) return;
  // Load PeerJS the same way the friend button does.
  if(!window.Peer && !document.getElementById('peer-sdk')){
    const sdk = document.createElement('script');
    sdk.id = 'peer-sdk';
    sdk.src = './node_modules/peerjs/dist/peerjs.min.js';
    sdk.onerror = () => { sdk.remove(); const s2 = document.createElement('script'); s2.id='peer-sdk'; s2.src='https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'; document.head.appendChild(s2); };
    document.head.appendChild(sdk);
  }
  // Open the lobby dialog (also wires friend button handling).
  try { el.friendButton.click(); } catch(e) {}
  if(roomId){
    el.roomInput.value = String(roomId).toUpperCase();
    setTimeout(() => { try { connectRoom(false); } catch(e) {} }, 0);
  } else if(instant){
    setTimeout(() => { try { connectRoom(true); } catch(e) {} }, 0);
  }
})();

// Read-only inspection hook used by the local acceptance test; it does not alter gameplay.
window.__SCOTTISH_SHOWDOWN__ = {
  get stage(){return selectedStage.id},
  get stageCount(){return stages.length},
  get fighters(){return {player:playerFighter,cpu:cpuFighter}},
  get camera(){return camera},
  get input(){return {keys:Array.from(keys),paused,matchOver}},
  get superSequence(){return activeSuperSequence?{key:activeSuperSequence.key,name:activeSuperSequence.name,phase:activeSuperSequence.phase,elapsed:Number(activeSuperSequence.elapsed.toFixed(2)),duration:activeSuperSequence.duration}:null},
  // Read-only round state for deterministic browser regression diagnostics.
  get match(){return {ready:!inputLocked(),clock:round.seconds,intro:round.intro,roundPlayer,roundCpu,roundNumber,roundTimer,matchOver,gameState,resultVisible:!el.result.classList.contains('hidden')}},
  get animation(){
    return {
      player:playerFighter?.userData?.mixer?.animationController?.currentName||null,
      cpu:cpuFighter?.userData?.mixer?.animationController?.currentName||null
    };
  },
  get characterPipeline(){
    const details=f=>{
      const u=f?.userData;
      return u?{
        rigged:!!u.rigged,
        modelUrl:u.modelUrl||null,
        boneCount:u.targetSkin?.skeleton?.bones?.length||0,
        coreBoneCount:u.coreBoneCount||u.targetSkin?.skeleton?.bones?.length||0,
        fingerBoneCount:u.fingerBoneCount||0,
        customPunchClip:u.customPunchClipName||null,
        customPunchFingerTrackCount:u.customPunchFingerTrackCount||0,
        chandraRigError:u.profile?.chandraRigError||null,
        boxingGuardClip:u.boxingGuardClipName||null,
        customChandraAnimations:u.customChandraAnimations||{},
        lastResolvedPunch:u.lastResolvedPunch||null,
        floorContact:u.groundContact?{
          rawMinY:Number(u.groundContact.rawMinY.toFixed(4)),
          correctedMinY:Number(u.groundContact.correctedMinY.toFixed(4)),
          correction:Number(u.groundContact.correction.toFixed(4))
        }:null,
        characterHeight:u.characterHeight||0
      }:null;
    };
    return {loading:matchStarting,player:details(playerFighter),cpu:details(cpuFighter)};
  },
  get jump(){
    const p=playerFighter?.userData,c=cpuFighter?.userData;
    return {
      player:p?{state:p.jumpState,height:playerFighter.position.y,characterHeight:p.characterHeight}:null,
      cpu:c?{state:c.jumpState,height:cpuFighter.position.y,characterHeight:c.characterHeight}:null
    };
  },
  // Read-only crowd state for visual and behaviour checks.
  get audience(){return audience?.info()||null},
  // Read-only graphics and network diagnostics for the acceptance tests.
  get graphics(){
    return {preset:quality,fpsCap:settings.fpsCap,showFps:settings.showFps,touch:settings.touch,
      effectiveTouch:usesTouchControls(),pixelRatio:renderer.getPixelRatio(),shadows:renderer.shadowMap.enabled,
      bloom:!!bloomEnabled,lights:QUALITY_PRESETS[quality].lights,crowdEvery:QUALITY_PRESETS[quality].crowdEvery,
      particleScale:QUALITY_PRESETS[quality].particleScale};
  },
  get network(){
    return room?{role:room.host?'host':'guest',code:room.code,phase:room.phase,
      queued:room.duel?.queued?.()??0,ping:room.transport?.pingMs??0}:null;
  }
};

// The static start screen is visible before this module's top-level imports finish.
// Enable it only after the engine, listeners, roster and debug hooks are initialized.
const startButton = $('start-button');
$('how-button').disabled = false;
$('settings-button').disabled = false;
startButton.disabled = false;
startButton.removeAttribute('aria-busy');
startButton.innerHTML = 'Enter the arena <span>»</span>';
window.__SCOTTISH_SHOWDOWN_READY__ = true;
