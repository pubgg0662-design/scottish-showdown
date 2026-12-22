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
try {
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
const FIGHT_ANIMATION_RIG_URL = './assets/3d/animations/mannequin-man.glb';
const CHANDRA_KINEMIQ_RIG_URL = './assets/3d/characters/chandra-mohan-punch.glb';
const CHANDRA_CROSS_ANIMATION_URL = './assets/3d/characters/chandra-cross-animation.glb';
const CHANDRA_UPPERCUT_ANIMATION_URL = './assets/3d/characters/chandra-uppercut-animation.glb';
const CHANDRA_JAB_PLAYBACK_SECONDS = .82;
const CHANDRA_CROSS_PLAYBACK_SECONDS = .94;
const CHANDRA_UPPERCUT_PLAYBACK_SECONDS = 1.04;

// The School Playground is an original Three.js environment informed by the school
// Game Court gallery; no school photograph is used as the fighting backdrop.
const roster = [
  {id:1,name:'Chandra Mohan',role:'Math Teacher',superName:'BOLO ZUBAAN KESARI',superKey:'kesari',superDuration:3.85,photo:'chandra-mohan.webp',skin:'#a86f53',hair:'#24201e',shirt:'#aeb9cb',pants:'#202e45',build:.94,hairStyle:'short',moustache:true,glasses:true,accessory:'lanyard'},
  {id:2,name:'Sahil',role:'Science Teacher',superName:'MOLECULAR MAYHEM',photo:'sahil.webp',skin:'#9a684e',hair:'#17191a',shirt:'#e9e8e2',pants:'#3e4e3a',build:1.24,hairStyle:'short',beard:true,sleeveless:true},
  {id:3,name:'Namodip',role:'SST Teacher',superName:'HISTORY SHOCKWAVE',photo:'namodip.webp',skin:'#ad7658',hair:'#211a19',shirt:'#a94338',pants:'#e5ded0',build:1.02,hairStyle:'short',moustache:true},
  {id:4,name:'Sanjay Biswas',role:'SST Teacher',superName:'CIVICS CLASH',photo:'sanjay-biswas.webp',skin:'#a56f50',hair:'#272320',shirt:'#f1eee8',pants:'#253143',build:1.02,hairStyle:'short',moustache:true,glasses:true},
  {id:5,name:'Suprita',role:'Exam Manager · Science',superName:'EXAM SHOCK',photo:'suprita.webp',skin:'#c58d6d',hair:'#151314',shirt:'#a93438',pants:'#d5bc8e',build:.92,hairStyle:'long',female:true,accessory:'dupatta'},
  {id:6,name:'Shree Niwas',role:'Principal',superName:'PRINCIPAL’S DECREE',photo:'shree-niwas.webp',skin:'#a7775c',hair:'#5b5148',shirt:'#777d83',pants:'#30343b',build:1.10,hairStyle:'short',moustache:true,beard:true,glasses:true,coat:true},
  {id:7,name:'Kausik',role:'Art Teacher',superName:'MASTERPIECE SMASH',photo:'kausik.webp',skin:'#9c6d55',hair:'#1e1a19',shirt:'#18212c',pants:'#252b34',build:1.06,hairStyle:'short',moustache:true,glasses:true,coat:true},
  {id:8,name:'Jaydeep',role:'Vice Principal',superName:'VICE-PRINCIPAL VERDICT',photo:'jaydeep.webp',skin:'#a9785b',hair:'#292320',shirt:'#e7e8e6',pants:'#283a4a',build:.97,hairStyle:'short',moustache:true,accessory:'lanyard'},
  {id:9,name:'Sanjay',role:'Sanskrit Teacher',superName:'SANSKRIT SHASTRA',photo:'sanjay-sanskrit.webp',skin:'#a97858',hair:'#26201b',shirt:'#a6b4bd',pants:'#26364a',build:1.0,hairStyle:'short',moustache:true,accessory:'lanyard'},
  {id:10,name:'Avinash',role:'Founder',superName:'FOUNDER’S FORCE',photo:'avinash.webp',skin:'#a87557',hair:'#26201f',shirt:'#547fa0',pants:'#233246',build:1.02,hairStyle:'short',moustache:true,glasses:true},
  {id:11,name:'Geet Avinash',role:'Director',superName:'DIRECTOR’S DECISION',photo:'geet-avinash.webp',skin:'#986c51',hair:'#211d1b',shirt:'#c5d3da',pants:'#252b34',build:1.13,hairStyle:'short',beard:true,glasses:true,coat:true},
  {id:12,name:'Pradip',role:'Math Teacher',superName:'NUMBER CRUNCH',photo:'pradip.webp',skin:'#9c6a4e',hair:'#201b1a',shirt:'#e5e8e7',pants:'#252c37',build:.94,hairStyle:'short',moustache:true},
  {id:13,name:'I.W.',role:'English Teacher',superName:'WORD STORM',photo:'iw.webp',skin:'#a9785e',hair:'#272321',shirt:'#d18e9d',pants:'#252e37',build:1.02,hairStyle:'short',beard:true,glasses:true,accessory:'lanyard'},
  {id:14,name:'S.K.T.',role:'Sanskrit Teacher',superName:'DAHI CHURA',superKey:'dahi-chura',superDuration:4.05,photo:'skt.webp',skin:'#a27359',hair:'#28211e',shirt:'#71899a',pants:'#303745',build:.98,hairStyle:'short',moustache:true,accessory:'lanyard'},
  {id:15,name:'Salace',role:'Math Teacher',superName:'GEOMETRY BARRAGE',photo:'salace.webp',skin:'#a06e52',hair:'#24201e',shirt:'#c6c8c7',pants:'#252a31',build:1.08,hairStyle:'short',moustache:true,coat:true},
  {id:16,name:'Pawan',role:'Teacher',superName:'PAWAN POWER',photo:'pawan.webp',skin:'#a8755a',hair:'#171719',shirt:'#b7c4cd',pants:'#292b30',build:1.01,hairStyle:'side',moustache:true,moustacheStyle:'thin',glasses:true,glassesStyle:'rect',accessory:'lanyard',lanyardColor:'#a52e3a',tie:true,tieColor:'#1c2d4b',pinstripe:true,faceWidth:.92,faceHeight:1.06},
  {id:17,name:'Coach 3',role:'Physical Education',superName:'SPRINT SMASH',photo:'coach-3.webp',skin:'#a9785c',hair:'#25201d',shirt:'#a4aeb5',pants:'#293b45',build:1.12,hairStyle:'short',moustache:true,accessory:'lanyard'},
  {id:18,name:'Kunal',role:'English Teacher',superName:'VOCABULARY VOLLEY',photo:'kunal.webp',skin:'#946448',hair:'#16191c',shirt:'#404b53',pants:'#242c36',build:1.0,hairStyle:'short',beard:true},
  {id:19,name:'Naresh',role:'Hindi · Sanskrit',superName:'DOHA DRUMROLL',photo:'naresh.webp',skin:'#a87659',hair:'#29211d',shirt:'#a8b8c5',pants:'#283443',build:1.04,hairStyle:'short',moustache:true,glasses:true},
  {id:20,name:'Huk',role:'Urdu Teacher',superName:'ALFAAZ ASSAULT',photo:'huk.webp',skin:'#a57557',hair:'#292421',shirt:'#9eabb2',pants:'#1f2935',build:1.0,hairStyle:'short',moustache:true,coat:true},
  {id:21,name:'Bihu',role:'Robotics',superName:'ROBOTICS RUSH',photo:'bihu.webp',skin:'#a7775c',hair:'#151719',shirt:'#344c65',pants:'#202832',build:.97,hairStyle:'short',accessory:'lanyard'}
];

// Public CC BY 4.0 humanoid models from vinish.dev. They are generic game characters,
// not scans or likenesses of the school's teachers. Every selected model uses the
// same 17-bone rig, so the combat library can be retargeted across the roster.
const characterModelUrls = {
  1: './assets/3d/characters/01-chandra-mohan.glb',
  2: './assets/3d/characters/02-sahil.glb',
  3: './assets/3d/characters/03-namodip.glb',
  4: './assets/3d/characters/04-sanjay-biswas.glb',
  5: './assets/3d/characters/05-suprita.glb',
  6: './assets/3d/characters/06-shree-niwas.glb',
  7: './assets/3d/characters/07-kausik.glb',
  8: './assets/3d/characters/08-jaydeep.glb',
  9: './assets/3d/characters/09-sanjay.glb',
  10: './assets/3d/characters/10-avinash.glb',
  11: './assets/3d/characters/11-geet-avinash.glb',
  12: './assets/3d/characters/12-pradip.glb',
  13: './assets/3d/characters/13-iw.glb',
  14: './assets/3d/characters/14-skt.glb',
  15: './assets/3d/characters/15-salace.glb',
  16: './assets/3d/characters/16-pawan.glb',
  17: './assets/3d/characters/17-coach-3.glb',
  18: './assets/3d/characters/18-kunal.glb',
  19: './assets/3d/characters/19-naresh.glb',
  20: './assets/3d/characters/20-huk.glb',
  21: './assets/3d/characters/21-bihu.glb'
};
roster.forEach(profile => { profile.modelUrl = characterModelUrls[profile.id] || null; });

const stages = [
  {id:'playground',name:'PLAYGROUND',subtitle:'SCOTTISH PUBLIC SCHOOL',detail:'Open-air school court',thumb:'stage-thumb--playground'}
];
const difficulties = {
  easy:{label:'EASY',think:.95,range:1.35,attackChance:.36,blockChance:.08,damageScale:.78},
  normal:{label:'NORMAL',think:.62,range:1.5,attackChance:.58,blockChance:.18,damageScale:1},
  hard:{label:'HARD',think:.36,range:1.65,attackChance:.77,blockChance:.32,damageScale:1.12}
};

const $ = (id) => document.getElementById(id);
const el = {
  backdrop:$('arena-backdrop'), canvas:$('game-canvas'), start:$('start-screen'), select:$('select-screen'), hud:$('fight-hud'),
  playerGrid:$('player-grid'), cpuGrid:$('cpu-grid'), playerPreview:$('player-preview'), cpuPreview:$('cpu-preview'),
  fightButton:$('fight-button'), touch:$('touch-controls'), banner:$('combat-banner'), toast:$('toast'),
  pause:$('pause-overlay'), result:$('result-overlay'), help:$('help-overlay')
};

let selectedPlayer = roster[0];
let selectedCpu = roster[1];
let selectedStage = stages[0];
let difficultyKey = 'easy';
let gameState = 'start';
let paused = false;
let roundPlayer = 0, roundCpu = 0, roundNumber = 1;
let playerFighter = null, cpuFighter = null;
let keys = new Set();
let lastTime = 0, gameTime = 0, aiTimer = 0, roundTimer = 0, matchOver = false;
let matchStarting = false;
let bannerTimer = null, toastTimer = null, roundTransitionTimer = null;
let roundTransitionPending = false;
let audioCtx = null;
const effects = [];
let activeSuperSequence = null;

// Three.js scene: perspective 2.5D camera with a deep, fully modelled school playground.
let renderer;
try {
  renderer = new THREE.WebGLRenderer({canvas:el.canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
} catch (webglErr) {
  console.error('Scottish Showdown: WebGL renderer could not be created', webglErr);
  document.body.innerHTML = '<main style="min-height:100vh;display:grid;place-items:center;background:#07101b;color:#f5f7fb;font:16px system-ui;padding:24px;text-align:center"><section><h1>Scottish Showdown could not start</h1><p>Your browser could not create the 3D renderer (WebGL). Please try a modern browser with hardware acceleration enabled.</p></section></main>';
  throw webglErr;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Shadows refresh on every other rendered frame; the stage and fighters are
// static between updates, so this halves shadow-pass cost with no visible lag.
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
scene.fog = new THREE.Fog(0xd8d2bd, 30, 64);
const camera = new THREE.PerspectiveCamera(31.5, window.innerWidth/window.innerHeight, .1, 120);
camera.position.set(0,2.98,14.9);
camera.lookAt(0,1.3,-.75);
scene.add(new THREE.HemisphereLight(0xfff2da,0x3e5f4c,1.12));
const keyLight = new THREE.DirectionalLight(0xffe0ae,2.85);
keyLight.position.set(-8,14,8);
keyLight.castShadow=true;
keyLight.shadow.mapSize.set(2048,2048);
keyLight.shadow.camera.left=-13;keyLight.shadow.camera.right=13;
keyLight.shadow.camera.top=12;keyLight.shadow.camera.bottom=-9;
keyLight.shadow.camera.near=.5;keyLight.shadow.camera.far=38;
keyLight.shadow.bias=-.00018;keyLight.shadow.normalBias=.025;
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0x9fd2ff,.8);fillLight.position.set(8,6,-5);scene.add(fillLight);
const rimLight = new THREE.PointLight(0xffbf7a,.7,28);rimLight.position.set(0,5.5,-4);scene.add(rimLight);
// A bright sun disc in the sky gives the golden-hour light a visible source and
// feeds the bloom pass for a cinematic glow on capable (non-software) GPUs.
const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(2.2,24,16), new THREE.MeshBasicMaterial({color:0xfff1c6,fog:false}));
sunDisc.position.set(9,10.5,-28);
scene.add(sunDisc);
const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({color:0xffd27a,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
sunGlow.position.copy(sunDisc.position);
sunGlow.scale.set(26,26,1);
scene.add(sunGlow);
// Cinematic post-processing: subtle bloom on emissive lights plus a clean final pass.
// Created only when the optional modules loaded; otherwise the base renderer is used.
let composer = null, bloomPass = null;
if (EffectComposer && RenderPass && UnrealBloomPass && OutputPass) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.32, 0.45, 0.82);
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
function stageBox(parent,w,h,d,color,x,y,z,opts={}){
  const m=new THREE.Mesh(stageBoxGeometry,stageMaterial(color,opts.roughness??.82,opts.metalness??.02,opts.transparent??false,opts.opacity??1));
  m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=opts.castShadow!==false;m.receiveShadow=opts.receiveShadow!==false;parent.add(m);return m;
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
  c.clearRect(0,0,1024,180);c.textAlign='center';c.textBaseline='middle';c.font='900 78px Arial';c.fillStyle=color;c.shadowColor='#17232c';c.shadowBlur=8;c.fillText(text,512,90);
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
  triGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.105,0,0,.105,0,0,0,-.27,0],3));
  triGeo.computeVertexNormals();
  const colors=[0xe2544c,0xf4c15a,0x3f9e8f,0xf2e6cf,0xe98d4a];
  const rows=[[-8.4,-2.85,4.33],[2.85,8.4,4.33]];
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
let stageAmbient=null;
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
  stageBox(stageGroup,14.25,.012,9.30,0x3d7d75,0,.078,.20,{roughness:.88});
  stageBox(stageGroup,6.98,.013,9.26,0x37746d,-3.57,.086,.20);
  stageBox(stageGroup,6.98,.013,9.26,0x43837a,3.57,.086,.20);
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
  stageLabel('SCOTTISH PUBLIC SCHOOL',0,3.73,-8.865,4.65,'#fff2d8',.44);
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
  addCourtEmblem();
  addBunting();
  addAmbientMotes();
}
function clearStageEnvironment(){
  while(stageGroup.children.length){const child=stageGroup.children[0];stageGroup.remove(child);}
}
let stageEnvironmentBuilt=false;
function buildStageEnvironment(){
  if(stageEnvironmentBuilt)return;
  clearStageEnvironment();addSchoolCourt();stageEnvironmentBuilt=true;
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
function addFacialHair(head,p,hairMat,skin){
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
    const eye=ball(head,.055,white,sign*spacing,.035,.219,1.0,.67,.48);
    ball(head,.027,iris,sign*spacing,.032,.253,.92,.92,.55);
    ball(head,.013,pupil,sign*spacing,.031,.268,1,1,.55);
    const brow=addFaceCurve(head,[[sign*spacing-.058,.102,.226],[sign*spacing,.12,.238],[sign*spacing+.056,.105,.226]],.012,featureDark);
  }
  // Nose bridge, tip and nostrils project from the face in 3D.
  ball(head,.044,skin,0,-.015,.237,.82,1.6,1.0);
  ball(head,.055,skin,0,-.078,.267,1.0,.77,.92);
  for(const sign of [-1,1])ball(head,.012,featureDark,sign*.031,-.095,.297,.9,.65,.35);
  // A subtle mouth line and lower lip remain visible unless covered by a beard.
  addFaceCurve(head,[[-.067,-.158,.225],[-.033,-.166,.235],[0,-.169,.237],[.033,-.166,.235],[.067,-.158,.225]],.008,featureDark);
  addFaceCurve(head,[[-.045,-.185,.222],[0,-.19,.228],[.045,-.185,.222]],.009,lip);
  addFacialHair(head,p,hairMat,skin);
}
function addShirtDetails(body,p,shirtMat,accentMat){
  // Subtle collar, button placket, seams and folds make the torso read as clothing rather than a capsule.
  const collarMat=material('#e7e7e1',.86);
  const collarL=box(body,.16,.14,.065,collarMat,-.105,1.91,.31);collarL.rotation.z=.20;
  const collarR=box(body,.16,.14,.065,collarMat,.105,1.91,.31);collarR.rotation.z=-.20;
  box(body,.035,.48,.018,accentMat,0,1.62,.373);
  for(let i=0;i<4;i++)ball(body,.018,material('#d9d4c4'),0,1.80-i*.12,.393,.8,.8,.8);
  const seam=material('#ffffff',.9);
  for(const side of [-1,1]){
    const fold=box(body,.018,.42,.012,seam,side*.25,1.54,.354);fold.rotation.z=side*.05;
  }
}
function setupFighterMixer(body,armL,armR,legL,legR,head){
  const mixer=new THREE.AnimationMixer(body);
  const animations={};
  const clipNames=[
    'idleBreathing','idleCombat','walkForward','walkBackward','running',
    'jumpAnticipation','jumpRise','airborneMovement','landing','crouching',
    'blocking','punch','kick','grab','hitReaction','knockback',
    'airborneHit','knockdown','getUp','victory','defeat','superAttack'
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
  if(!fighter||!opponent)return;
  const dx=opponent.position.x-fighter.position.x;
  if(Math.abs(dx)<.025)return;
  // Character local forward is +Z. Face directly along the shared combat lane.
  const targetYaw=Math.atan2(dx,0);
  if(snap){fighter.rotation.y=targetYaw;return;}
  const delta=Math.atan2(Math.sin(targetYaw-fighter.rotation.y),Math.cos(targetYaw-fighter.rotation.y));
  fighter.rotation.y+=delta*Math.min(1,dt*14);
}

function buildFighter(p,side){
  const root=new THREE.Group();root.position.set(side==='left'?-2.45:2.45,0,side==='left'?.12:-.12);
  root.name=side==='left'?'PlayerFighter':'CpuFighter';
  const body=new THREE.Group();root.add(body);
  body.name='HipsAndTorso';
  const skin=material(p.skin||'#a9785b',.9),shirt=material(p.shirt||'#55728b',.82),pants=material(p.pants||'#263545',.9),hair=material(p.hair||'#241f1d',.92);
  const dark=material('#202832'),accent=material('#d5b779',.48,.16);
  // Legs use tapered, rounded geometry and separate shoes instead of block-like toy limbs.
  const legL=limb(body,pants,'leg'),legR=limb(body,pants,'leg');
  legL.name='LeftUpperLeg';legR.name='RightUpperLeg';
  legL.position.set(-.185,.89,0);legR.position.set(.185,.89,0);
  const shoesMat=material(p.shoeColor||'#242a30',.68);
  for(const leg of [legL,legR]){
    const cuff= new THREE.Mesh(new THREE.CylinderGeometry(.137,.145,.105,16),pants);cuff.position.set(0,-.665,0);leg.add(cuff);
    const shoe=ball(leg,.155,shoesMat,0,-.73,.115,1.0,.48,1.48);shoe.castShadow=true;
    const sole=ball(leg,.145,material('#171b20'),0,-.79,.125,1.0,.19,1.48);
  }
  // Natural waist and a tailored torso built from a lathed silhouette.
  const hips=new THREE.Mesh(new THREE.CapsuleGeometry(.235,.18,6,16),pants);hips.position.set(0,1.05,0);hips.castShadow=true;body.add(hips);
  const torsoProfile=[new THREE.Vector2(.19,0),new THREE.Vector2(.27,.08),new THREE.Vector2(.31,.24),new THREE.Vector2(.365,.48),new THREE.Vector2(.355,.66),new THREE.Vector2(.285,.83),new THREE.Vector2(.16,.90)];
  const torsoGeo=new THREE.LatheGeometry(torsoProfile,32);torsoGeo.computeVertexNormals();
  const torso=new THREE.Mesh(torsoGeo,shirt);torso.position.set(0,1.10,0);torso.scale.set((p.build||1)*(p.female?.95:1),1,.78);torso.castShadow=true;torso.receiveShadow=true;body.add(torso);
  // Soft shoulder forms blend into upper arms and retain the selected body silhouette.
  const shoulderL=ball(body,.185,shirt,-.355,1.82,0,1.0,.94,.92),shoulderR=ball(body,.185,shirt,.355,1.82,0,1.0,.94,.92);
  if(p.coat){
    const coatMat=material(p.coatColor||'#333c45',.82);
    const jacket=box(body,.69*(p.build||1),.72,.11,coatMat,0,1.57,.17);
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
    const wrist=ball(a,.108,skin,0,-.48,.035,.94,.9,.94);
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
  const mixer=setupFighterMixer(body,armL,armR,legL,legR,head);
  root.userData={
    profile:p,side,body,armL,armR,legL,legR,head,shadow,mixer,animations:mixer.animations,
    action:'idle',actionTime:0,actionElapsed:0,cooldown:0,health:100,meter:0,
    blocking:false,crouching:false,vy:0,hitFlash:0,aiThink:0,move:0,alive:true,
    jumpState:'grounded',jumpHeld:false,jumpAnticipationTimer:0,landingTimer:0,
    jumpImpulse:12.2,jumpOriginSide:0,jumpHasClearedOpponent:false,characterHeight:2.8
  };
  scene.add(root);
  const fighterBounds=new THREE.Box3().setFromObject(root);
  root.userData.characterHeight=fighterBounds.getSize(new THREE.Vector3()).y;
  return root;
}
const RETARGET_BONE_NAMES = {
  Hips: 'mixamorigHips',
  Spine: 'mixamorigSpine',
  Chest: 'mixamorigSpine2',
  Neck: 'mixamorigNeck',
  Head: 'mixamorigHead',
  UpperArm_L: 'mixamorigLeftArm',
  LowerArm_L: 'mixamorigLeftForeArm',
  Hand_L: 'mixamorigLeftHand',
  UpperLeg_L: 'mixamorigLeftUpLeg',
  LowerLeg_L: 'mixamorigLeftLeg',
  Foot_L: 'mixamorigLeftFoot',
  UpperArm_R: 'mixamorigRightArm',
  LowerArm_R: 'mixamorigRightForeArm',
  Hand_R: 'mixamorigRightHand',
  UpperLeg_R: 'mixamorigRightUpLeg',
  LowerLeg_R: 'mixamorigRightLeg',
  Foot_R: 'mixamorigRightFoot'
};

const RIGGED_CLIP_NAMES = {
  idleBreathing: 'Idle',
  idleCombat: 'Fight Idle',
  walkForward: 'Walk',
  walkBackward: 'Walk Backward',
  running: 'Run',
  jumpAnticipation: 'Crouch',
  jumpRise: 'Jump',
  airborneMovement: 'Jump',
  landing: 'Crouch',
  crouching: 'Crouch',
  blocking: 'Block',
  punch: 'Punch',
  kick: 'Kick',
  grab: 'Throw',
  superAttack: 'Push',
  hitReaction: 'Hit Reaction',
  knockback: 'Hit Reaction',
  airborneHit: 'Hit Reaction',
  knockdown: 'Death',
  getUp: 'Idle',
  victory: 'Cheering',
  defeat: 'Death'
};

const RIGGED_ACTION_SECONDS = {
  punch: .46,
  kick: .60,
  grab: .72,
  superAttack: .88,
  hitReaction: .48,
  knockback: .48,
  airborneHit: .48,
  knockdown: 1.05,
  victory: 1.0,
  defeat: 1.05
};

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

function loadCharacterGltf(url) {
  if (!gltfLoader || !url) return Promise.reject(new Error('GLTFLoader or model URL is unavailable.'));
  if (!characterAssetCache.has(url)) {
    const pending = gltfLoader.loadAsync(url).catch(error => {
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

function createRetargetedAnimationController(animationRoot, targetSkin, sourceSkin, sourceAnimations, boneNameMap = RETARGET_BONE_NAMES) {
  // The GLTF skeleton is usually a sibling of the SkinnedMesh under the model
  // root. Binding the mixer to the full cloned scene lets Three.js resolve
  // the named bone tracks correctly while retargetClip still targets the mesh.
  const mixer = new THREE.AnimationMixer(animationRoot);
  const actions = {};
  const retargetCache = new Map();
  const sourceByName = new Map(sourceAnimations.map(clip => [normalizeClipName(clip.name), clip]));

  for (const [logicalName, sourceName] of Object.entries(RIGGED_CLIP_NAMES)) {
    const key = normalizeClipName(sourceName);
    const sourceClip = sourceByName.get(key);
    if (!sourceClip) continue;

    let retargetedClip = retargetCache.get(key);
    if (!retargetedClip) {
      retargetedClip = SkeletonUtils.retargetClip(
        targetSkin,
        sourceSkin.skeleton,
        sourceClip,
        {
          names: boneNameMap,
          hip: 'mixamorigHips',
          scale: 1,
          preserveBoneMatrix: true,
          preserveBonePositions: true
        }
      );
      retargetedClip.name = 'ScottishShowdown_' + key;
      retargetCache.set(key, retargetedClip);
    }
    actions[logicalName] = mixer.clipAction(retargetedClip);
  }

  if (!actions.idleCombat || !actions.punch || !actions.kick || !actions.jumpRise) {
    throw new Error('The fighting rig is missing one or more required retargeted clips.');
  }

  const looped = new Set([
    'idleBreathing', 'idleCombat', 'walkForward', 'walkBackward',
    'running', 'crouching'
  ]);
  mixer.animations = actions;
  mixer.animationController = {
    actions,
    currentName: null,
    actionDurations: Object.create(null),
    play(name, crossfade = .12) {
      const action = actions[name] || actions.idleCombat;
      if (!action) return;
      if (mixer.currentAction === action) {
        this.currentName = name;
        return;
      }
      const previous = mixer.currentAction;
      action.reset();
      action.enabled = true;
      action.clampWhenFinished = !looped.has(name);
      action.setLoop(looped.has(name) ? THREE.LoopRepeat : THREE.LoopOnce, looped.has(name) ? Infinity : 1);
      const desiredDuration = this.actionDurations[name] ?? RIGGED_ACTION_SECONDS[name];
      if (desiredDuration && action.getClip().duration > 0) action.setDuration(desiredDuration);
      action.fadeIn(crossfade);
      if (previous) previous.crossFadeTo(action, crossfade, false);
      action.play();
      mixer.currentAction = action;
      this.currentName = name;
    }
  };
  mixer.animationController.play('idleCombat', .01);
  return mixer;
}

function createRiggedFloorContact(fighter, model, targetSkin) {
  const footBones = ['Foot_L', 'Foot_R', 'LeftFoot', 'RightFoot']
    .map(name => targetSkin.skeleton.getBoneByName(name))
    .filter((bone, index, list) => bone && list.indexOf(bone) === index);
  if (footBones.length < 2) return null;

  // Calibrate the ankle-to-sole distance against the actual skinned idle bounds.
  // Thereafter, two inexpensive bone probes can detect foot penetration without
  // recomputing a 40k+ vertex skinned bounding box every rendered frame.
  fighter.updateMatrixWorld(true);
  model.updateMatrixWorld(true);
  const idleBounds = new THREE.Box3().setFromObject(model, true);
  const probe = new THREE.Vector3();
  let lowestFootJointY = Infinity;
  for (const bone of footBones) {
    bone.getWorldPosition(probe);
    lowestFootJointY = Math.min(lowestFootJointY, probe.y);
  }
  if (!Number.isFinite(idleBounds.min.y) || !Number.isFinite(lowestFootJointY)) return null;

  return {
    bones: footBones,
    soleOffset: idleBounds.min.y - lowestFootJointY,
    probe: new THREE.Vector3(),
    rawMinY: idleBounds.min.y,
    correctedMinY: idleBounds.min.y,
    correction: 0
  };
}

function keepRiggedFeetAboveFloor(fighter) {
  const u = fighter?.userData;
  const contact = u?.groundContact;
  if (!contact?.bones?.length) return;

  let lowestSoleY = Infinity;
  for (const bone of contact.bones) {
    bone.getWorldPosition(contact.probe);
    lowestSoleY = Math.min(lowestSoleY, contact.probe.y + contact.soleOffset);
  }
  if (!Number.isFinite(lowestSoleY)) return;

  // Only lift the pose when a foot would cross the court plane. Never push a
  // character downward: that would make the floor correction itself unstable.
  const correction = Math.max(0, -lowestSoleY);
  if (correction > 0) u.body.position.y += correction;
  contact.rawMinY = lowestSoleY;
  contact.correction = correction;
  contact.correctedMinY = lowestSoleY + correction;
}

function buildRiggedFighter(profile, side, modelGltf, fightGltf) {
  if (!SkeletonUtils?.clone) throw new Error('Skeleton cloning utility is unavailable.');
  const model = SkeletonUtils.clone(modelGltf.scene);
  const targetSkin = findSkinnedMesh(model);
  const sourceSkin = findSkinnedMesh(fightGltf.scene);
  if (!targetSkin || !sourceSkin) throw new Error('A source or target character does not contain a skinned humanoid mesh.');

  const availableTargetBones = new Set(targetSkin.skeleton.bones.map(bone => bone.name));
  const availableSourceBones = new Set(sourceSkin.skeleton.bones.map(bone => bone.name));
  for (const [targetName, sourceName] of Object.entries(RETARGET_BONE_NAMES)) {
    if (!availableTargetBones.has(targetName) || !availableSourceBones.has(sourceName)) {
      throw new Error('Humanoid retarget bone is missing: ' + targetName + ' / ' + sourceName);
    }
  }

  const root = new THREE.Group();
  root.name = side === 'left' ? 'PlayerFighter' : 'CpuFighter';
  root.position.set(side === 'left' ? -2.45 : 2.45, 0, side === 'left' ? .12 : -.12);

  const body = new THREE.Group();
  body.name = 'RiggedFighterPoseRoot';
  // Start the same retargeted idle pose that the player will actually see
  // before measuring. Fitting only the bind pose is inconsistent: the idle
  // clip can bend the knees/torso and make the post-load measured height
  // shorter than the intended doorway-safe scale.
  const mixer = createRetargetedAnimationController(model, targetSkin, sourceSkin, fightGltf.animations || []);
  mixer.update(.02); // Finish the short idle fade so the initial pose is sampled.
  model.updateMatrixWorld(true);
  const idleBounds = new THREE.Box3().setFromObject(model, true);
  const idleHeight = idleBounds.getSize(new THREE.Vector3()).y;
  if (!Number.isFinite(idleHeight) || idleHeight < .5) throw new Error('Character model has an invalid animated skinned-vertex height.');

  // Normalize the rendered idle pose to 1.95 units, below the 2.22-unit
  // school doorway. Preserve any scale authored into the source GLB.
  const fitScale = 1.95 / idleHeight;
  const originalModelY = model.position.y;
  model.scale.multiplyScalar(fitScale);
  model.position.y = (originalModelY - idleBounds.min.y) * fitScale;
  model.updateMatrixWorld(true);
  model.traverse(node => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      node.frustumCulled = false;
    }
  });
  body.add(model);
  root.add(body);
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(.58, 32),
    new THREE.MeshBasicMaterial({ color: 0x02070c, transparent: true, opacity: .34, depthWrite: false })
  );
  shadow.name = 'GroundShadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .026;
  shadow.scale.set(1.25, .67, 1);
  root.add(shadow);

  model.updateMatrixWorld(true);
  const finalBounds = new THREE.Box3().setFromObject(model, true);
  const characterHeight = finalBounds.getSize(new THREE.Vector3()).y;
  const findBone = name => targetSkin.skeleton.getBoneByName(name);
  root.userData = {
    profile, side, body, model, targetSkin,
    armL: findBone('UpperArm_L'), armR: findBone('UpperArm_R'),
    legL: findBone('UpperLeg_L'), legR: findBone('UpperLeg_R'),
    head: findBone('Head'),
    shadow, mixer, animations: mixer.animations,
    action: 'idle', actionTime: 0, actionElapsed: 0, cooldown: 0,
    health: 100, meter: 0, blocking: false, crouching: false,
    vy: 0, hitFlash: 0, aiThink: 0, move: 0, alive: true,
    jumpState: 'grounded', jumpHeld: false, jumpAnticipationTimer: 0,
    landingTimer: 0, jumpImpulse: 12.2, jumpOriginSide: 0,
    jumpHasClearedOpponent: false, characterHeight,
    rigged: true, externalAssets: true, modelUrl: profile.modelUrl
  };
  scene.add(root);
  root.updateMatrixWorld(true);
  root.userData.groundContact = createRiggedFloorContact(root, model, targetSkin);
  return root;
}


function buildChandraMixamoBoneMap(targetSkin, sourceSkin) {
  const sourceNames = new Set(sourceSkin.skeleton.bones.map(bone => bone.name));
  const names = {};
  for (const bone of targetSkin.skeleton.bones) {
    if (bone.name.startsWith('kq_cloth_')) continue;
    const sourceName = bone.name === 'Hips' ? 'mixamorigHips' : 'mixamorig' + bone.name;
    if (sourceNames.has(sourceName)) names[bone.name] = sourceName;
  }
  const required = [
    'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
    'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
    'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'
  ];
  for (const name of required) {
    if (!names[name]) throw new Error('Chandra is missing a shared animation bone mapping: ' + name);
  }
  return names;
}

function createChandraBoxingGuardClip(bindScene) {
  // Local-space offsets tuned against Chandra's KinemIQ bind pose so both fists
  // sit near cheek height while the elbows stay tucked in front of the ribs.
  const pose = {
    LeftArm: [[1,0,0,-.27],[0,1,0,-.16],[0,0,1,.14]],
    LeftForeArm: [[1,0,0,.13],[0,1,0,.16],[0,0,1,.10]],
    RightArm: [[1,0,0,-.63],[0,1,0,.53],[0,0,1,-.02]],
    RightForeArm: [[1,0,0,.43],[0,1,0,-.51],[0,0,1,-.16]],
    Spine1: [[1,0,0,.025]],
    Spine2: [[1,0,0,.018]]
  };
  const times = [0,.6,1.2];
  const tracks = [];
  for (const [name, offsets] of Object.entries(pose)) {
    const bindBone = bindScene.getObjectByName(name);
    if (!bindBone) throw new Error('Chandra boxing guard is missing bone: ' + name);
    const guarded = bindBone.quaternion.clone();
    for (const [x,y,z,angle] of offsets) {
      guarded.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x,y,z),angle));
    }
    guarded.normalize();
    const breathe = guarded.clone().multiply(
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),name.startsWith('Spine') ? .012 : .008)
    ).normalize();
    const values = [...guarded.toArray(),...breathe.toArray(),...guarded.toArray()];
    tracks.push(new THREE.QuaternionKeyframeTrack(name + '.quaternion',times,values));
  }
  return new THREE.AnimationClip('Chandra_Boxing_Guard',1.2,tracks);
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

