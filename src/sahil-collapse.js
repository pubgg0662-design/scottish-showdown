import {paint} from './gud-art.js';
import {seeded} from './campus-art.js';

const tau=2*Math.PI;
const unit=x=>Math.max(0,Math.min(1,x));

// Both sides sample the same cut in the original school's world coordinates.
// This also slices instanced mullions, the lettering texture and the pennants.
// No game material or buffer is modified by the cut.
function breakableFacade(T,stage,root,origin,model){
  const fixed=new T.Group(),slab=new T.Group(),flying=new T.Group();
  slab.name='Sahil • falling school';fixed.name='Sahil • fractured school';
  root.add(fixed,slab);slab.add(flying);
  fixed.position.copy(stage.position);
  const cut={value:new T.Vector4(0,origin.base,origin.halfWidth,0)};
  const inverse={value:new T.Matrix4()},translation=new T.Matrix4();
  const originals=stage.userData.facade.filter(o=>new T.Box3().setFromObject(o).max.y>origin.base-.26);
  const visibility=new Map();
  for(const group of [fixed,flying]){
    const moving=group===flying;
    if(moving&&model)slab.add(model);
    const materials=new Map();
    for(const original of originals){
      const mesh=original.clone(),base=original.material;
      if(!materials.has(base)){
        const m=base.clone();
        m.side=T.DoubleSide;
        m.customProgramCacheKey=()=>'sahil-facade';
        m.onBeforeCompile=shader=>{
          shader.uniforms.uCut=cut;
          shader.uniforms.uSide={value:moving?1:-1};
          shader.uniforms.uOrigin=moving?inverse:{value:new T.Matrix4()};
          shader.vertexShader='varying vec3 vSchool; uniform mat4 uOrigin;\n'+shader.vertexShader
            .replace('#include <begin_vertex>',`#include <begin_vertex>
              vec4 localPos=vec4(position,1.);
              #ifdef USE_INSTANCING
                localPos=instanceMatrix*localPos;
              #endif
              vSchool=(uOrigin*modelMatrix*localPos).xyz;`);
          shader.fragmentShader='varying vec3 vSchool;uniform vec4 uCut;uniform float uSide;\n'+shader.fragmentShader
            .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
              vec2 p=vSchool.xy-uCut.xy;
              float edge=abs(p.x)-uCut.z+.14*sin(p.y*9.)+.065*sin(p.y*31.);
              float base=-p.y+.11*sin(p.x*8.)+.071*sin(p.x*26.);
              float gap=max(edge,base);
              if(gap*uSide>0.)discard;
              float vein=abs(fract(p.x*.79+p.y*.47+.043*sin(15.*p.y)+.024*sin(43.*p.y))-.5);
              float cracks=max(1.-smoothstep(.003,.054,abs(gap)),
                (1.-smoothstep(.003,.014,vein))*(1.-smoothstep(0.,.36,gap)));
            `)
            .replace('#include <opaque_fragment>',`
              outgoingLight+=vec3(.61,2.4,.18)*cracks*uCut.w;
              #include <opaque_fragment>`);
        };
        materials.set(base,m);
      }
      mesh.material=materials.get(base);mesh.castShadow=false;
      group.add(mesh);
    }
  }
  // Solid broken concrete behind the sheared window/wall faces.
  if(!model){
    const core=new T.Mesh(new T.BoxGeometry(origin.halfWidth*1.89,1.82,.78),
      new T.MeshStandardMaterial({color:0xa09a86,roughness:1}));
    core.position.set(0,-.21,-.56);slab.add(core);
  }
  function reset(){
    for(const [object,visible] of visibility)object.visible=visible;
    visibility.clear();
    fixed.visible=slab.visible=false;
  }
  function move(x,y,z,pitch,roll,shine,repair,visible,detached){
    if(!visibility.size)for(const o of originals){visibility.set(o,o.visible);o.visible=false;}
    fixed.visible=true;slab.visible=visible;
    if(model){model.visible=detached;flying.visible=!detached;}
    cut.value.set(x,origin.base+repair*3.3,origin.halfWidth,shine);
    slab.position.set(x,y,z);slab.rotation.set(pitch,0,roll);
    flying.position.set(-x,stage.position.y-origin.y,-origin.z);
    slab.updateMatrix();
    inverse.value.copy(slab.matrix).invert().premultiply(translation.makeTranslation(x,origin.y,origin.z));
  }
  return {move,reset};
}

