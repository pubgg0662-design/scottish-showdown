// Render the picker, HUD and cut-in art from the game meshes. No running
// server or external image service is needed. Run from the repository root.
import {chromium} from 'playwright';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const directory='assets/3d/portraits';
const models=[
  ['chandra-mohan','chandra-mohan-punch'],
  ['sahil','02-sahil-rigged'],
  ['sanjay-biswas','04-sanjay-biswas-rigged'],
  ['geet-avinash','11-geet-avinash-rigged'],
  ['skt','14-skt-rigged'],
  ['bihu','21-bihu-rigged']
];
await mkdir(directory,{recursive:true});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  await page.route('http://render.local/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/')return route.fulfill({contentType:'text/html',body:
      '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>'});
    return route.fulfill({path:resolve('.'+path)});
  });
  await page.goto('http://render.local/');
  await page.evaluate(async()=>{
    const T=await import('three');
    const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.setSize(512,512);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    const stage=new T.Scene();
    stage.add(new T.HemisphereLight(0xfff6ef,0xcab5bd,1.26));
    const light=(color,power,x,y,z)=>{
      const lamp=new T.DirectionalLight(color,power);
      lamp.position.set(x,y,z);
      stage.add(lamp);
    };
    light(0xffeed8,2.6,3,4,5);
    light(0xffbe79,4.8,-3,2,-3);
    light(0xb3e2ff,2.6,3,1,-2);
    const loader=new GLTFLoader();
    window.portrait=async file=>{
      const {scene}=await loader.loadAsync('/assets/3d/characters/'+file+'.glb');
      stage.add(scene);
      let skin;
      scene.traverse(node=>{if(node.isSkinnedMesh)skin=node;});
      const rig=skin.skeleton;
      rig.pose();
      // Turn the shoulders and look back towards the camera.
      scene.rotation.y=.49;
      rig.getBoneByName('Neck').rotateY(-.27);
      rig.getBoneByName('Head').rotateX(.035);
      scene.updateMatrixWorld(true);
      const head=rig.getBoneByName('Head').getWorldPosition(new T.Vector3());
      const box=new T.Box3().setFromObject(scene,true);
      const span=box.getSize(new T.Vector3()).y*.232;
      const camera=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.01,20);
      camera.position.set(head.x+.012,box.max.y-span*.44,head.z+4);
      renderer.render(stage,camera);
      const result=renderer.domElement.toDataURL('image/webp',.956).split(',')[1];
      stage.remove(scene);
      skin.geometry.dispose();
      skin.material.map?.dispose();
      skin.material.dispose();
      rig.dispose();
      return result;
    };
  });
  for(const [name,file] of models){
    const data=await page.evaluate(file=>window.portrait(file),file);
    await writeFile(directory+'/'+name+'.webp',Buffer.from(data,'base64'));
    console.log(name);
  }
}finally{
  await browser.close();
}
