import {paint} from './gud-art.js';
import {seeded,buildSchool,bloodMoon,fractures,mist,flare,sealGlyph} from './campus-art.js';

const tau=Math.PI*2;
const clamp=x=>Math.max(0,Math.min(1,x));

// A broken column of moonlight and reflected window bars, distorted in
// world space. The floor never renders the scene a second time.
function water(T,palette){
  const uniforms={
    time:{value:0},alpha:{value:0},mid:{value:0},rise:{value:0},
    feet:{value:new T.Vector2()},tint:{value:new T.Color(palette.water)}
  };
  const mesh=new T.Mesh(new T.PlaneGeometry(140,100),new T.ShaderMaterial({
    uniforms,transparent:true,
    vertexShader:`
      varying vec3 positionW;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        positionW=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform float time,alpha,mid,rise;
      uniform vec2 feet;
      uniform vec3 tint;
      varying vec3 positionW;
      float waves(vec2 p,float phase) {
        float d=length(p);
        float f=fract(d*.72-time*.83+phase);
        return (1.-smoothstep(.005,.043,abs(f-.48)))*exp(-.95*d);
      }
      void main(){
        vec2 p=positionW.xz;
        float z=p.y*34.;
        float drift=sin(z*.43+time*2.+sin(p.x*5.))+sin(z*1.7+time*3.+p.x*1.6);
        float x=p.x-mid+.139*drift;
        float shine=pow(max(.0,sin(z+drift*1.45+time)),5.);
        float fresnel=pow(1.-abs(normalize(cameraPosition-positionW).y),4.);
        float moon=exp(-abs(x)*.92);
        float bars=pow(.5+.5*cos(x*14.),5.)*rise;
        float reflection=(moon*.49+bars*.34)*(.19+shine)*(.41+fresnel);
        float rings=waves(p-vec2(feet.x,.12),0.)+waves(p-vec2(feet.y,-.12),.34);
        float shock=abs(length(p-vec2(mid,-4.))-rise*10.);
        rings+=rise*(1.-rise)*3.*exp(-shock*8.);
        vec3 col=vec3(.004,.003,.011)+tint*(reflection+.037*fresnel)+vec3(1.,.12,.15)*rings;
        gl_FragColor=vec4(col,alpha);
        #include <colorspace_fragment>
      }`
  }));
  mesh.name='Campus • obsidian water';
  mesh.rotation.x=-Math.PI/2;mesh.position.y=.017;mesh.renderOrder=-4;
  return {mesh,uniforms};
}