function dustCloud(ctx,w){
  const rand=seeded(14);
  for(let i=0;i<60;i++){
    const angle=i*tau/60,r=rand()*w*.24,x=w/2+Math.cos(angle)*r,y=w/2+Math.sin(angle)*r;
    const size=w*(.067+rand()*.18),g=ctx.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,'#f3efdb9c');g.addColorStop(.63,'#d9cbb147');g.addColorStop(1,'#beaf8b00');
    ctx.fillStyle=g;ctx.fillRect(x-size,y-size,2*size,2*size);
  }
}
function star(ctx,w){
  const rand=seeded(411);
  ctx.translate(w/2,w/2);
  const g=ctx.createRadialGradient(0,0,0,0,0,w/2);
  g.addColorStop(0,'white');g.addColorStop(.15,'#eaffbe');
  g.addColorStop(.46,'#5aff51b0');g.addColorStop(1,'#00ff7200');
  ctx.fillStyle=g;ctx.fillRect(-w/2,-w/2,w,w);
  for(let i=0;i<62;i++){
    ctx.rotate(tau/62);
    const n=rand()**3;
    ctx.fillStyle=i%3?'#ddffba':'white';
    ctx.beginPath();ctx.moveTo(0,-3-n*11);ctx.lineTo(w*(.1+.4*n),0);ctx.lineTo(0,8+n*6);ctx.fill();
  }
}