function buildChandraRiggedFighter(profile, side, modelGltf, fightGltf, extraClips = {}) {
  if (!SkeletonUtils?.clone) throw new Error('Skeleton cloning utility is unavailable.');
  const model = SkeletonUtils.clone(modelGltf.scene);
  const targetSkin = findSkinnedMesh(model);
  const sourceSkin = findSkinnedMesh(fightGltf.scene);
  if (!targetSkin || !sourceSkin) throw new Error('Chandra or the shared animation source has no skinned humanoid mesh.');

  const humanoidBones = targetSkin.skeleton.bones.filter(bone => !bone.name.startsWith('kq_cloth_'));
  const fingerBones = humanoidBones.filter(bone =>
    /^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)\d+$/.test(bone.name)
  );
  if (humanoidBones.length < 60 || fingerBones.length < 30) {
    throw new Error('Chandra rig is incomplete: ' + humanoidBones.length + ' humanoid bones, ' + fingerBones.length + ' finger bones.');
  }

  const mixamoBoneMap = buildChandraMixamoBoneMap(targetSkin, sourceSkin);
  const mixer = createRetargetedAnimationController(
    model, targetSkin, sourceSkin, fightGltf.animations || [], mixamoBoneMap
  );

  // This export contains Chandra's exact scene hierarchy and its right-jab clip.
  // Bind it directly to the cloned scene so the animated finger tracks are retained.
  const jabClip = (modelGltf.animations || []).find(clip =>
    normalizeClipName(clip.name) === 'punchjabright'
  );
  if (!jabClip) throw new Error('The KinemIQ Chandra GLB is missing Punch_-_jab_right.');
  const jabFingerTrackCount = jabClip.tracks.filter(track =>
    /RightHand(Thumb|Index|Middle|Ring|Pinky)\d+.*quaternion/i.test(track.name)
  ).length;
  if (jabFingerTrackCount < 10) {
    throw new Error('Chandra jab clip has too few right-finger tracks (' + jabFingerTrackCount + ').');
  }
  const jabAction = mixer.clipAction(jabClip);
  mixer.animationController.actions.punch = jabAction;
  mixer.animations.punch = jabAction;
  mixer.animationController.actionDurations.punch = CHANDRA_JAB_PLAYBACK_SECONDS;

  // Replace the generic low-hand Fight Idle with a Chandra-specific boxing guard.
  const guardClip = createChandraBoxingGuardClip(modelGltf.scene);
  const guardAction = mixer.clipAction(guardClip);
  mixer.animationController.actions.idleCombat = guardAction;
  // mixer.animations aliases the controller's actions map, so keep the action
  // object here; storing the raw AnimationClip would break play().
  mixer.animations.idleCombat = guardAction;
  mixer.stopAllAction();
  mixer.currentAction = null;
  mixer.animationController.currentName = null;
  mixer.animationController.play('idleCombat', .01);

  const installedExtraClips = {};
  for (const key of ['cross','uppercut']) {
    const clip = extraClips[key];
    if (!clip) continue;
    const missing = clip.tracks.filter(track => {
      const nodeName = track.name.split('.')[0];
      return !model.getObjectByName(nodeName);
    });
    if (missing.length) {
      console.warn('Skipping Chandra ' + key + ' clip because target bones are missing:',missing.slice(0,5).map(t=>t.name));
      continue;
    }
    const action = mixer.clipAction(clip);
    mixer.animationController.actions[key] = action;
    // mixer.animations is the same map as controller.actions for rigged fighters.
    // Keep the AnimationAction here; the raw clip is already available as action.getClip().
    mixer.animations[key] = action;
    mixer.animationController.actionDurations[key] =
      key === 'cross' ? CHANDRA_CROSS_PLAYBACK_SECONDS : CHANDRA_UPPERCUT_PLAYBACK_SECONDS;
    installedExtraClips[key] = clip.name;
  }
  mixer.update(.02);

  const root = new THREE.Group();
  root.name = side === 'left' ? 'PlayerFighter' : 'CpuFighter';
  root.position.set(side === 'left' ? -2.45 : 2.45, 0, side === 'left' ? .12 : -.12);
  const body = new THREE.Group();
  body.name = 'RiggedFighterPoseRoot';

  model.updateMatrixWorld(true);
  const idleBounds = new THREE.Box3().setFromObject(model, true);
  const idleHeight = idleBounds.getSize(new THREE.Vector3()).y;
  if (!Number.isFinite(idleHeight) || idleHeight < .5) {
    throw new Error('Chandra has an invalid animated skinned-vertex height.');
  }
  const fitScale = 1.95 / idleHeight;
  const originalModelY = model.position.y;
  model.scale.multiplyScalar(fitScale);
  model.position.y = (originalModelY - idleBounds.min.y) * fitScale;
  model.updateMatrixWorld(true);
  model.traverse(node => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      node.frustumCulled = false;
    }
  });
  body.add(model);
  root.add(body);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(.58, 32),
    new THREE.MeshBasicMaterial({color:0x02070c,transparent:true,opacity:.34,depthWrite:false})
  );
  shadow.name = 'GroundShadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .026;
  shadow.scale.set(1.25,.67,1);
  root.add(shadow);

  model.updateMatrixWorld(true);
  const finalBounds = new THREE.Box3().setFromObject(model, true);
  const characterHeight = finalBounds.getSize(new THREE.Vector3()).y;
  const findBone = name => targetSkin.skeleton.getBoneByName(name);
  root.userData = {
    profile, side, body, model, targetSkin,
    armL:findBone('LeftArm'), armR:findBone('RightArm'),
    legL:findBone('LeftUpLeg'), legR:findBone('RightUpLeg'),
    head:findBone('Head'),
    shadow, mixer, animations:mixer.animations,
    action:'idle', actionTime:0, actionElapsed:0, cooldown:0,
    health:100, meter:0, blocking:false, crouching:false,
    vy:0, hitFlash:0, aiThink:0, move:0, alive:true,
    jumpState:'grounded', jumpHeld:false, jumpAnticipationTimer:0,
    landingTimer:0, jumpImpulse:12.2, jumpOriginSide:0,
    jumpHasClearedOpponent:false, characterHeight,
    rigged:true, externalAssets:true, modelUrl:CHANDRA_KINEMIQ_RIG_URL,
    coreBoneCount:humanoidBones.length, fingerBoneCount:fingerBones.length,
    customPunchClipName:jabClip.name, customPunchFingerTrackCount:jabFingerTrackCount,
    boxingGuardClipName:guardClip.name, customChandraAnimations:installedExtraClips,
    animationDurations:mixer.animationController.actionDurations
  };
  scene.add(root);
  root.updateMatrixWorld(true);
  root.userData.groundContact = createRiggedFloorContact(root, model, targetSkin);
  return root;
}