export function campusWorld(T,root,custom,palette){
  const rand=seeded(853),matrix=new T.Matrix4(),temp=new T.Object3D();
  const school=buildSchool(T,custom,palette);
  const surface=water(T,palette);
  root.add(school.root,surface.mesh);
  const basic=options=>new T.MeshBasicMaterial({transparent:true,depthWrite:false,
    fog:false,toneMapped:false,...options});
  function plane(w,h,map,order,color=0xffffff){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),basic({map,color}));
    m.renderOrder=order;root.add(m);return m;
  }
  const sky=plane(180,120,null,-10,palette.night);
  sky.position.z=-1.24;
  const moon=plane(11.8,11.8,paint(T,1024,1024,bloodMoon),-8);
  moon.name='Campus • blood moon';
  const veins=paint(T,1024,512,fractures);
  const dome=new T.Mesh(new T.SphereGeometry(1,40,24),basic({map:veins,side:T.DoubleSide,blending:T.AdditiveBlending}));
  dome.name='Campus • barrier';dome.material.forceSinglePass=true;dome.renderOrder=2;root.add(dome);
  const shell=new T.Mesh(dome.geometry,basic({color:palette.night,side:T.BackSide}));
  shell.renderOrder=-5;root.add(shell);
  const rimGeometry=new T.TorusGeometry(1,.006,5,96);
  const wavefront=[0,1,2].map(()=>{
    const ring=new T.Mesh(rimGeometry,basic({color:palette.ember,blending:T.AdditiveBlending}));
    ring.renderOrder=2;root.add(ring);return ring;
  });
  const redMist=paint(T,256,256,mist);
  const haze=Array.from({length:12},(_,i)=>{
    const fog=plane(4.8,1.72,redMist,1);
    fog.material.blending=T.AdditiveBlending;
    fog.position.z=-2.06+rand()*.81;
    fog.position.x=i*1.31;
    return fog;
  });
  const halo=paint(T,192,192,flare);
  function sprite(map){
    const s=new T.Sprite(new T.SpriteMaterial({
      map,depthWrite:false,transparent:true,blending:T.AdditiveBlending,fog:false,toneMapped:false
    }));
    s.renderOrder=4;root.add(s);return s;
  }
  const eyes=[sprite(halo),sprite(halo)];
  const seal=sprite(paint(T,384,384,sealGlyph)),hands=sprite(halo);
  // Backlight the seal from the rival's viewpoint before the dome opens.
  const aura=plane(3.9,3.9,halo,-9,palette.scarlet);
  const dial=plane(1.76,1.76,seal.material.map,-8,0xff363a);
  aura.material.blending=dial.material.blending=T.AdditiveBlending;
  const pillarGeometry=new T.CylinderGeometry(.28,.333,1,6,3);
  // Offset the cut faces without disturbing shared seam vertices.
  const verts=pillarGeometry.attributes.position;
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),z=verts.getZ(i);
    verts.setY(i,verts.getY(i)+.38*x-.13*z+.13*Math.sin(14*x+8*z));
  }
  pillarGeometry.computeVertexNormals();
  const pillars=new T.InstancedMesh(pillarGeometry,new T.MeshStandardMaterial({
    roughness:.34,metalness:.23,emissive:0x150511,fog:false,transparent:true,flatShading:true
  }),36);
  pillars.frustumCulled=false;root.add(pillars);pillars.name='Campus • fractured pillars';
  for(let i=0;i<36;i++){
    pillars.setColorAt(i,new T.Color(i%6===2?palette.scarlet:i%6===5?palette.trim:palette.stone));
  }
  const particles=Array.from({length:192},()=>({
    x:rand()*22-11,y:rand()*9,z:-5+rand()*7,size:.013+rand()**2*.043,speed:.28+rand()*1.2
  }));
  const embers=new T.InstancedMesh(new T.PlaneGeometry(),basic({side:T.DoubleSide}),particles.length);
  embers.frustumCulled=false;embers.material.forceSinglePass=true;
  embers.renderOrder=3;embers.name='Campus • embers';root.add(embers);
  particles.forEach((p,i)=>embers.setColorAt(i,new T.Color(i%4?i%3?palette.scarlet:palette.ember:palette.night)));

  return ({t,focus,p,q,azimuth,ambient,expand,rise,world,moonlight,after,faded,head,hand,charge,sign,reduced})=>{

    // Keep the night backdrop behind the caster through the seal close-up.
    sky.rotation.y=azimuth;
    sky.position.set(p-1.24*Math.sin(azimuth),0,-1.24*Math.cos(azimuth));
    const close=reduced?0:charge*(1-T.MathUtils.smoothstep(t,1.1,1.69));
    sky.material.opacity=Math.max(ambient,close);
    sky.visible=sky.material.opacity>.001;
    aura.visible=dial.visible=close>0;
    if(close>0){
      aura.position.set(p-.72*Math.sin(azimuth),1.62,-.72*Math.cos(azimuth));
      dial.position.copy(aura.position);
      aura.rotation.y=dial.rotation.y=azimuth;
      dial.rotation.z=sign*t*.38;
      dial.scale.setScalar(.65+.35*close+.17*t);
      aura.material.opacity=.53*close;
      dial.material.opacity=.49*close;
    }
    const scale=.74+.28*rise+.55*faded;
    moon.visible=moonlight>0;
    moon.position.set(focus-sign*(.89+.67*rise),4.27+1.22*rise+.12*Math.sin(t),-10.9);
    moon.scale.setScalar(scale);moon.material.opacity=moonlight;
    const r=.18+expand*expand*16+Math.max(0,after)*4;
    wavefront.forEach((ring,i)=>{
      ring.visible=expand>0&&expand<1;
      if(!ring.visible)return;
      ring.position.set(p,i===0?.04:1.25,0);
      ring.scale.setScalar(r*(1-.06*i));ring.rotation.set(i===0?Math.PI*.5:.08,i===1?.19:-.62,.28);
      ring.material.opacity=Math.sin(Math.PI*expand)*(i?.81:1);
    });
    dome.position.set(p,1.25,0);dome.scale.setScalar(r);
    dome.rotation.set(.23,sign*(t*.28+.92),.41);
    shell.position.copy(dome.position);shell.scale.copy(dome.scale);
    shell.material.opacity=.92*Math.sin(Math.PI*expand);
    shell.visible=expand>0&&expand<1;
    dome.material.opacity=(reduced?.36:1)*(Math.sin(Math.PI*expand)*.91+world*.14);
    dome.visible=dome.material.opacity>.001;
    surface.mesh.visible=world>.001;
    const u=surface.uniforms;
    u.time.value=t;u.alpha.value=world;u.mid.value=focus;u.rise.value=rise;
    u.feet.value.set(p,q);
    school.root.position.set(focus,-6.59*(1-rise)-faded*1.6,-5.2);
    school.root.rotation.y=sign*.057*Math.sin(t*1.6);
    school.fade(rise>0?1-faded:0);
    haze.forEach((fog,i)=>{
      fog.position.x=focus+i*1.26-7+Math.sin(t*1.16+i)*.8;
      fog.position.y=.18+.29*Math.sin(i*2+t*1.56)+.34*faded;
      fog.material.opacity=world*(.11+.48*rise*(1-rise)+.085*rise);
      fog.visible=world>.001;
    });
    pillars.visible=rise>0&&world>0;
    if(pillars.visible){
      pillars.material.opacity=1-faded;
      for(let i=0;i<6;i++){
        const side=i%2?1:-1,k=Math.floor(i/2);
        const x=focus+side*(3.22+k*2.12+.14*Math.sin(t+i*4));
        const y=-4.4*(1-rise)+.58+.26*k+.22*Math.sin(t*2+i*4.3)+faded;
        const tilt=side*(.17*Math.sin(i*4.12+t*.78)+.2);
        for(let j=0;j<6;j++){
          const f=[0,.75,1.21,1.86,2.87,3.46][j];
          const h=[.38,.84,.052,1.01,.73,.2][j];
          temp.position.set(x-f*tilt+side*faded*j*.29,y+f*(1+.14*Math.sin(i+t*2))+faded*j*.32,-2.52-k*.38);
          temp.rotation.set(.13*j,t*.24+j,-tilt+Math.sin(t+j)*.12+faded*j*.23);
          temp.scale.set(j===5?1.46:1,h,j===5?1.46:1);temp.updateMatrix();
          pillars.setMatrixAt(i*6+j,temp.matrix);
        }
      }
      pillars.instanceMatrix.needsUpdate=true;
    }
    embers.visible=world>0;
    if(embers.visible){
      embers.material.opacity=world;
      particles.forEach(({x,y,z,size,speed},i)=>{
        matrix.makeRotationZ(Math.sin(t*speed+i));
        matrix.scale(temp.scale.set(size*.56,size*1.42,size));
        matrix.setPosition(focus+x+.56*Math.sin(t+i),((y+t*speed)%9)-.5,z);
        embers.setMatrixAt(i,matrix);
      });
      embers.instanceMatrix.needsUpdate=true;
    }
    eyes.forEach((eye,i)=>{
      eye.position.copy(head[i]);
      eye.scale.set(.119,.039,1);
      eye.material.opacity=charge*.81;
      eye.visible=charge>0;
    });
    hands.position.copy(hand);seal.position.copy(hand);
    hands.visible=seal.visible=charge>0;
    seal.position.z+=.043*Math.cos(azimuth);hands.position.z+=.035*Math.cos(azimuth);
    seal.position.x+=.043*Math.sin(azimuth);hands.position.x+=.035*Math.sin(azimuth);
    hands.scale.setScalar(.281+.025*Math.sin(t*14));hands.material.opacity=charge*.24;
    seal.scale.setScalar(.32);seal.material.rotation=t*.76;seal.material.opacity=(.16*(1-close)+.39*expand)*charge;
  };
}
