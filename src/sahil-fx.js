import {paint} from './gud-art.js';
import {seeded} from './campus-art.js';

const tau=2*Math.PI;
function fissures(ctx,w,h){
  const rand=seeded(31);
  ctx.translate(w/2,h/2);
  ctx.shadowColor='#35ff38';ctx.shadowBlur=13;
  for(let i=0;i<19;i++){
    ctx.rotate(tau/19);
    let x=w*.04,y=0;
    for(let j=0,n=5+rand()*7;j<n;j++){
      const dx=x+w*(.017+.021*rand()),dy=y+w*(rand()-.5)*.06;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(dx,dy);
      if(j>2&&rand()<.33)ctx.lineTo(dx+16,dy+32);
      ctx.strokeStyle='#062829';ctx.lineWidth=11*(1-j/n);ctx.stroke();
      ctx.strokeStyle='#dcff64';ctx.lineWidth=4*(1-j/n);ctx.stroke();
      x=dx;y=dy;
    }
  }
}

// The field scrolls up the sides faster than the core. Two moving contours
// leave a clear silhouette while the green column climbs above the fighter.
function column(T){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:{value:0},charge:{value:0},burst:{value:0}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
    uniform float clock,charge,burst;
    float hash(vec2 p){return fract(sin(dot(p,vec2(65.78,88.31)))*34265.67);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float y=v.y*8.,x=(v.x-.5)*4.6;
      float sway=.16*sin(y*3.-clock*6.)+.06*sin(y*6.-clock*10.);
      vec2 flow=vec2((x+sway)*6.,y*1.6-clock*6.);
      float n=noise(flow)*.64+noise(flow*2.1)*.36;
      float r=abs(x+.048*sin(7.*y-11.*clock));
      float edge=.38+.58*sin(min(y*1.05,3.14))+.18*y-.74*smoothstep(2.,3.8,y);
      float f=edge-r+(n-.5)*(.59+y*.26);
      float flame=clamp(.45+f*3.,0.,1.)*(1.-smoothstep(2.4,4.3,y));
      float rim=(1.-smoothstep(.02,.115,abs(f)))*(1.-smoothstep(1.8,3.9,y));
      float plume=exp(-r*r*1.72)*(1.-smoothstep(2.5,8.,y));
      float beam=noise(vec2(x*24.,y*.46-clock*4.));
      vec3 color=vec3(.002,.43,.105)*exp(-r*r*.74)+vec3(.004,.69,.042)*flame+
        vec3(.48,1.39,.19)*rim+vec3(.035,.45,.078)*plume*(burst+beam*beam*1.96);
      color+=vec3(.49,1.,.26)*max(0.,beam-.75)*8.*plume;
      float mask=clamp(flame+rim+plume*.81+.23*exp(-r*r),0.,1.);
      gl_FragColor=vec4(color,mask*charge*(1.-smoothstep(.34,.5,abs(v.x-.5)))*(1.-smoothstep(.46,.98,v.y)));
      #include <colorspace_fragment>
    }`
  });
}

// Mesh ribbons keep their thickness in world space on phones and desktop.
function ribbon(T,count,color){
  const geometry=new T.BufferGeometry(),index=[];
  const attr=new T.BufferAttribute(new Float32Array((count+1)*6),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',attr);
  for(let i=0;i<count;i++){const a=i*2;index.push(a,a+1,a+2,a+2,a+1,a+3);}
  geometry.setIndex(index);
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color,transparent:true,side:T.DoubleSide,
    depthWrite:false,blending:T.AdditiveBlending,fog:false}));
  mesh.material.forceSinglePass=true;mesh.frustumCulled=false;
  return mesh;
}

function waveGeometry(T){
  const g=new T.BufferGeometry(),verts=[],colors=[],indices=[];
  const rows=[[.77,0,0,0,0],[.91,.038,.005,.41,.035],[.964,.1,.071,1.4,.15],[.974,.11,1.04,1.51,.71],[1,0,.005,.28,.07]];
  for(let i=0;i<=96;i++){
    const a=i*tau/96,peak=1+.27*Math.sin(a*9)+.15*Math.sin(a*23);
    for(const [r,y,red,green,blue] of rows){
      const j=verts.length/3;
      verts.push(r*Math.cos(a),y*peak,r*Math.sin(a));colors.push(red,green,blue);
      if(i&&r<1)indices.push(j-5,j,j+1,j+1,j-4,j-5);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
  return g;
}

export function sahilPower(T,root,c,origin){
  const rand=seeded(937),ease=T.MathUtils.smoothstep;
  const actor=new T.Group();root.add(actor);
  const blend={transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending};
  const plane=new T.PlaneGeometry();
  const sky=new T.Mesh(plane,new T.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,
    map:paint(T,16,256,(ctx,w,h)=>{
      const g=ctx.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#01040e');g.addColorStop(.52,'#02121e');g.addColorStop(1,'#23be6c');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    })}));
  sky.scale.set(125,45,1);sky.position.set(0,16,-14);sky.renderOrder=-30;root.add(sky);
  const aura=new T.Mesh(plane,column(T));aura.name='Sahil • aura';
  aura.scale.set(4.6,8,1);aura.position.set(0,3.95,-.4);actor.add(aura);
  const floor=new T.Mesh(plane,new T.MeshBasicMaterial({map:paint(T,768,768,fissures),transparent:true,fog:false,depthWrite:false}));
  floor.position.y=.034;floor.rotation.x=-Math.PI/2;actor.add(floor);
  const wave=waveGeometry(T);
  const waves=Array.from({length:4},()=>{
    const m=new T.Mesh(wave,new T.MeshBasicMaterial({...blend,vertexColors:true,side:T.DoubleSide}));
    m.name='Sahil • ground wave';m.position.y=.03;actor.add(m);return m;
  });
  const lightning=Array.from({length:7},(_,i)=>{
    const m=ribbon(T,16,i%2?0xcfff64:0xecfff8);actor.add(m);return m;
  });
  const helix=Array.from({length:3},(_,i)=>{
    const m=ribbon(T,52,i===1?0x37ff78:0xeeff97);actor.add(m);return m;
  });
  const originPoint=new T.Vector3(),direction=new T.Vector3(),axis=new T.Vector3(0,1,0);
  const rings=Array.from({length:4},()=>{
    const m=new T.Mesh(wave,new T.MeshBasicMaterial({...blend,vertexColors:true,side:T.DoubleSide}));
    m.name='Sahil • sonic wave';m.frustumCulled=false;root.add(m);return m;
  });
  const glow=paint(T,128,128,(ctx,w)=>{
    const h=w/2,g=ctx.createRadialGradient(h,h,1,h,h,h);
    g.addColorStop(0,'#fff');g.addColorStop(.18,'#f9ffcb');g.addColorStop(.35,'#9aff43d6');
    g.addColorStop(1,'#25ff3500');ctx.fillStyle=g;ctx.fillRect(0,0,w,w);
  });
  const eyes=[-1,1].map(()=>{
    const m=new T.Sprite(new T.SpriteMaterial({...blend,map:glow}));
    m.scale.set(.079,.033,1);root.add(m);return m;
  });
  const dummy=new T.Object3D();
  const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1),
    new T.MeshStandardMaterial({flatShading:true,color:0x807d67}),54);
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({...blend,color:0xdaff83}),126);
  const particles=Array.from({length:sparks.count},()=>[rand()*tau,.52+rand()*1.24,rand(),rand()]);
  for(const m of [stones,sparks]){m.frustumCulled=false;actor.add(m);m.instanceMatrix.setUsage(T.DynamicDrawUsage);}
  return ({t,p,azimuth,z,to,head,night,powerUp,reduced,sign,pulse})=>{
    sky.rotation.y=aura.rotation.y=azimuth;
    sky.position.set(p-14*Math.sin(azimuth),16,-14*Math.cos(azimuth));
    aura.position.set(-.41*Math.sin(azimuth),3.95,-.41*Math.cos(azimuth));
    sky.material.opacity=night;actor.position.set(p,0,z);
    const small=ease(t,.16,c.transform)*.19*(1-ease(t,c.transform,c.roar));
    const peak=pulse(c.transform,.56)+pulse(c.roar,.82);
    const energy=powerUp+small;
    const clock=t*(reduced?.38:1);
    const u=aura.material.uniforms;
    u.clock.value=clock;u.charge.value=Math.min(1,energy*(.95+.11*peak));
    u.burst.value=peak*1.7;
    aura.scale.x=3.57+powerUp*1.02+peak*.92+Math.sin(clock*20)*.11;
    floor.scale.setScalar(.9+4.34*ease(t,c.transform-.12,c.transform+.61));
    floor.material.opacity=Math.min(1,energy);
    waves.forEach((m,i)=>{
      const k=(t-c.transform+.04-i*.37)/1.48;
      m.visible=k>=0&&powerUp>.01;
      const f=k-Math.floor(k),r=.37+f*4.45;
      m.scale.set(r,1.21+peak*1.16,r);m.rotation.y=i+clock*.42;
      m.material.opacity=powerUp*(1-ease(f,.23,1))*(t<c.crack?1:.47);
    });
    lightning.forEach((m,i)=>{
      const d=i%2?-1:1,flash=Math.floor(clock*13+i*1.51);
      const buffer=m.geometry.attributes.position;
      for(let j=0;j<=16;j++){
        const k=j/16,a=i*23.27+j*3.26;
        const x=d*(.53+.28*(i%3)+Math.sin(k*4+i)*.21+Math.sin(a*flash)*.09);
        const y=k*(2.12+.57*(i%4))+.14*Math.sin(a*(flash+1));
        const width=(.003+.019*Math.sin(k*Math.PI))*(.8+.4*Math.sin(a));
        const depth=.17+.47*Math.sin(a*.11+flash);
        buffer.setXYZ(j*2,x-width,y,depth);buffer.setXYZ(j*2+1,x+width,y,depth);
      }
      buffer.needsUpdate=true;
      m.material.opacity=energy*(reduced?.32:.8)*Math.max(0,Math.sin(flash*5.72+i*12.28));
    });
    const closeUp=ease(t,c.roar-1.01,c.roar-.6)*(1-ease(t,c.roar-.17,c.roar+.05));
    helix.forEach((m,i)=>{
      const buffer=m.geometry.attributes.position,k=(clock*.81+i/3)%1;
      for(let j=0;j<=52;j++){
        const f=j/52,a=tau*(i*.31+clock*.89+f*.79),r=.72+k*.54+.06*Math.sin(a*3);
        const y=.08+k*2.73+(f-.5)*.63,x=r*Math.sin(a),depth=r*Math.cos(a);
        buffer.setXYZ(j*2,x,y,depth);buffer.setXYZ(j*2+1,x,y+.046*Math.sin(f*Math.PI),depth);
      }
      buffer.needsUpdate=true;m.material.opacity=energy*.49*Math.sin(k*Math.PI)*(1-.75*closeUp);
    });
    originPoint.set(p+sign*.1,1.91,z);
    direction.set(to,origin.y,origin.z).sub(originPoint);
    const distance=direction.length();direction.normalize();
    rings.forEach((m,i)=>{
      const f=(t-c.roar-i*.125)/(c.crack-c.roar);
      m.visible=f>=0&&f<1.1;
      m.position.copy(originPoint).addScaledVector(direction,distance*f);
      m.quaternion.setFromUnitVectors(axis,direction);
      const r=.41+f*3.12;
      m.scale.set(r,1.53,r);m.material.opacity=(1-ease(f,.83,1.08))*(reduced?.39:1);
    });
    eyes.forEach((m,i)=>{
      m.visible=!!head&&powerUp>.01;
      if(m.visible)head.localToWorld(m.position.set(i?.035:-.035,.083,.097));
      m.material.opacity=powerUp;
    });
    const lift=ease(t,.17,c.roar)*(1-ease(t,c.fade,c.end-.32));
    for(const m of [stones,sparks]){
      const stone=m===stones;
      for(let i=0;i<m.count;i++){
        const [angle,r,seed,speed]=particles[i];
        const a=angle+clock*(stone?.48:1.1),k=(seed+clock*(.61+speed*.65))%1;
        const y=stone?.077+lift*(seed*1.76+.11*Math.sin(clock*7+i)):k*4.43;
        const w=stone?(.027+speed*.055)*Math.min(1,lift*7)*(1-closeUp*ease(Math.sin(a),.27,.67)):energy*(.005+speed*.016)*Math.sin(k*Math.PI);
        dummy.position.set(Math.cos(a)*r,y,Math.sin(a)*r);
        dummy.rotation.set(stone?clock*speed*4:0,a,stone?a*3:Math.sin(a)*.21);
        dummy.scale.set(w,stone?w*.77:w*5.78,w);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
      }
      m.instanceMatrix.needsUpdate=true;
    }
  };
}

// The supplied rig has no jaw bone. Shape the chin
// in the Sahil model's bind space before skinning. The mouth and rim follow
// the real head rotation, including when the whole fighter is mirrored.
export function prepareSahilSkin(actor){
  const uniforms={uAura:{value:0},uRoar:{value:0}};
  actor.userData.sahilSkin=uniforms;
  actor.userData.materials?.forEach(m=>{
    if(!m.isMeshStandardMaterial)return;
    m.customProgramCacheKey=()=>'sahil-rigged';
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      const header='uniform float uAura,uRoar;\n';
      shader.fragmentShader=header+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight+=vec3(.18,1.81,.24)*uAura*edge;
        float hair=smoothstep(.854,.891,vBind.y)*(1.-smoothstep(.055,.22,diffuseColor.r));
        outgoingLight+=vec3(.095,1.24,.07)*hair*uAura;
        #include <opaque_fragment>`);

      const bind='varying vec3 vBind;\n';
      shader.vertexShader=header+bind+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vBind=position;
        transformed.y-=uRoar*.016*(1.-smoothstep( .703,.775,position.y))*smoothstep(.06,.11,position.z)*smoothstep(.64,.69,position.y);`);
      shader.fragmentShader=bind+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(uRoar>.001 && vBind.z>.092){
          vec2 lip=(vBind.xy-vec2(0.,.752))/vec2(.022,.003+.012*uRoar);
          float mask=1.-smoothstep(.81,1.,dot(lip,lip));
          vec3 mouth=mix(vec3(.032,.004,.005),vec3(.27,.025,.038),1.-smoothstep(-.7,-.22,lip.y));
          mouth=mix(mouth,vec3(.91,.82,.68),smoothstep(.41,.57,lip.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,mouth,mask*smoothstep(0.,.31,uRoar));
        }`);
    };
    m.needsUpdate=true;
  });
}