async function loadRiggedFighter(profile, side) {
  if (!profile?.modelUrl || !gltfLoader || !SkeletonUtils?.retargetClip) {
    return buildFighter(profile, side);
  }

  // Chandra alone uses the KinemIQ GLB that contains his skinned model and jab.
  // Other roster entries retain the original shared 17-bone character path.
  if (profile.id === 1) {
    try {
      const [modelGltf, fightGltf] = await Promise.all([
        loadCharacterGltfWithTimeout(CHANDRA_KINEMIQ_RIG_URL),
        loadCharacterGltfWithTimeout(FIGHT_ANIMATION_RIG_URL)
      ]);
      const [crossClip, uppercutClip] = await Promise.all([
        loadOptionalChandraAnimation(CHANDRA_CROSS_ANIMATION_URL,'Punch_-_cross_right_2'),
        loadOptionalChandraAnimation(CHANDRA_UPPERCUT_ANIMATION_URL,'Punch_-_uppercut')
      ]);
      return buildChandraRiggedFighter(profile, side, modelGltf, fightGltf, {
        cross:crossClip, uppercut:uppercutClip
      });
    } catch (chandraError) {
      profile.chandraRigError = String(chandraError?.stack || chandraError?.message || chandraError);
      console.warn('Chandra KinemIQ rig unavailable; trying the original shared character rig:', chandraError);
    }
  }

  try {
    const [modelGltf, fightGltf] = await Promise.all([
      loadCharacterGltfWithTimeout(profile.modelUrl),
      loadCharacterGltfWithTimeout(FIGHT_ANIMATION_RIG_URL)
    ]);
    return buildRiggedFighter(profile, side, modelGltf, fightGltf);
  } catch (error) {
    console.warn('Falling back to the procedural character for ' + (profile?.name || 'fighter') + ':', error);
    return buildFighter(profile, side);
  }
}

