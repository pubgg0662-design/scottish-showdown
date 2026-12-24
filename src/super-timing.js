// Measured from the first cinematic frame. Both signature moves land at
// 7.30s. The impact freeze adds about a tenth of a second to the running time.
export const signature={banner:1.6,hit:7.30,duration:9.72};

// Each pair maps elapsed seconds in the fight to time on the original clip.
// Give the windup room to read while keeping the strike and shatter fast.
export function retime(keys){
  return elapsed=>{
    for(let i=1;i<keys.length;i++){
      const [end,b]=keys[i];
      if(elapsed>end)continue;
      const [start,a]=keys[i-1];
      return a+(b-a)*(elapsed-start)/(end-start);
    }
    return keys.at(-1)[1];
  };
}
