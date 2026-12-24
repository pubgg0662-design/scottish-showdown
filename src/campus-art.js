// Original artwork for the director's domain. No photographs are shipped.
import {paint} from './gud-art.js';

const tau=Math.PI*2;
export function seeded(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function disc(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill();
}
function ray(c,x,y,u,v){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function halo(c,x,y,r,colors){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  disc(c,x,y,r,g);
}
export function flare(c,w,h){
  halo(c,w/2,h/2,w/2,['#ffffff','#ff8261bb','#ff19254a','#f7001b14','#d4000000']);
}
export function mist(c,w,h){
  const rand=seeded(74);
  for(let i=0;i<56;i++)halo(c,w*(.2+.6*rand()),h*(.39+.22*rand()),w*(.07+.13*rand()),
    ['#ff6d74a1','#d60a3141','#ad003000']);
}
export function bloodMoon(c,w,h){
  const rand=seeded(1922),r=w*.31;
  c.translate(w/2,h/2);
  halo(c,0,0,w*.5,['#ff3a11','#ff1727','#ed0d21','#a7002288','#63031300']);
  c.lineWidth=1.45;c.strokeStyle='#ffad7c';
  for(const radius of [1.015,1.027,1.145]){
    c.globalAlpha=radius>1.1?.27:.68;
    c.beginPath();c.arc(0,0,r*radius,0,tau);c.stroke();
  }
  c.globalAlpha=1;
  halo(c,0,0,r,['#761029','#af0c2b','#df0f2e','#ff3625','#ff8f4b','#fff6ac']);
  c.save();c.clip();
  // Nested, irregular patches give the moon a mottled surface and a hot rim.
  for(let i=0;i<110;i++){
    const x=(rand()-.5)*r*2,y=(rand()-.5)*r*2,size=(.02+.18*rand())*r;
    for(let j=0;j<38;j++){
      const a=rand()*tau,d=rand()*size;
      disc(c,x+Math.cos(a)*d,y+Math.sin(a)*d,size*rand()*.68,i%4?'#39001a0b':'#ff8e4b14');
    }
  }
  for(let i=0;i<22000;i++)disc(c,(rand()-.5)*2*r,(rand()-.5)*2*r,rand()*2.6,'#ffbd6c2d');
  c.restore();
  for(let i=0;i<26;i++){
    const y=r*(i%2?.39:-.61)+rand()*r*.27;
    const x=(i%3?1:-1)*(.76+rand()*.6)*r;
    c.fillStyle='#1d031a99';c.beginPath();
    c.ellipse(x,y,r*(.24+.87*rand()),r*(.003+.021*rand()),-.061,0,tau);c.fill();
  }
}

export function fractures(c,w,h){
  const rand=seeded(215);
  c.lineCap='round';c.lineJoin='round';
  function branch(x,y,angle,length,order){
    const dx=length/12;
    c.lineWidth=.7+order*.92;c.strokeStyle=order>1?'#ff9f93':'#f51a40';
    for(let j=0;j<12;j++){
      const a=angle+(rand()-.5)*1.64;
      const u=x+Math.cos(a)*dx,v=y+Math.sin(a)*dx;
      ray(c,x,y,u,v);
      if(order&&j%5===3)branch(u,v,a+(rand()>.5?1:-1)*.82,length*.44,order-1);
      x=u;y=v;
    }
  }
  c.shadowBlur=9;c.shadowColor='#ff0022';
  for(let i=0;i<12;i++)branch(w/2,h/2,tau*(i+rand()*.45)/12,w*.68,2);
}
export function sealGlyph(c,w,h){
  c.translate(w/2,h/2);
  const r=w*.46;
  c.strokeStyle='#ffdfac';c.lineWidth=2.2;
  for(const scale of [.63,.72,.96,1]){
    c.beginPath();c.arc(0,0,r*scale,0,tau);c.stroke();
  }
  for(let i=0;i<48;i++){
    c.rotate(tau/48);
    ray(c,0,r*.98,0,r*(i%4?.91:.68));
    if(i%4===0){
      c.beginPath();c.moveTo(0,r*.32);c.lineTo(r*.145,r*.67);
      c.lineTo(0,r*.87);c.lineTo(-r*.145,r*.67);c.closePath();c.stroke();
    }
  }
}
export function impactInk(c,w,h){
  const rand=seeded(167);
  c.fillStyle='#090009';c.fillRect(0,0,w,h);
  c.translate(w/2,h/2);
  for(let i=0;i<420;i++){
    c.rotate(tau/420);
    const start=w*(.032+rand()*.44);
    c.fillStyle=i%7?'#cd0825':'#fff6e5';
    c.beginPath();c.moveTo(start,0);c.lineTo(w*.77,rand()**4*21);c.lineTo(w*.77,-1);c.fill();
  }
  halo(c,0,0,w*.135,['#fffdec','#ff312f8a','#ed002800']);
}

function entrance(c,w,h){
  // The real campus gate has a fan of ironwork and white lettering on a
  // broad black arch. Keep the lettering curved even on the smaller screen.
  c.scale(w/1024,h/896);
  const cx=512,cy=485;
  c.fillStyle='#130716';c.fillRect(36,cy,952,420);
  disc(c,cx,cy,475,'#1e1420');
  c.lineWidth=10;c.strokeStyle='#d45753';c.stroke();
  halo(c,cx,cy,386,['#fff0a8','#ff552e','#fa002a','#82001f']);
  c.lineWidth=9;c.strokeStyle='#090615';
  for(let i=-8;i<=8;i++)ray(c,cx,cy,cx+Math.sin(i*.19)*381,cy-Math.cos(i*.19)*381);
  for(const r of [124,202,298,379]){
    c.beginPath();c.arc(cx,cy,r,Math.PI,tau);c.stroke();
  }
  c.lineWidth=6;c.strokeStyle='#ff7a56';c.stroke();
  const title='SCOTTISH PUBLIC SCHOOL';
  c.textAlign='center';c.font='bold 67px sans-serif';
  c.fillStyle='#fff4dd';c.shadowColor='#ff3542';c.shadowBlur=10;
  for(let i=0;i<title.length;i++){
    c.save();c.translate(cx,cy);c.rotate((i-(title.length-1)*.5)*.121);
    c.fillText(title[i],0,-404);c.restore();
  }
  c.shadowBlur=0;
  c.fillStyle='#100716';c.fillRect(36,cy,952,420);
  c.strokeStyle='#a43038';c.lineWidth=4;
  for(let x=124;x<906;x+=32)ray(c,x,cy+4,x,896);
  for(let y=cy;y<890;y+=86)ray(c,124,y,902,y);
  for(const x of [313,711]){
    disc(c,x,650,46,'#d19454');disc(c,x,650,36,'#4f1f23');
    disc(c,x,650,18,'#ffcb69');
  }
  c.strokeStyle='#ff402b';c.lineWidth=9;ray(c,cx,cy,cx,896);
  c.fillStyle='#0a0711';c.fillRect(35,cy,92,430);c.fillRect(897,cy,92,430);
}
function clock(c,w,h){
  c.translate(w/2,h/2);
  const r=w*.46;
  halo(c,0,0,r,['#45091c','#ad092e','#ff5431','#ffc982']);
  c.strokeStyle='#170918';c.lineWidth=14;c.stroke();
  c.fillStyle='#200a16';c.font='bold 42px serif';c.textAlign='center';
  for(let i=0;i<60;i++){
    c.rotate(tau/60);
    if(i%5===0)c.fillText(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i/5%12],0,-r*.68);
    else {c.lineWidth=4;ray(c,0,-r*.97,0,-r*.9);}
  }
  c.lineWidth=14;ray(c,0,12,0,-r*.64);ray(c,0,0,-r*.24,-r*.45);
  disc(c,0,0,20,'#130818');
}
function windows(c,w,h){
  const rand=seeded(31);
  c.scale(w/1024,h/512);
  c.fillStyle='#130f1d';c.fillRect(0,0,1024,512);
  for(let i=0;i<8;i++){
    const x=i*128;
    c.save();c.translate(x,0);
    const roof=rand()*90;
    const gradient=c.createLinearGradient(0,12,0,512);
    gradient.addColorStop(0,'#4f0720');gradient.addColorStop(.7,'#ec0a26');
    gradient.addColorStop(1,i%3?'#ff925b':'#ff2c2a');
    c.fillStyle=gradient;c.globalAlpha=.63+.37*rand();
    c.beginPath();c.moveTo(17,501);c.lineTo(17,162);
    c.quadraticCurveTo(17,92,64,roof);c.quadraticCurveTo(111,92,111,162);
    c.lineTo(111,501);c.closePath();c.fill();
    c.strokeStyle='#0c0710';c.lineWidth=9;ray(c,64,108,64,510);
    ray(c,0,208,128,208);ray(c,0,378,128,378);
    c.restore();
  }
}

export function buildSchool(T,custom,palette){
  const root=new T.Group();
  root.name='Scottish • midnight gate';
  const materials=new Set();
  function faded(mat){
    mat.transparent=true;mat.fog=false;materials.add(mat);return mat;
  }
  function detail(x,y,z,width,height,map){
    const m=new T.Mesh(new T.PlaneGeometry(width,height),faded(new T.MeshBasicMaterial({
      map,alphaTest:.01,toneMapped:false
    })));
    m.position.set(x,y,z);root.add(m);
  }
  if(custom){
    const box=new T.Box3().setFromObject(custom);
    const size=box.getSize(new T.Vector3());
    custom.position.sub(box.getCenter(new T.Vector3()));custom.position.y+=size.y/2;
    custom.scale.multiplyScalar(5.85/size.y);
    custom.position.multiplyScalar(5.85/size.y);
    custom.traverse(o=>{
      if(!o.material)return;
      const convert=m=>faded(m.clone());
      o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material);
    });
    root.add(custom);
  }else{
    const stone=palette.stone,edge=palette.trim,red=palette.scarlet;
    const cubes=[],spires=[];
    const block=(x,y,z,w,h,d,color=stone)=>cubes.push([x,y,z,w,h,d,color]);
    const tower=(x,y,z,w,h,color)=>spires.push([x,y,z,w,h,w,color]);
    // Every balcony uses the same lancet-window texture and geometry.
    const panes=new T.InstancedMesh(new T.PlaneGeometry(1.7,.69),
      faded(new T.MeshBasicMaterial({map:paint(T,512,256,windows),toneMapped:false})),32);
    let bay=0;
    const move=new T.Matrix4();root.add(panes);
    for(const side of [-1,1]){
      // Recessed windows behind the projecting balcony slabs of both wings.
      block(side*5.58,1.78,-.7,7.6,3.56,1.48);
      for(let row=0;row<4;row++){
        const y=.44+.875*row;
        for(let j=0;j<4;j++)panes.setMatrixAt(bay++,move.makeTranslation(side*(2.91+j*1.84),y,.067));
        block(side*5.58,y+.39,.085,7.65,.134,.41,edge);
        block(side*5.58,y+.335,.291,7.65,.028,.025,red);
        block(side*5.58,y-.18,.27,7.61,.043,.068,edge);
      }
      for(let i=0;i<=8;i++){
        const x=side*(1.97+i*.92);
        block(x,1.83,.18,i%2?.067:.14,3.72,.31);
        if(i%2===0){
          block(x,3.7,.13,.29,.14,.42,edge);
          tower(x,4.04,.13,.184,.68,stone);
        }
      }
      for(const x of [2.19,6.57]){
        const y=x===2.19?4.41:3.96;
        block(side*x,y/2,.23,.53,y,.68);
        block(side*x,y,.23,.69,.18,.81,edge);
        tower(side*x,y+.52,.23,.41,1.06,stone);
        block(side*x,y-.74,.59,.066,.95,.042,red);
      }
      block(side*1.47,2.19,.34,.31,4.38,.65,edge);
      tower(side*1.47,4.79,.34,.23,.9,stone);
      for(let i=0;i<4;i++)block(side*(1.05+i*.091),4.45-i*.17,.12,.13,.31,.52,edge);
    }
    block(0,2.1,-.18,3.73,4.2,1.25);
    block(0,3.91,.08,2.33,1.75,1.29);
    // Clock housing, finials, stepped cornices and glowing arrow slits.
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        block(side*(.74+.153*i),4.22,.788,.063,.67-.11*i,.023,red);
      }
      for(let i=0;i<6;i++){
        block(side*(1.15-i*.188),4.94+i*.145,.88,.226,.083,.13,edge);
      }
      block(side*2.2,2.17,.652,.08,1.98,.06,red);
      for(const height of [.3,2.6,3.8])block(side*2.19,height,.26,.65,.12,.85,edge);
    }
    block(0,4.79,.17,2.51,.156,1.46,edge);
    tower(0,5.32,.21,1.67,1.27,stone);
    tower(0,5.88,.21,.12,.91,edge);
    for(let i=0;i<3;i++)block(0,.064+i*.13,1.4-.22*i,5.63-i*.37,.14,1.14,edge);
    detail(0,1.96,.91,4.27,3.61,paint(T,1024,896,entrance));
    detail(0,4.137,.79,1.21,1.21,paint(T,512,512,clock));
    for(const [items,geometry] of [[cubes,new T.BoxGeometry()],[spires,new T.ConeGeometry(1,1,4)]]){
      const mesh=new T.InstancedMesh(geometry,faded(new T.MeshLambertMaterial({
        emissive:0x0c0711,flatShading:true
      })),items.length);
      const matrix=new T.Matrix4();
      items.forEach(([x,y,z,w,h,d,color],i)=>{
        mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
        mesh.setColorAt(i,new T.Color(color));
      });
      root.add(mesh);
    }
  }
  return {root,fade(value){
    root.visible=value>.001;
    for(const material of materials)material.opacity=value;
  }};
}