function disposeFighter(f){
  if(!f)return;
  const u=f.userData||{};
  scene.remove(f);
  u.mixer?.stopAllAction?.();
  if(u.externalAssets){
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

function showScreen(name){
  gameState=name;
  document.body.classList.toggle('in-fight',name==='fight');
  el.start.classList.toggle('active',name==='start');
  el.select.classList.toggle('active',name==='select');
  el.hud.classList.toggle('hidden',name!=='fight');
  el.touch.classList.toggle('hidden',name!=='fight'||!isTouchDevice());
  $('footer-note').classList.toggle('hidden',name==='fight');
  if(name!=='fight') {el.canvas.style.opacity=name==='start'||name==='select'?'.32':'1'} else el.canvas.style.opacity='1';
  renderRequested=true;
}
function isTouchDevice(){return ('ontouchstart' in window)||navigator.maxTouchPoints>0}
function updateStageBackdrop(){el.backdrop.className='';el.backdrop.style.background='linear-gradient(180deg,#2b6788 0%,#8fb9bf 48%,#f0d2a2 78%,#7f9388 100%)';$('stage-label').textContent='PLAYGROUND';buildStageEnvironment();}
function rosterCard(p,side){
  const card=document.createElement('button');card.className='roster-card'+((side==='player'?selectedPlayer.id:selectedCpu.id)===p.id?' selected':'');
  const portrait=p.photo?`<img loading="lazy" src="./assets/teachers/${p.photo}" alt="${escapeHtml(p.name)} portrait">`:`<span class="portrait-placeholder">${escapeHtml(p.name.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase())}</span>`;
  card.innerHTML=`<span class="roster-number">${String(p.id).padStart(2,'0')}</span>${portrait}<b>${escapeHtml(p.name)}</b><small>${escapeHtml(p.role)}</small>`;
  card.addEventListener('click',()=>{if(side==='player')selectedPlayer=p;else selectedCpu=p;renderRoster();});
  return card;
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function previewHTML(p){const portrait=p.photo?`<img src="./assets/teachers/${p.photo}" alt="">`:`<span class="preview-placeholder">${escapeHtml(p.name.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase())}</span>`;return `${portrait}<div><b>${escapeHtml(p.name)}</b><small>${escapeHtml(p.role)}</small></div>`}
function renderRoster(){
  el.playerGrid.replaceChildren();el.cpuGrid.replaceChildren();
  roster.forEach(p=>{el.playerGrid.appendChild(rosterCard(p,'player'));el.cpuGrid.appendChild(rosterCard(p,'cpu'))});
  el.playerPreview.innerHTML=previewHTML(selectedPlayer);el.cpuPreview.innerHTML=previewHTML(selectedCpu);
  $('selection-count').textContent=`${roster.length} CHARACTERS AVAILABLE`;
}
function renderOptions(){
  document.querySelectorAll('[data-difficulty]').forEach(b=>b.classList.toggle('selected',b.dataset.difficulty===difficultyKey));
}
function showBanner(text,duration=1100){el.banner.textContent=text;el.banner.classList.remove('hidden');clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>el.banner.classList.add('hidden'),duration)}
function showToast(text,duration=950){el.toast.textContent=text;el.toast.classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.toast.classList.add('hidden'),duration)}
function flashScreen(color='rgba(255,220,140,0.35)',duration=180){
  const div=document.createElement('div');
  div.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:9999;background:'+color+';opacity:0;transition:opacity 60ms ease-out';
  document.body.appendChild(div);
  requestAnimationFrame(()=>{div.style.opacity='1';});
  setTimeout(()=>{div.style.transition='opacity 120ms ease-in';div.style.opacity='0';setTimeout(()=>div.remove(),140);},duration);
}
async function startMatch(){
  if (matchStarting) return;
  matchStarting = true;
  try {
    closeHelp();
    // Validate selections and stage before tearing down any existing match.
    const player = roster.find(p => p.id === selectedPlayer?.id) || null;
    const cpu = roster.find(p => p.id === selectedCpu?.id) || null;
    if (!player || !cpu) {
      throw new Error('Choose both a player and a CPU rival before starting the match.');
    }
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
    disposeSuperSequence();
    if (playerFighter) { disposeFighter(playerFighter); playerFighter = null; }
    if (cpuFighter) { disposeFighter(cpuFighter); cpuFighter = null; }
    clearTimeout(roundTransitionTimer); roundTransitionTimer = null; roundTransitionPending = false;
    roundPlayer = 0; roundCpu = 0; roundNumber = 1; matchOver = false; paused = false; roundTimer = 0; aiTimer = 0;
    keys.clear();
    el.result.classList.add('hidden');
    el.pause.classList.add('hidden');
    // Clear leftover impact particles / timers from an interrupted match.
    for (const e of effects) {
      try { scene.remove(e.mesh); e.mesh.geometry?.dispose?.(); e.mesh.material?.dispose?.(); } catch {}
    }
    effects.length = 0;
    clearTimeout(bannerTimer);
    clearTimeout(toastTimer);
    el.banner.classList.add('hidden');
    el.toast.classList.add('hidden');

    updateStageBackdrop();

    // Load licensed skinned characters and retarget real combat clips before entering the arena.
    el.fightButton.disabled = true;
    el.fightButton.textContent = 'LOADING FIGHTERS...';
    [playerFighter, cpuFighter] = await Promise.all([
      loadRiggedFighter(selectedPlayer, 'left'),
      loadRiggedFighter(selectedCpu, 'right')
    ]);
    if (!playerFighter || !cpuFighter) {
      throw new Error('The fighters could not be created.');
    }
    playerFighter.position.set(-2.45, 0, .12);
    cpuFighter.position.set(2.45, 0, -.12);
    updateFighterFacing(playerFighter, cpuFighter, 0, true);
    updateFighterFacing(cpuFighter, playerFighter, 0, true);

    $('player-name').textContent = selectedPlayer.name.toUpperCase();
    $('cpu-name').textContent = selectedCpu.name.toUpperCase();
    $('player-score').textContent = '0';
    $('cpu-score').textContent = '0';
    updateHUD();
    showScreen('fight');
    showBanner('ROUND 1 · FIGHT!', 1400);
    playTone(420, .12);
  } catch (err) {
    console.error('Scottish Showdown: failed to start match', err);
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
    el.fightButton.disabled = false;
    el.fightButton.innerHTML = 'FIGHT! <span>⚡</span>';
  }
}
function updateHUD(){
  if(!playerFighter||!cpuFighter)return;
  const p=playerFighter.userData,c=cpuFighter.userData;
  $('player-health').style.width=`${Math.max(0,p.health)}%`;$('cpu-health').style.width=`${Math.max(0,c.health)}%`;
  $('player-meter').style.width=`${p.meter}%`;$('cpu-meter').style.width=`${c.meter}%`;
  $('player-score').textContent=String(roundPlayer);$('cpu-score').textContent=String(roundCpu);
  $('round-label').textContent=`ROUND ${roundNumber}`;
  for(let i=1;i<=2;i++){$(`p-round-${i}`).classList.toggle('won',roundPlayer>=i);$(`c-round-${i}`).classList.toggle('won',roundCpu>=i)}
}
function playTone(freq=260,duration=.08,type='triangle'){
  try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.07,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration)}catch{}
}
const CHANDRA_COMBO_INPUT_WINDOW = .48;

