import {signature} from './super-timing.js';

// The fight clock, announcements and counters advance with simulated time.
// A paused game, a hit freeze or a super never consumes round time.
export const ROUND_SECONDS=60;
const roundTitle=n=>n===3?'FINAL ROUND':'ROUND '+n;
export class Round {
  constructor(onCall=()=>{}){
    this.onCall=onCall;
    this.banner=document.getElementById('combat-banner');
    this.clock=document.getElementById('fight-clock');
    this.combo=document.getElementById('hit-counter');
    this.superBanner=document.getElementById('signature-banner');
    this.intro=0;
  }
  reset(number){
    this.seconds=ROUND_SECONDS;
    this.tiebreak=false;
    this.intro=2.1;
    this.outro=0;
    this.title=roundTitle(number);
    this.clearCombo();
    this.drawClock();
    this.announce(this.title,'round',1.25,number===3?'final-round':'round-'+number);
  }
  showSuper(profile,side){
    const strip=this.superBanner;
    this.bannerDuration=profile.bannerDuration??signature.banner;
    strip.dataset.side=side;
    strip.dataset.fighter=profile.superKey;
    strip.querySelector('img').src=profile.portrait;
    strip.querySelector('small').textContent=profile.nickname||profile.name;
    strip.querySelector('b').textContent=profile.bannerTitle??(profile.superName+'!');
    strip.classList.remove('hidden');
    this.paintSuper(0);
  }
  paintSuper(t){
    const strip=this.superBanner;
    if(strip.classList.contains('hidden'))return;
    if(t>=this.bannerDuration)return this.hideSuper();
    // Sweep in over 0.30s, hold, then exit toward the rival.
    const enter=Math.min(1,t/.3);
    const exit=Math.max(0,1-(this.bannerDuration-t)/.25);
    const shift=(strip.dataset.side==='left'?1:-1)*(exit**2-(1-enter)**3);
    strip.style.setProperty('--slide',shift*100+'%');
    strip.style.opacity=Math.min(1,enter*1.5,1-exit);
  }
  hideSuper(){
    this.superBanner.classList.add('hidden');
  }
  drawClock(){
    const text=this.tiebreak?'OT':String(Math.ceil(this.seconds)).padStart(2,'0');
    if(this.clock.textContent!==text)this.clock.textContent=text;
    this.clock.classList.toggle('urgent',this.seconds<=10);
  }
  announce(text,style,duration,call){
    this.remaining=this.duration=duration;
    this.banner.dataset.kind=style;
    this.banner.firstElementChild.textContent=text;
    this.banner.classList.remove('hidden');
    this.paintBanner();
    if(call)this.onCall(call);
  }
  paintBanner(){
    const elapsed=this.duration-this.remaining;
    const enter=Math.min(1,elapsed/.12);
    const exit=Math.min(1,this.remaining/.11);
    // The lettering grows through the hold. Use match time so pause freezes it.
    const scale=.94+.13*elapsed/this.duration-.21*(1-enter)**3+.06*(1-exit)**2;
    this.banner.style.setProperty('--pop',scale);
    this.banner.style.opacity=Math.min(enter*2+.16,exit);
  }
  finish(winner,timeout){
    this.intro=0;
    this.outro=1.36;
    this.winner=winner.toUpperCase();
    this.clearCombo();
    this.announce(timeout?'TIME UP!':'GHEE KHATAM!','ko',1.32,timeout?null:'ghee-khatam');
  }
  clearCombo(){
    this.comboTime=0;
    this.combo.classList.add('hidden');
    this.attacker=null;
  }
  hit(side,counter){
    this.count=this.attacker===side?this.count+1:1;
    this.attacker=side;
    this.comboTime=.92;
    this.combo.dataset.side=side;
    this.combo.classList.toggle('hidden',this.count<2&&!counter);
    this.combo.textContent=this.count>=2?this.count+' HITS':'COUNTER!';
  }
  tick(dt){
    if(this.remaining>0){
      this.remaining=Math.max(0,this.remaining-dt);
      if(this.remaining)this.paintBanner();
      else this.banner.classList.add('hidden');
    }
    if(this.comboTime>0){
      this.comboTime-=dt;
      if(this.comboTime<=0)this.clearCombo();
      else this.combo.style.opacity=Math.min(1,this.comboTime*5);
    }
    if(this.intro>0){
      const last=this.intro;
      this.intro=Math.max(0,this.intro-dt);
      if(last>.8&&this.intro<=.8)this.announce('FIGHT!','fight',.8,'fight');
    }
    if(this.outro>0){
      this.outro-=dt;
      if(this.outro<=0)this.announce(this.winner+' WINS!','winner',1.28);
    }
  }
  countdown(dt,a,b){
    this.seconds=Math.max(0,this.seconds-dt);
    if(this.seconds===0&&a===b&&!this.tiebreak){
      this.tiebreak=true;
      this.announce('NEXT HIT WINS!','winner',1);
    }
    this.drawClock();
    if(!this.seconds&&a!==b)return a>b?'player':'cpu';
  }
}
