async function optional(url,load){
  if(!url)return null;
  try{return await load(url);}
  catch(error){console.warn('Using built-in super effect for '+url,error);return null;}
}

export async function loadSuperAssets(assets,loadModel,audio){
  const clips={};
  const model=await optional(assets.model,async url=>(await loadModel(url)).scene.clone(true));
  if(audio)await Promise.all(Object.keys(assets).filter(key=>key!=='model').map(async id=>{
    clips[id]=await optional(assets[id],async url=>{
      const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error(response.status);
      return audio.decodeAudioData(await response.arrayBuffer());
    });
  }));
  return {model,clips};
}

// Force upload of vertex/index buffers as well as compilation of shaders.
// Draw into a tiny offscreen target while the match is still loading.
export async function warmSuperKit(T,scene,camera,renderer,root,variants=[null],apply=()=>{}){
  const previous=renderer.getRenderTarget(),scratch=new T.WebGLRenderTarget(8,8);
  const ready=[],culled=[];
  const scissor=renderer.getScissor(new T.Vector4()),test=renderer.getScissorTest();
  scene.add(root);
  try{
    root.traverse(node=>{
      // The picker camera can face away from the loaded effects. Warm
      // their geometry even if they fall outside that camera's frustum.
      if(node.frustumCulled){culled.push(node);node.frustumCulled=false;}
      if(node.material?.map)renderer.initTexture(node.material.map);
    });
    for(const material of variants){
      apply(material);
      // A driver can defer work until the first draw. Warm the direct
      // (tone mapped) program as well as the composer's linear variant.
      renderer.setRenderTarget(null);
      renderer.setScissor(0,0,2,2);
      renderer.setScissorTest(true);
      ready.push(renderer.compileAsync(scene,camera));
      renderer.render(scene,camera);
      renderer.setRenderTarget(scratch);
      renderer.render(scene,camera);
      renderer.setRenderTarget(previous);
    }
  }finally{
    apply(null);
    for(const node of culled)node.frustumCulled=true;
    root.removeFromParent();
    renderer.setScissor(scissor);
    renderer.setScissorTest(test);
    renderer.setRenderTarget(previous);
    scratch.dispose();
  }
  await Promise.all(ready);
}


// Buffers are shared across rematches. A source belongs to just one cast.
export function playSuperClip(ctx,buffer,playing,gain=1,speed=1){
  if(!ctx||!buffer||document.hidden)return;
  const source=ctx.createBufferSource(),volume=ctx.createGain();
  source.buffer=buffer;
  source.playbackRate.value=speed;
  volume.gain.value=gain;
  source.connect(volume).connect(ctx.destination);
  playing.add(source);
  const hide=()=>{if(document.hidden)source.stop();};
  document.addEventListener('visibilitychange',hide);
  source.onended=()=>{
    document.removeEventListener('visibilitychange',hide);
    playing.delete(source);
    source.disconnect();volume.disconnect();
  };
  source.start(ctx.currentTime);
}