function handlePlayerPunchInput(f){
  if(!f?.userData)return false;
  const u=f.userData;
  // This first combo tree is deliberately Chandra-only. Other teachers keep
  // their current actions until their own custom move clips are supplied.
  if(u.profile?.id!==1)return setAction(f,'punch');

  // Buffer timestamps use clamped simulation time so the combo window stays
  // consistent with actionTime and cooldown on slow frames.
  const now=gameTime;
  const recent=(u.punchInputBuffer||[]).filter(item=>now-item.time<=CHANDRA_COMBO_INPUT_WINDOW);
  const last=recent[recent.length-1]?.token||null;
  const low=keys.has('s')||keys.has('arrowdown')||u.crouching;
  const opponent=f===playerFighter?cpuFighter:playerFighter;
  const towardSign=opponent?Math.sign(opponent.position.x-f.position.x):0;
  const toward=(towardSign>0&&(keys.has('d')||keys.has('arrowright')))
    ||(towardSign<0&&(keys.has('a')||keys.has('arrowleft')));

  let resolved='punch';
  let allowFollowup=false;
  let nextBuffer=[];

  // Down + J is the low jab. The next J completes ↓J,J into an uppercut,
  // even if Down is released between the two punches.
  if(last==='DJ'){
    resolved='uppercut';
    allowFollowup=true;
  }else if(low){
    resolved='lowJab';
    nextBuffer=[{token:'DJ',time:now}];
  }else if(toward){
    resolved='forwardPunch';
  }else if(last==='J'&&recent.length>=2&&recent[recent.length-2].token==='J'){
    resolved='uppercut';
    allowFollowup=true;
  }else if(last==='J'){
    resolved='cross';
    allowFollowup=true;
    nextBuffer=[...recent.slice(-1),{token:'J',time:now}];
  }else{
    resolved='punch';
    nextBuffer=[{token:'J',time:now}];
  }

  const accepted=setAction(f,resolved,allowFollowup);
  if(!accepted){
    // Rejected inputs must not corrupt the existing combo buffer.
    return false;
  }
  u.punchInputBuffer=nextBuffer;
  u.lastResolvedPunch=resolved;
  return true;
}

function handlePlayerAttackInput(f,action){
  if(action==='punch')return handlePlayerPunchInput(f);
  return setAction(f,action);
}

function setAction(f,action,allowComboFollowup=false){
  if(!f||(!allowComboFollowup&&f.userData.cooldown>0)||paused||matchOver)return false;
  const u=f.userData;const target=f===playerFighter?cpuFighter:playerFighter;const tu=target?.userData;
  if(action==='super'&&u.meter<100){showToast('SHAKTI METER NOT FULL');return false}
  const animationKey=action==='super'?'superAttack'
    :action==='lowJab'?'punch'
    :action==='forwardPunch'?'cross'
    :action;
  if(['cross','uppercut','forwardPunch'].includes(action)&&!u.mixer.animationController.actions[animationKey]){
    showToast('CHANDRA ' + animationKey.toUpperCase() + ' ANIMATION IS NOT INSTALLED');
    return false;
  }
  const data={
    punch:{damage:7,range:1.62,duration:.24,cool:.34,meter:13,hitTime:.12},
    lowJab:{damage:5,range:1.48,duration:.82,cool:.32,meter:11,hitTime:.15},
    cross:{damage:9,range:1.78,duration:.94,cool:.40,meter:15,hitTime:.28},
    uppercut:{damage:12,range:1.58,duration:1.04,cool:.52,meter:18,hitTime:.42},
    forwardPunch:{damage:13,range:1.92,duration:.94,cool:.56,meter:18,hitTime:.34},
    kick:{damage:10,range:1.82,duration:.32,cool:.5,meter:16,hitTime:.17},
    grab:{damage:13,range:1.45,duration:.38,cool:.62,meter:18,hitTime:.2},
    super:{damage:24,range:2.65,duration:.72,cool:1.1,meter:0,hitTime:.31}
  }[action];
  u.action=action;
  u.actionTime=u.rigged?(u.animationDurations?.[animationKey]??RIGGED_ACTION_SECONDS[animationKey]??data.duration):data.duration;
  if(action==='super'&&u.profile?.superDuration)u.actionTime=Math.max(u.actionTime,u.profile.superDuration);
  u.cooldown=data.cool;u.actionDone=false;
  if(action==='super')u.meter=0;
  const customSuper=action==='super'?startCharacterSuper(f,target):false;
  if(tu&&Math.abs(f.position.x-target.position.x)<=data.range){
    const hitHeight=Math.abs(f.position.y-target.position.y)<1.15;
    if(hitHeight){
      let damage=data.damage;
      if(tu.blocking&&action!=='grab'&&action!=='super')damage*=.15;
      else if(tu.blocking&&action==='super')damage*=.08;
      else if(tu.blocking&&action==='grab')damage*=1;
      if(damage>1){
        tu.health=Math.max(0,tu.health-damage);tu.hitFlash=.2;tu.action='hit';tu.actionTime=tu.rigged?.48:.24;tu.vy=action==='super'?1.25:.35;
        u.meter=Math.min(100,u.meter+data.meter);
        spawnImpact(target.position.clone().add(new THREE.Vector3(0,1.55,.5)),action==='super');
        if(action==='super'&&!customSuper)showBanner(u.profile.superName||'SPECIAL MOVE!',900);
        else if(action==='grab')showToast('GRAB CONNECTED');
        playTone(action==='super'?110:action==='kick'?170:220,action==='super'?.28:.08,action==='super'?'sawtooth':'triangle');
      }else{showToast('BLOCKED!');playTone(130,.05)}
    }
  }
  updateHUD();return true;
}
function spawnImpact(pos,big=false){
  const count=big?22:9;
  const colors=big?[0xffd16b,0x5ce0d1,0xffffff]:[0xffd16b,0xffffff];
  for(let i=0;i<count;i++){
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(big?.065:.04,7,6),new THREE.MeshBasicMaterial({color:colors[i%colors.length]}));mesh.position.copy(pos);scene.add(mesh);
    effects.push({mesh,v:new THREE.Vector3((Math.random()-.5)*(big?5:3),Math.random()*(big?4:2.5),(Math.random()-.5)*2),life:big?.5:.3});
  }
  if(big){const ring=new THREE.Mesh(new THREE.TorusGeometry(.6,.06,8,32),new THREE.MeshBasicMaterial({color:0xffcd70,transparent:true,opacity:.95}));ring.position.copy(pos);ring.rotation.x=Math.PI/2;scene.add(ring);effects.push({mesh:ring,v:new THREE.Vector3(0,0,0),life:.45,ring:true})}
  if(big)flashScreen('rgba(255,210,120,0.45)',200);
}
function updateEffects(dt){for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.life-=dt;if(e.ring){e.mesh.scale.multiplyScalar(1+dt*3);e.mesh.material.opacity=Math.max(0,e.life/.45)}else{e.mesh.position.addScaledVector(e.v,dt);e.v.y-=6*dt;e.mesh.material.opacity=Math.max(0,e.life/.5)}if(e.life<=0){scene.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();effects.splice(i,1)}}}

