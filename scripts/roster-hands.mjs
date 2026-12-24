import * as T from 'three';

const point=node=>node.getWorldPosition(new T.Vector3());
const world=node=>node.getWorldQuaternion(new T.Quaternion());
const forward=new T.Vector3(0,0,1);
function orient(node,rotation){
  node.quaternion.copy(world(node.parent).invert().multiply(rotation));
}

// The combat lane is local +Z. The controller mirrors that frame for P2.
// Remove unwanted yaw from the source clip without losing head pitch.
export function faceLane(node,weight=1,limit=0){
  const q=world(node),v=forward.clone().applyQuaternion(q);
  const yaw=Math.atan2(v.x,v.z);
  const correction=T.MathUtils.clamp(yaw,-limit,limit)-yaw;
  orient(node,q.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),correction*weight)));
}

function basis(axis,edge){
  const y=axis.normalize(),x=edge.addScaledVector(y,-edge.dot(y)).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)));
}

// Fit each palm to the finger landmarks of the actual imported mesh. The
// extended index fingers meet at the apex. The other fingers fold underneath.
export function signPalm(hand,side,open){
  const d=side==='Left'?1:-1;
  const get=name=>hand.getObjectByName(side+'Hand'+name);
  const index=get('Index1'),pinky=get('Pinky1');
  const rest=basis(index.position.clone(),index.position.clone().sub(pinky.position));
  const rise=new T.Vector3(-d*(open?.13:.42),1,open?.65:.02);
  const target=basis(rise,new T.Vector3(0,0,1));
  orient(hand,target.multiply(rest.invert()));
  const pose={};
  for(const digit of ['Thumb','Index','Middle','Ring','Pinky']){
    for(let j=1;j<=3;j++){
      const node=get(digit+j),tip=get(digit+(j+1));
      if(!tip)continue;
      node.quaternion.identity();
      const k=['Middle','Ring','Pinky'].indexOf(digit);
      let direction=rise;
      if(digit==='Thumb')direction=new T.Vector3(-d*.64,.3,-.74);
      else if(k>=0){
        const fold=[[-.64,.75],[-.94,-.22],[-.18,-1]][j-1];
        direction=new T.Vector3(d*fold[0],fold[1]-.17*k,.13);
      }
      if(!open){
        const delta=new T.Quaternion().setFromUnitVectors(point(tip).sub(point(node)).normalize(),direction.clone().normalize());
        orient(node,delta.multiply(world(node)));
      }
      pose[node.name]=node.quaternion.toArray();
    }
  }
  for(const name of Object.keys(pose))hand.getObjectByName(name).quaternion.identity();
  return pose;
}

// Finger chains on these five exports share names, but not rest angles.
// Curl around the line of the knuckles, then layer the special gesture.
export function animateFingers(skeleton,clips,sign){
  for(const side of ['Left','Right']){
    const hand=side+'Hand',bone=suffix=>skeleton.getBoneByName(hand+suffix);
    const axis=bone('Pinky1').position.clone().sub(bone('Index1').position).normalize();
    if(side==='Right')axis.negate();
    for(const digit of ['Index','Middle','Ring','Pinky','Thumb']){
      for(let j=1;j<=3;j++){
        const node=bone(digit+j);
        const bend=digit==='Thumb'?.29:[.65,1.08,.63][j-1];
        for(const clip of clips){
          const open=['bapuCast','bihuCast','gudMeteor','throw','throwLink','grab','victory'].includes(clip.name);
          const fist=new T.Quaternion().setFromAxisAngle(axis,bend*(open?.24:1)).toArray();
          const keys=clip.name==='campusCast'?sign.map(([time,fingers])=>[time,fingers?.[node.name]??fist]):[[0,fist]];
          clip.tracks.push(new T.QuaternionKeyframeTrack(node.name+'.quaternion',keys.map(k=>k[0]),keys.flatMap(k=>k[1])).optimize());
        }
      }
    }
  }
}