export function schoolCollapse(T,root,stage,model,origin,c,pulses){
  const rand=seeded(234),ease=T.MathUtils.smoothstep;
  const wall=breakableFacade(T,stage,root,origin,model);
  const transparent={transparent:true,depthWrite:false,fog:false};
  const circle=new T.CircleGeometry(1,64);
  const shadow=new T.Mesh(circle,new T.MeshBasicMaterial({...transparent,color:0x010412}));
  shadow.rotation.x=-Math.PI/2;root.add(shadow);
  const dustMap=paint(T,192,192,dustCloud),burstMap=paint(T,512,512,star);
  const clouds=Array.from({length:38},()=>{
    const m=new T.Sprite(new T.SpriteMaterial({...transparent,map:dustMap}));
    root.add(m);return m;
  });
  const burst=new T.Sprite(new T.SpriteMaterial({...transparent,map:burstMap,blending:T.AdditiveBlending}));
  burst.renderOrder=16;root.add(burst);
  const flash=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    ...transparent,depthTest:false,uniforms:{flash:{value:0}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform float flash;void main(){gl_FragColor=vec4(.82,1.,.74,flash);}'
  }));
  flash.renderOrder=22;flash.frustumCulled=false;root.add(flash);
  const dummy=new T.Object3D(),color=new T.Color();
  const rubble=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.93}),214);
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
    color:0xcdff55,...transparent,blending:T.AdditiveBlending}),78);
  for(const o of [rubble,sparks]){
    o.frustumCulled=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(o);
  }
  rubble.name='Sahil • rubble';
  const fragments=Array.from({length:rubble.count},(_,i)=>{
    const hue=[0xa64e35,0xd9c9a2,0x937c65,0xe7d5ae,0xb58662,0x575653,0xc36741][i%7];
    rubble.setColorAt(i,color.setHex(hue));
    return {angle:rand()*tau,r:rand(),seed:rand(),spin:rand()-.5,k:rand(),volume:.068+rand()**2*.32};
  });
  const poolSize=rubble.count,sparkSize=sparks.count;
  function place(mesh,x,y,z,w,h,d,angle,spin){
    dummy.position.set(x,y,z);dummy.rotation.set(spin,spin*.65,angle);
    dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(mesh.count++,dummy.matrix);
  }
  function update(t,x,z,sign,reduced){
    const collapse=t-c.detach,after=t-c.climax;
    const flight=unit(collapse/(c.climax-c.detach));
    const repair=ease(t,c.fade+.24,c.end-.34);
    const shine=ease(t,c.crack,c.detach)*(1-ease(t,c.detach,c.fire+.18));
    if(t>=c.crack&&repair<1){
      // Keep the broken section in one piece for the first few frames of
      // contact. The flash covers its replacement by the shatter pool.
      const fall=ease(t,c.lastBrick-.32,c.climax);
      const y=origin.y+(2.54-origin.y)*flight+4*flight*(1-flight)*2.94+.73*flight*(1-fall);
      const push=ease(t,c.detach,c.fire+.72);
      wall.move(x,y,origin.z+(z-origin.z)*push,.34*Math.sin(flight*Math.PI)-.1*flight,
        sign*(.23*Math.sin(flight*tau)+.09*flight),shine,repair,after<.06,collapse>=0);
    }else wall.reset();
    const warn=ease(t,c.fire-.19,c.climax);
    shadow.visible=t>c.fire-.19&&after<.33;
    shadow.position.set(x,.032,z);shadow.scale.set(.21+2.1*warn,.12+1.04*warn,1);
    shadow.material.opacity=(.14+.69*warn)*(1-ease(after,0,.33));

    rubble.count=sparks.count=0;
    if(collapse>=0&&after<1.23)for(let i=0;i<poolSize;i++){
      const {angle:a,r,seed,spin,k,volume}=fragments[i];
      const dx=Math.cos(a),dz=Math.sin(a);
      if(i<48){
        // Burst off the cornice in the same lane as the main slab.
        const f=collapse-.19*k,y=origin.y+spin*2.2+(1+seed*5)*f-6.4*f*f;
        if(f<0||y<0)continue;
        const w=volume*.73;
        place(rubble,x+dx*(.5+r+2.4*f),y,origin.z+.81+(1+r*4)*f,w*1.8,w,w*.82,a+6*f,spin*17*f);
      }else if(i<98){
        // Each volley has a leading brick whose lower edge reaches head
        // height on the exact simulation tick used for damage.
        const j=i-48,lead=j<pulses.length;
        const dt=t-pulses[j%pulses.length]-(lead?0:spin*.29),f=1+dt/.86;
        if(f<0||dt>.53)continue;
        const w=lead?.35:volume*.91;
        const y=dt<0?1.96+4.42*(1-f*f):Math.max(w*.48,1.96+dt*1.21-24*dt*dt);
        const pos=x+(lead?0:spin*2.25)+dx*(1-f)*1.8;
        const size=w*(1-ease(dt,.27,.53)),pillar=!lead&&j%11===0;
        place(rubble,pos,y,z-(1-f)*6.1+(lead?.1:dz*.46),size*1.58,size*(pillar?3.3:.77),size*.9,a+f*6,spin*16*f);
      }else if(after>=0){
        const f=after,s=volume*(1-ease(f,.39+seed*.32,1.21));
        const y=Math.max(s*.44,1.11+spin+f*(seed*6.81)-f*f*11.9),radius=(.12+r*.7)+(2+4*k)*f;
        place(rubble,x+dx*radius,y,z+dz*radius*.58,s*1.66,s*(i%14===0?2.6:.82),s,a+f*6,spin*21*f);
      }
    }
    const age=after>=0?after:collapse;
    if(age>=0&&age<.69)for(let i=0;i<sparkSize;i++){
      const {angle:a,r,seed}=fragments[i],radius=(after>=0?.36:.78)+(3.21+r*6)*age;
      const w=(1-age/.69)*.019;
      place(sparks,x+Math.cos(a)*radius,(after>=0?1.16:origin.y)+Math.sin(a)*radius-age*age*4,
        (after>=0?z:origin.z)+seed*1.58,w*12,w,w,a,0);
    }
    for(const o of [rubble,sparks]){o.visible=o.count>0;o.instanceMatrix.needsUpdate=true;}
    clouds.forEach((m,i)=>{
      const {angle:a,r,seed,spin}=fragments[i];
      const wallDust=i<14,hitDust=i>=30;
      const dt=wallDust?collapse:hitDust?t-pulses[(i-30)%pulses.length]:after;
      const k=(dt-seed*.074)/(wallDust?1.38:hitDust?.43:1.22);
      m.visible=k>0&&k<1;
      if(!m.visible)return;
      const distance=wallDust?.72+k*1.49:hitDust?k*.68:.33+k*(3.46+seed);
      const y=wallDust?origin.y+spin*2.23+k*.98:hitDust?1.65+k*.39:.16+k*(.61+seed);
      const size=(wallDust?1.56:hitDust?.72:2.39)*(.44+k+r*.67);
      m.position.set(x+Math.cos(a)*distance,y,(wallDust?origin.z+1:z+.17)+Math.sin(a)*distance*.51);
      m.scale.setScalar(size);m.material.rotation=a+k*spin;
      m.material.opacity=ease(k,0,.12)*(1-ease(k,.28,1))*(hitDust?.7:wallDust?.63:.89);
    });
    let hit=-1;
    for(const at of pulses)if(t>=at)hit=t-at;
    const big=after>=0;
    if(big)hit=after;
    const duration=big?.38:.135;
    burst.visible=hit>=0&&hit<duration;
    if(burst.visible){
      burst.position.set(x,big?1.16:1.79,z+(big?1.25:.57));
      burst.scale.setScalar((big?5.6:1.03)*(.82+hit/duration));
      burst.material.rotation=hit*.92;
      burst.material.opacity=1-ease(hit,0,duration);
    }
    const blink=(at,length)=>t<at?0:1-ease(t,at,at+length);
    flash.material.uniforms.flash.value=(reduced?.12:1)*(.31*blink(c.transform,.22)+.27*blink(c.roar,.2)+
      .18*blink(c.detach,.12)+.85*blink(c.climax,.155));
    flash.visible=flash.material.uniforms.flash.value>0;
  }
  return {update,reset:wall.reset};
}