// Original character-specific cinematic supers. These are built from Three.js
// primitives and original choreography; they do not reuse FightKaro assets.
function makeSuperLabel(text,color='#fff0c9'){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=220;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,1024,220);
  ctx.textAlign='center';ctx.textBaseline='middle';
  const fontSize=text.length>26?54:text.length>18?70:88;
  ctx.font='900 '+fontSize+'px Arial';
  ctx.lineWidth=12;ctx.strokeStyle='rgba(34,16,10,.86)';
  ctx.shadowColor='#ff8c24';ctx.shadowBlur=22;
  ctx.strokeText(text,512,112);
  ctx.fillStyle=color;ctx.fillText(text,512,112);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
    map:texture,transparent:true,depthWrite:false,depthTest:false
  }));
  sprite.scale.set(4.3,.92,1);
  return sprite;
}
function makeSuperRing(parent,radius,color,tube=.045){
  const mesh=new THREE.Mesh(
    new THREE.TorusGeometry(radius,tube,8,56),
    new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false})
  );
  mesh.rotation.x=Math.PI/2;
  parent.add(mesh);
  return mesh;
}
function disposeSuperSequence(){
  if(!activeSuperSequence)return;
  const group=activeSuperSequence.group;
  scene.remove(group);
  group.traverse(node=>{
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
}
function buildKesariSequence(owner,target){
  const group=new THREE.Group();
  const x=(owner.position.x+target.position.x)*.5;
  const z=(owner.position.z+target.position.z)*.5-.35;
  group.position.set(x,0,z);
  scene.add(group);

  const tin=new THREE.Group();
  tin.position.set(-.42,.12,0);
  group.add(tin);
  const tinBody=new THREE.Mesh(
    new THREE.CylinderGeometry(.43,.43,.94,32),
    new THREE.MeshStandardMaterial({color:0xb51f2c,metalness:.48,roughness:.3})
  );
  tinBody.position.y=.63;tinBody.castShadow=true;tin.add(tinBody);
  const tinTop=new THREE.Mesh(
    new THREE.CylinderGeometry(.45,.45,.10,32),
    new THREE.MeshStandardMaterial({color:0xe9b84d,metalness:.72,roughness:.23})
  );
  tinTop.position.y=1.13;tin.add(tinTop);
  const tinBase=new THREE.Mesh(
    new THREE.TorusGeometry(.41,.035,8,40),
    new THREE.MeshStandardMaterial({color:0xf4d17a,metalness:.7,roughness:.24})
  );
  tinBase.position.y=.18;tin.add(tinBase);
  const tinLabel=makeSuperLabel('KESARI','#ffe6a4');
  tinLabel.position.set(0,.67,.445);tinLabel.scale.set(1.18,.34,1);tin.add(tinLabel);

  const plume=new THREE.Mesh(
    new THREE.ConeGeometry(.48,1.55,20,1,true),
    new THREE.MeshBasicMaterial({color:0xff8b20,transparent:true,opacity:.34,side:THREE.DoubleSide,depthWrite:false})
  );
  plume.position.set(-.42,2.02,0);group.add(plume);
  const rings=[
    makeSuperRing(group,.72,0xffbd42,.055),
    makeSuperRing(group,1.06,0xe95728,.035),
    makeSuperRing(group,.54,0xffe39a,.025)
  ];
  rings[0].position.set(-.42,.25,0);
  rings[1].position.set(-.42,.72,0);
  rings[2].position.set(-.42,1.2,0);
  const shock=makeSuperRing(group,.7,0xffc64d,.085);
  shock.position.set(-.42,.12,0);
  shock.scale.setScalar(.12);

  const particleCount=64;
  const particles=new THREE.InstancedMesh(
    new THREE.SphereGeometry(.052,8,7),
    new THREE.MeshBasicMaterial({color:0xff9d24}),
    particleCount
  );
  particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(particles);
  const label=makeSuperLabel('BOLO ZUBAAN KESARI!','#ffe8a5');
  label.position.set(0,3.55,-.05);group.add(label);
  const dummy=new THREE.Object3D();

  return {key:'kesari',name:'BOLO ZUBAAN KESARI',group,owner,target,duration:3.85,elapsed:0,
    tin,plume,rings,shock,particles,particleCount,label,dummy};
}
function buildDahiChuraSequence(owner,target){
  const group=new THREE.Group();
  const x=(owner.position.x+target.position.x)*.5;
  const z=(owner.position.z+target.position.z)*.5-.38;
  group.position.set(x,0,z);
  scene.add(group);

  const bowl=new THREE.Group();
  bowl.position.set(-.5,.06,.08);group.add(bowl);
  const profile=[
    new THREE.Vector2(0,.06),new THREE.Vector2(.38,.06),new THREE.Vector2(.58,.13),
    new THREE.Vector2(.76,.39),new THREE.Vector2(.79,.47),new THREE.Vector2(.71,.45),
    new THREE.Vector2(.62,.26),new THREE.Vector2(.43,.16),new THREE.Vector2(0,.16)
  ];
  const bowlMesh=new THREE.Mesh(
    new THREE.LatheGeometry(profile,36),
    new THREE.MeshStandardMaterial({color:0x9a5734,metalness:.42,roughness:.32,side:THREE.DoubleSide})
  );
  bowlMesh.castShadow=true;bowl.add(bowlMesh);
  const rim=new THREE.Mesh(
    new THREE.TorusGeometry(.77,.055,10,48),
    new THREE.MeshStandardMaterial({color:0xe9bd78,metalness:.62,roughness:.25})
  );
  rim.rotation.x=Math.PI/2;rim.position.y=.46;bowl.add(rim);
  const curd=new THREE.Mesh(
    new THREE.SphereGeometry(.63,28,18),
    new THREE.MeshStandardMaterial({color:0xfff8e8,roughness:.28,metalness:.01})
  );
  curd.scale.set(1,.20,1);curd.position.y=.34;bowl.add(curd);
  const curdSwirl=makeSuperRing(bowl,.47,0xffdf9b,.035);
  curdSwirl.position.y=.39;

  const spoon=new THREE.Group();
  spoon.position.set(.65,.42,.12);group.add(spoon);
  const handle=new THREE.Mesh(
    new THREE.CylinderGeometry(.035,.045,.95,12),
    new THREE.MeshStandardMaterial({color:0xd7dce1,metalness:.83,roughness:.2})
  );
  handle.position.y=.47;spoon.add(handle);
  const spoonHead=new THREE.Mesh(
    new THREE.SphereGeometry(.19,16,12),
    new THREE.MeshStandardMaterial({color:0xe3e5e7,metalness:.78,roughness:.2})
  );
  spoonHead.scale.set(.82,.42,1);spoonHead.position.y=1.0;spoon.add(spoonHead);

  const flakeCount=76;
  const flakes=new THREE.InstancedMesh(
    new THREE.SphereGeometry(.058,7,6),
    new THREE.MeshStandardMaterial({color:0xe9c58e,roughness:.82}),
    flakeCount
  );
  flakes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(flakes);
  const targetBall=new THREE.Mesh(
    new THREE.SphereGeometry(1,28,22),
    new THREE.MeshStandardMaterial({
      color:0xfff9eb,transparent:true,opacity:0,roughness:.55,
      metalness:0,depthWrite:false
    })
  );
  targetBall.scale.set(.1,.1,.1);group.add(targetBall);
  const ballFlakes=new THREE.InstancedMesh(
    new THREE.SphereGeometry(.052,7,6),
    new THREE.MeshBasicMaterial({color:0xe8c18b,transparent:true,opacity:0}),
    30
  );
  ballFlakes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(ballFlakes);
  const wave=makeSuperRing(group,.9,0xfff0cf,.07);
  wave.position.set(-.5,.12,.08);wave.scale.setScalar(.15);
  const label=makeSuperLabel('DAHI CHURA!','#fff5d9');
  label.position.set(0,3.55,-.05);group.add(label);
  const quip=makeSuperLabel('PEHLE DAHI-CHURA, PHIR MUQABALA!','#fff5d9');
  quip.scale.set(4.85,.72,1);quip.position.set(0,2.62,-.08);quip.material.opacity=0;group.add(quip);
  const dummy=new THREE.Object3D();

  return {key:'dahi-chura',name:'DAHI CHURA',group,owner,target,duration:4.05,elapsed:0,
    bowl,spoon,curdSwirl,flakes,flakeCount,targetBall,ballFlakes,wave,label,quip,dummy};
}
function startCharacterSuper(owner,target){
  const key=owner?.userData?.profile?.superKey;
  if(key!=='kesari'&&key!=='dahi-chura')return false;
  disposeSuperSequence();
  activeSuperSequence=key==='kesari'
    ?buildKesariSequence(owner,target||owner)
    :buildDahiChuraSequence(owner,target||owner);
  // Keep the fighter's authored super pose duration independent from the
  // longer prop choreography; the cinematic sequence owns its own clock.
  activeSuperSequence.lastTimestamp=performance.now()/1000;
  showBanner(activeSuperSequence.name,2600);
  playTone(key==='kesari'?145:185,.42,'sawtooth');
  return true;
}
function updateSuperSequence(now){
  const s=activeSuperSequence;
  if(!s)return;
  // requestAnimationFrame timestamps use the same monotonic clock as
  // performance.now(). Do not use the gameplay dt, which is capped at 33 ms
  // and makes cinematics run in slow motion on low-FPS hardware.
  if(paused){
    s.lastTimestamp=now;
    return;
  }
  const previous=s.lastTimestamp??now;
  s.elapsed+=Math.max(0,now-previous);
  s.lastTimestamp=now;
  const t=s.elapsed;
  const ease=Math.min(1,t/.62);
  const easeOut=1-Math.pow(1-ease,3);

  if(s.key==='kesari'){
    s.tin.scale.setScalar(easeOut);
    s.tin.position.y=.12+Math.sin(t*4.1)*.075;
    s.tin.rotation.y=t*2.5;
    s.plume.scale.set(.55+Math.sin(t*5)*.08,Math.min(1.35,t/1.1),.55+Math.sin(t*5)*.08);
    s.plume.material.opacity=Math.max(0,.34-Math.max(0,t-2.6)*.28);
    s.rings.forEach((ring,index)=>{
      ring.rotation.z=(index%2?1:-1)*t*(1.8+index*.45);
      ring.scale.setScalar(.82+Math.sin(t*4+index)*.12);
      ring.material.opacity=Math.max(0,.88-Math.max(0,t-2.55)*.72);
    });
    const burst=Math.min(1,Math.max(0,(t-1.72)/.62));
    for(let i=0;i<s.particleCount;i++){
      const angle=(i/s.particleCount)*Math.PI*2+t*(2.1+(i%5)*.08);
      const rise=(i*.618+t*.72)%1;
      const radius=.58+.22*Math.sin(i*1.7+t*2)+burst*1.95;
      s.dummy.position.set(-.42+Math.cos(angle)*radius,.35+rise*(2.25+burst*.8),Math.sin(angle)*radius*.56);
      const size=.72+.42*Math.sin(i*3.2+t*5);
      s.dummy.scale.setScalar(Math.max(.18,size));
      s.dummy.rotation.set(angle,t+i*.2,angle*.5);
      s.dummy.updateMatrix();s.particles.setMatrixAt(i,s.dummy.matrix);
    }
    s.particles.instanceMatrix.needsUpdate=true;
    s.shock.scale.setScalar(.12+burst*2.9);
    s.shock.material.opacity=Math.max(0,.92-burst*.82);
    s.label.position.y=3.25+Math.sin(t*3)*.08;
    s.label.material.opacity=Math.max(0,1-Math.max(0,t-3.05)*1.2);
  }else if(s.key==='dahi-chura'){
    s.bowl.scale.setScalar(easeOut);
    s.bowl.position.y=.06+Math.sin(t*3.3)*.055;
    s.curdSwirl.rotation.z=t*2.8;
    s.spoon.rotation.z=-.7+Math.sin(t*3.6)*.55;
    s.wave.scale.setScalar(.15+Math.min(1,Math.max(0,(t-1.35)/.6))*2.4);
    s.wave.material.opacity=Math.max(0,.88-Math.max(0,t-2.9)*.8);
    const burst=Math.min(1,Math.max(0,(t-1.2)/1.1));
    for(let i=0;i<s.flakeCount;i++){
      const angle=(i/s.flakeCount)*Math.PI*2+t*(1.6+(i%7)*.035);
      const height=(i*.381+t*.9)%1;
      const radius=.62+.20*Math.sin(i*2.2+t*2)+burst*1.1;
      s.dummy.position.set(-.5+Math.cos(angle)*radius,.45+height*(1.8+burst*.9),.08+Math.sin(angle)*radius*.66);
      s.dummy.scale.set(.7,1.15,.44);
      s.dummy.rotation.set(angle*.4,t*2+i,angle);
      s.dummy.updateMatrix();s.flakes.setMatrixAt(i,s.dummy.matrix);
    }
    s.flakes.instanceMatrix.needsUpdate=true;
    const target=s.target;
    if(target){
      s.targetBall.position.set(target.position.x-s.group.position.x,1.28,target.position.z-s.group.position.z);
      const cage=Math.min(1.32,Math.max(.08,(t-1.15)*1.05));
      s.targetBall.scale.set(cage,cage*1.12,cage);
      s.targetBall.material.opacity=t<1.35?0:t<2.3?.58:Math.max(0,.58-(t-2.3)*.62);
      for(let i=0;i<30;i++){
        const y=1.28+Math.sin(i*2.41)*.82;
        const ringRadius=Math.sqrt(Math.max(.08,1-Math.pow((y-1.28)/.96,2)))*cage;
        const angle=i*2.399+t*1.8;
        s.dummy.position.set(
          s.targetBall.position.x+Math.cos(angle)*ringRadius,
          y,
          s.targetBall.position.z+Math.sin(angle)*ringRadius
        );
        s.dummy.scale.setScalar(t<1.35?0.01:.85);
        s.dummy.rotation.set(angle,t,0);
        s.dummy.updateMatrix();s.ballFlakes.setMatrixAt(i,s.dummy.matrix);
      }
      s.ballFlakes.instanceMatrix.needsUpdate=true;
      s.ballFlakes.material.opacity=s.targetBall.material.opacity>0?.95:0;
    }
    s.label.position.y=3.25+Math.sin(t*3.4)*.09;
    s.label.material.opacity=Math.max(0,1-Math.max(0,t-3.25)*1.25);
    const quipIn=Math.min(1,Math.max(0,(t-2.05)*3));
    const quipOut=Math.min(1,Math.max(0,(s.duration-t)*2));
    s.quip.position.y=2.62+Math.sin(t*4.2)*.045;
    s.quip.material.opacity=Math.min(quipIn,quipOut);
  }

  if(t>=s.duration)disposeSuperSequence();
}
const JUMP_GRAVITY=18.5;
const JUMP_IMPULSE=12.2;
const JUMP_ANTICIPATION=.12;
const LANDING_RECOVERY=.28;
const FIGHTER_GROUND_SEPARATION=.74;
const JUMP_CLEARANCE_MARGIN=.14;

function beginFighterJump(f,impulse=JUMP_IMPULSE){
  if(!f||!f.userData)return false;
  const u=f.userData;
  if(u.jumpState!=='grounded'||u.blocking||u.crouching)return false;
  const opponent=f===playerFighter?cpuFighter:playerFighter;
  u.jumpState='anticipation';
  u.jumpAnticipationTimer=JUMP_ANTICIPATION;
  u.jumpImpulse=impulse;
  u.jumpOriginSide=opponent?Math.sign(f.position.x-opponent.position.x):0;
  u.jumpHasClearedOpponent=false;
  u.vy=0;
  u.move=0;
  return true;
}

function updateFighterVertical(f,dt){
  const u=f.userData;
  if(u.jumpState==='anticipation'){
    u.jumpAnticipationTimer-=dt;
    if(u.jumpAnticipationTimer<=0){
      u.jumpState='airborne';
      u.vy=u.jumpImpulse;
    }
  }
  if(u.jumpState==='airborne'){
    u.vy-=JUMP_GRAVITY*dt;
    f.position.y=Math.max(0,f.position.y+u.vy*dt);
    if(f.position.y<=0){
      f.position.y=0;
      u.vy=0;
      u.jumpState='landing';
      u.landingTimer=LANDING_RECOVERY;
      u.jumpOriginSide=0;
      u.jumpHasClearedOpponent=false;
    }
  }else if(u.jumpState==='landing'){
    u.landingTimer-=dt;
    if(u.landingTimer<=0)u.jumpState='grounded';
  }
  // A defensive world-root clamp covers every grounded/recovery state as well
  // as the airborne landing path above.
  if(f.position.y<0){
    f.position.y=0;
    if(u.vy<0)u.vy=0;
  }
}

function playerInput(dt){
  if(!playerFighter)return;
  const f=playerFighter,u=f.userData;
  const left=keys.has('a')||keys.has('arrowleft');
  const right=keys.has('d')||keys.has('arrowright');
  const up=keys.has('w')||keys.has('arrowup');
  const down=keys.has('s')||keys.has('arrowdown');

  if(!up)u.jumpHeld=false;
  else if(!u.jumpHeld){
    u.jumpHeld=true;
    beginFighterJump(f);
  }

  u.blocking=keys.has('shift')&&u.jumpState==='grounded';
  u.crouching=down&&!u.blocking&&u.jumpState==='grounded';
  let move=0;
  if(left&&!right)move=-1;
  else if(right&&!left)move=1;

  const canMove=!u.blocking&&!u.crouching&&u.jumpState!=='anticipation';
  if(canMove&&move!==0){
    const speed=u.jumpState==='airborne'?4.15:3.45;
    f.position.x+=move*speed*dt;
    u.move=move;
  }else{
    u.move=0;
  }
  f.position.x=THREE.MathUtils.clamp(f.position.x,-5.75,5.75);
}
function cpuAI(dt){
  if(!cpuFighter||!playerFighter)return;
  const f=cpuFighter,u=f.userData,p=playerFighter.userData;
  const d=playerFighter.position.x-f.position.x;
  u.aiThink-=dt;

  if(u.aiThink<=0&&u.cooldown<=.05&&u.jumpState==='grounded'){
    const cfg=difficulties[difficultyKey];
    u.aiThink=cfg.think*(.68+Math.random()*.7);
    u.move=0;
    u.blocking=false;
    u.crouching=false;
    const dist=Math.abs(d);
    const toward=Math.sign(d);
    if(dist>cfg.range+.2){
      u.move=toward;
    }else if(Math.random()<cfg.blockChance&&p.action!=='idle'&&p.actionTime>0){
      u.blocking=true;
    }else if(dist>1.15&&dist<3.2&&Math.random()<.12){
      if(beginFighterJump(f,11.8))u.move=toward;
    }else if(Math.random()<cfg.attackChance){
      const r=Math.random();
      let action=r<.48?'punch':r<.82?'kick':r<.94?'grab':'super';
      if(action==='super'&&u.meter<100)action='kick';
      setAction(f,action);
    }else if(dist>1.4){
      u.move=toward;
    }
  }

  if(u.jumpState==='anticipation')u.move=0;
  if(u.move!==0&&u.jumpState!=='anticipation'){
    const speed=u.jumpState==='airborne'?4.0:2.6*(difficultyKey==='hard'?1.12:1);
    f.position.x+=u.move*speed*dt;
  }
  f.position.x=THREE.MathUtils.clamp(f.position.x,-5.75,5.75);
}
function animateModel(f,time,dt){
  if(!f)return;
  const u=f.userData;
  u.cooldown=Math.max(0,u.cooldown-dt);
  u.actionTime=Math.max(0,u.actionTime-dt);
  u.hitFlash=Math.max(0,u.hitFlash-dt);
  if(u.actionTime<=0&&['punch','lowJab','cross','forwardPunch','uppercut','kick','grab','super','hit','victory','defeat'].includes(u.action)){
    u.action='idle';
  }

  updateFighterVertical(f,dt);
  const moving=Math.abs(u.move)>.01;
  const crouch=u.crouching&&u.jumpState==='grounded';
  // Rigged idle clips already pose the torso. Keep their root at court level;
  // the procedural fallback gets a small upward-only breathing bob. Crouching
  // must bend/scale the pose, not translate the whole shoe/foot rig below floor.
  u.body.position.y=u.rigged?0:Math.max(0,Math.sin(time*3.3+(u.side==='left'?0:1))*.018);
  u.body.scale.y=crouch?.88:1;
  if(u.head&&!u.rigged)u.head.rotation.z=Math.sin(time*1.7)*.018;

  const controller=u.mixer.animationController;
  if(u.jumpState==='anticipation'){
    controller.play('jumpAnticipation',.08);
  }else if(u.action==='hit'&&u.jumpState==='airborne'){
    controller.play('airborneHit',.06);
  }else if(u.action==='punch'||u.action==='lowJab'){
    controller.play('punch',.07);
  }else if(u.action==='cross'||u.action==='forwardPunch'){
    controller.play('cross',.08);
  }else if(u.action==='uppercut'){
    controller.play('uppercut',.08);
  }else if(u.action==='kick'){
    controller.play('kick',.07);
  }else if(u.action==='grab'){
    controller.play('grab',.08);
  }else if(u.action==='super'){
    controller.play('superAttack',.08);
  }else if(u.action==='hit'){
    controller.play('hitReaction',.06);
  }else if(u.action==='victory'){
    controller.play('victory',.10);
  }else if(u.action==='defeat'){
    controller.play('defeat',.10);
  }else if(u.jumpState==='landing'){
    controller.play('landing',.06);
  }else if(u.jumpState==='airborne'){
    controller.play(u.vy>0?'jumpRise':'airborneMovement',.08);
  }else if(u.blocking){
    controller.play('blocking',.08);
  }else if(crouch){
    controller.play('crouching',.08);
  }else if(moving){
    const forwardSign=Math.sign(Math.sin(f.rotation.y))||1;
    controller.play(u.move*forwardSign>0?'walkForward':'walkBackward',.12);
  }else{
    controller.play('idleCombat',.16);
  }

  u.mixer.update(dt);
  keepRiggedFeetAboveFloor(f);
  if(u.hitFlash>0){
    u.body.traverse(o=>{
      if(o.isMesh&&o.material&&o.material.emissive){
        o.material.emissive.setHex(0x44120a);
        o.material.emissiveIntensity=u.hitFlash*3;
      }
    });
  }
  u.shadow.position.y=.026-f.position.y;
  u.shadow.material.opacity=.32-f.position.y*.07;
  u.shadow.scale.set(1.2+f.position.y*.06,.65+f.position.y*.06,1);
}

function enforceJumpClearance(jumper,opponent){
  if(!jumper||!opponent)return;
  const u=jumper.userData,other=opponent.userData;
  if(u.jumpState!=='airborne'||!u.jumpOriginSide||u.jumpHasClearedOpponent)return;

  const opponentTop=opponent.position.y+(other.characterHeight||2.8);
  const requiredFeetHeight=opponentTop+JUMP_CLEARANCE_MARGIN;
  const signedDistance=(jumper.position.x-opponent.position.x)*u.jumpOriginSide;

  if(jumper.position.y<requiredFeetHeight){
    if(signedDistance<FIGHTER_GROUND_SEPARATION){
      jumper.position.x=opponent.position.x+u.jumpOriginSide*FIGHTER_GROUND_SEPARATION;
      u.move=0;
    }
  }else if(signedDistance<-.12){
    // Once the fighter has cleared the opponent's full body, do not pull them back
    // when the jump descends. This is the one-way pass-over gate.
    u.jumpHasClearedOpponent=true;
  }
}
function scheduleRoundTransition(){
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
function endRound(winner){
  if(roundTimer>0||matchOver)return;roundTimer=2.35;
  if(winner==='player')roundPlayer++;else roundCpu++;
  const winningFighter=winner==='player'?playerFighter:cpuFighter;
  const losingFighter=winner==='player'?cpuFighter:playerFighter;
  for(const f of [winningFighter,losingFighter]){
    if(f?.userData){f.userData.move=0;f.userData.blocking=false;f.userData.crouching=false;f.userData.cooldown=0}
  }
  if(winningFighter?.userData){winningFighter.userData.action='victory';winningFighter.userData.actionTime=RIGGED_ACTION_SECONDS.victory||1}
  if(losingFighter?.userData){losingFighter.userData.action='defeat';losingFighter.userData.actionTime=RIGGED_ACTION_SECONDS.defeat||1.05}
  updateHUD();showBanner(winner==='player'?'ROUND WON!':'ROUND LOST',1800);playTone(winner==='player'?520:130,.3,'sawtooth');
  if(roundPlayer>=2||roundCpu>=2)matchOver=true;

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
  playerFighter.userData.health=100;
  cpuFighter.userData.health=100;
  playerFighter.userData.meter=0;
  cpuFighter.userData.meter=0;
  playerFighter.position.set(-2.45,0,.12);
  cpuFighter.position.set(2.45,0,-.12);
  updateFighterFacing(playerFighter,cpuFighter,0,true);
  updateFighterFacing(cpuFighter,playerFighter,0,true);
  for(const f of [playerFighter,cpuFighter]){
    const u=f.userData;
    u.cooldown=0;
    u.action='idle';
    u.actionTime=0;
    u.actionElapsed=0;
    u.vy=0;
    u.jumpState='grounded';
    u.jumpHeld=false;
    u.jumpAnticipationTimer=0;
    u.landingTimer=0;
    u.jumpOriginSide=0;
    u.jumpHasClearedOpponent=false;
    u.blocking=false;
    u.crouching=false;
    u.move=0;
    u.mixer.animationController.play('idleCombat',.05);
  }
  updateHUD();
  showBanner(`ROUND ${roundNumber} · FIGHT!`,1300);
}
function finishMatch(){
  if(!matchOver||!playerFighter||!cpuFighter)return;
  if(!el.result.classList.contains('hidden'))return;
  disposeSuperSequence();
  if(roundTransitionTimer!==null){clearTimeout(roundTransitionTimer);roundTransitionTimer=null;}
  roundTransitionPending=false;
  roundTimer=0;
  showScreen('fight');el.touch.classList.add('hidden');
  $('result-kicker').textContent='MATCH COMPLETE';const won=roundPlayer>roundCpu;
  $('result-title').textContent=won?'YOU WIN!':'CPU WINS!';$('result-subtitle').textContent=won?'The arena belongs to you.':'The rival takes this round. Call for a rematch.';
  $('result-player-score').textContent=roundPlayer;$('result-cpu-score').textContent=roundCpu;
  $('result-player-name').textContent=selectedPlayer.name.toUpperCase();$('result-cpu-name').textContent=selectedCpu.name.toUpperCase();
  el.result.classList.remove('hidden');
}
function updateGame(dt,time){
  if(gameState!=='fight'||paused||!playerFighter||!cpuFighter)return;
  if(roundTimer>0){
    // Continue skeletal one-shots during the short round-result hold.
    animateModel(playerFighter,time,dt);
    animateModel(cpuFighter,time,dt);
    roundTimer=Math.max(0,roundTimer-dt);
    if(roundTimer<=0){
      if(matchOver)finishMatch();
      else advanceRound();
    }
    return;
  }
  if(matchOver){finishMatch();return;}

  playerInput(dt);
  cpuAI(dt);
  animateModel(playerFighter,time,dt);
  animateModel(cpuFighter,time,dt);

  // Airborne fighters may only pass through the opponent after their feet clear
  // the opponent's measured head height. Below that height, horizontal movement
  // is held at a safe capsule-like separation instead of visually cutting through.
  enforceJumpClearance(playerFighter,cpuFighter);
  enforceJumpClearance(cpuFighter,playerFighter);

  const dx=cpuFighter.position.x-playerFighter.position.x;
  const playerGrounded=playerFighter.userData.jumpState==='grounded'||playerFighter.userData.jumpState==='landing';
  const cpuGrounded=cpuFighter.userData.jumpState==='grounded'||cpuFighter.userData.jumpState==='landing';
  if(playerGrounded&&cpuGrounded&&Math.abs(dx)<FIGHTER_GROUND_SEPARATION){
    const push=(dx===0?1:Math.sign(dx))*((FIGHTER_GROUND_SEPARATION-Math.abs(dx))*.5);
    playerFighter.position.x-=push;
    cpuFighter.position.x+=push;
  }

  playerFighter.position.x=THREE.MathUtils.clamp(playerFighter.position.x,-5.75,5.75);
  cpuFighter.position.x=THREE.MathUtils.clamp(cpuFighter.position.x,-5.75,5.75);
  updateFighterFacing(playerFighter,cpuFighter,dt);
  updateFighterFacing(cpuFighter,playerFighter,dt);
  if(playerFighter.userData.health<=0)endRound('cpu');
  else if(cpuFighter.userData.health<=0)endRound('player');
  updateHUD();
}
function updateCamera(dt){
  const targetFov=activeSuperSequence?28.5:31.5;
  if(Math.abs(camera.fov-targetFov)>.02){camera.fov=THREE.MathUtils.damp(camera.fov,targetFov,3.2,dt);camera.updateProjectionMatrix();}
  if(!playerFighter||!cpuFighter)return;
  const mid=(playerFighter.position.x+cpuFighter.position.x)*.5;
  const spread=Math.abs(playerFighter.position.x-cpuFighter.position.x);
  const targetX=THREE.MathUtils.clamp(mid,-1.35,1.35);
  const jumpHeight=Math.max(playerFighter.position.y,cpuFighter.position.y,0);
  // Track most of the jump arc so the whole fighter remains visible.
  // The old 0.22/0.25 follow left airborne characters clipped above the screen.
  const jumpFollow=jumpHeight*.72;
  camera.position.x=THREE.MathUtils.damp(camera.position.x,targetX,3.2,dt);
  camera.position.y=2.98+jumpFollow+(spread>5.5?.18:0);
  camera.position.z=14.9-(spread>5.5?.35:0);
  camera.lookAt(targetX,1.3+jumpFollow,-.75);
}
let renderRequested=true,shadowFrame=0,renderQuality=1,slowRenderFrames=0;
let bloomEnabled=(!navigator.webdriver||new URLSearchParams(location.search).has('bloom'))&&!!composer,fastRenderFrames=0;
function frame(t){
  requestAnimationFrame(frame);
  const time=t/1000;const rawDt=(t-lastTime)/1000;const dt=Math.min(.033,rawDt||.016);lastTime=t;gameTime+=dt;
  updateGame(dt,time);updateEffects(dt);updateSuperSequence(time);updateCamera(dt);updateStageAmbient(time);
  // Render continuously only during live combat. Menu and loading screens keep
  // the last scene frame, so their CPU/GPU time goes to asset loading instead.
  const live=gameState==='fight'&&!paused;
  if(live){
    // Low-end GPUs (and software WebGL) drop render scale in two small steps
    // when frames stay very slow, keeping controls responsive at 80% resolution.
    if(rawDt>.085){slowRenderFrames++;fastRenderFrames=0;}else{slowRenderFrames=Math.max(0,slowRenderFrames-1);fastRenderFrames++;}
    if(slowRenderFrames>=8&&renderQuality>.9){
      renderQuality=Math.max(.9,renderQuality-.1);slowRenderFrames=0;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2)*renderQuality);
      if(composer)composer.setSize(window.innerWidth,window.innerHeight);
    }
    // Disable the expensive bloom pass on slow (software) renderers, and bring
    // it back once the machine sustains a smooth frame rate for a while.
    if(composer&&!navigator.webdriver){
      if(bloomEnabled&&slowRenderFrames>=15){bloomEnabled=false;fastRenderFrames=0;}
      else if(!bloomEnabled&&fastRenderFrames>=120){bloomEnabled=true;}
    }
  }
  if(live||renderRequested){
    shadowFrame++;
    if(renderRequested||shadowFrame%2===0)renderer.shadowMap.needsUpdate=true;
    if(bloomEnabled&&composer)composer.render();else renderer.render(scene,camera);
    renderRequested=false;
  }
}
requestAnimationFrame(frame);

function setPause(value){
  if(value&&roundTransitionTimer!==null){clearTimeout(roundTransitionTimer);roundTransitionTimer=null;}
  paused=value;
  el.pause.classList.toggle('hidden',!value);
  keys.clear();
  if(!value&&roundTransitionPending&&roundTransitionTimer===null)scheduleRoundTransition();
}
function openHelp(){el.help.classList.remove('hidden')}
function closeHelp(){el.help.classList.add('hidden')}
$('start-button').addEventListener('click',()=>{renderRoster();renderOptions();showScreen('select')});
$('how-button').addEventListener('click',openHelp);$('select-help').addEventListener('click',openHelp);$('close-help').addEventListener('click',closeHelp);
$('back-start').addEventListener('click',()=>showScreen('start'));
$('fight-button').addEventListener('click',()=>{ startMatch(); });
document.querySelectorAll('[data-difficulty]').forEach(b=>b.addEventListener('click',()=>{difficultyKey=b.dataset.difficulty;renderOptions()}));
$('pause-button').addEventListener('click',()=>setPause(true));$('resume-button').addEventListener('click',()=>setPause(false));
$('quit-button').addEventListener('click',()=>{setPause(false);disposeSuperSequence();el.result.classList.add('hidden');showScreen('select');renderRoster();renderOptions()});
$('rematch-button').addEventListener('click',()=>{el.result.classList.add('hidden');startMatch()});
$('result-select-button').addEventListener('click',()=>{disposeSuperSequence();el.result.classList.add('hidden');showScreen('select');renderRoster();renderOptions()});

const keyAliases={' ':'space'};
window.addEventListener('keydown',e=>{
  const k=keyAliases[e.key]||e.key.toLowerCase();
  if(['arrowleft','arrowright','arrowup','arrowdown',' '].includes(e.key.toLowerCase()))e.preventDefault();
  if(e.key==='Escape'){
    if(!el.help.classList.contains('hidden'))closeHelp();else if(gameState==='fight'&&!matchOver)setPause(!paused);return;
  }
  if(k==='?'||k==='/'){openHelp();return}
  if(gameState==='select'){
    if(k==='arrowleft'||k==='arrowright'){
      const current=roster.findIndex(p=>p.id===selectedPlayer.id);selectedPlayer=roster[(current+(k==='arrowright'?1:-1)+roster.length)%roster.length];renderRoster();return;
    }
    if(k==='arrowup'||k==='arrowdown'){
      const current=roster.findIndex(p=>p.id===selectedCpu.id);selectedCpu=roster[(current+(k==='arrowdown'?1:-1)+roster.length)%roster.length];renderRoster();return;
    }
    if(['1','2','3'].includes(k)){difficultyKey=({1:'easy',2:'normal',3:'hard'})[k];renderOptions();return;}
    if(k==='enter'){ startMatch(); return; }
    return;
  }
  if(gameState!=='fight'||paused||matchOver)return;
  if(!keys.has(k)){
    if(k==='j')handlePlayerPunchInput(playerFighter);if(k==='k')setAction(playerFighter,'kick');if(k==='i')setAction(playerFighter,'grab');if(k==='l'||k==='space')setAction(playerFighter,'super');
  }
  keys.add(k);
});
window.addEventListener('keyup',e=>{const k=keyAliases[e.key]||e.key.toLowerCase();keys.delete(k)});
window.addEventListener('blur',()=>keys.clear());
// Mobile controls: momentary directional keys and action buttons.
document.querySelectorAll('.touch-movement [data-key]').forEach(btn=>{
  const key=btn.dataset.key.toLowerCase();const down=e=>{e.preventDefault();keys.add(key)};const up=e=>{e.preventDefault();keys.delete(key)};
  btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('pointerleave',up);
});
document.querySelectorAll('.touch-actions [data-action]').forEach(btn=>btn.addEventListener('pointerdown',e=>{e.preventDefault();const a=btn.dataset.action;handlePlayerAttackInput(playerFighter,a)}));
window.addEventListener('resize',()=>{camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();renderer.setSize(window.innerWidth,window.innerHeight,false);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2)*renderQuality);if(composer)composer.setSize(window.innerWidth,window.innerHeight);if(bloomPass)bloomPass.resolution.set(window.innerWidth,window.innerHeight);renderRequested=true});

// Build the single school playground once; it remains loaded for the whole session.
updateStageBackdrop();renderRoster();renderOptions();showScreen('start');

// Read-only inspection hook used by the local acceptance test; it does not alter gameplay.
window.__SCOTTISH_SHOWDOWN__ = {
  get stage(){return selectedStage.id},
  get stageCount(){return stages.length},
  get fighters(){return {player:playerFighter,cpu:cpuFighter}},
  get camera(){return camera},
  get input(){return {keys:Array.from(keys),paused,matchOver}},
  get superSequence(){return activeSuperSequence?{key:activeSuperSequence.key,name:activeSuperSequence.name,elapsed:Number(activeSuperSequence.elapsed.toFixed(2)),duration:activeSuperSequence.duration}:null},
  // Read-only round state for deterministic browser regression diagnostics.
  get match(){return {roundPlayer,roundCpu,roundNumber,roundTimer,matchOver,gameState,resultVisible:!el.result.classList.contains('hidden')}},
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
      player:p?{state:p.jumpState,height:playerFighter.position.y,characterHeight:p.characterHeight,clearedOpponent:p.jumpHasClearedOpponent}:null,
      cpu:c?{state:c.jumpState,height:cpuFighter.position.y,characterHeight:c.characterHeight,clearedOpponent:c.jumpHasClearedOpponent}:null
    };
  }
};

// The static start screen is visible before this module's top-level imports finish.
// Enable it only after the engine, listeners, roster and debug hooks are initialized.
const startButton = $('start-button');
startButton.disabled = false;
startButton.removeAttribute('aria-busy');
startButton.innerHTML = 'ENTER THE ARENA <span>→</span>';
window.__SCOTTISH_SHOWDOWN_READY__ = true;
