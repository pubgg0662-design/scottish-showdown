// The fight clock, announcements and counters advance with simulated time.
// A paused game, a hit freeze or a super never consumes round time.
export const ROUND_SECONDS=60;
const roundTitle=n=>n===3?'FINAL ROUND':'ROUND '+n;
export class Round {
  constructor(){
    this.banner=document.getElementById('combat-banner');
    this.clock=document.getElementById('fight-clock');
    this.combo=document.getElementById('hit-counter');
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
    this.announce(this.title,'round',1.25);
  }
  drawClock(){
    const text=this.tiebreak?'OT':String(Math.ceil(this.seconds)).padStart(2,'0');
    if(this.clock.textContent!==text)this.clock.textContent=text;
    this.clock.classList.toggle('urgent',this.seconds<=10);
  }
  announce(text,style,duration){
    this.remaining=this.duration=duration;
    this.banner.dataset.kind=style;
    this.banner.firstElementChild.textContent=text;
    this.banner.classList.remove('hidden');
    this.paintBanner();
  }
  paintBanner(){
    const intro=Math.min(1,(this.duration-this.remaining)/.15);
    const outro=Math.min(1,this.remaining/.16);
    this.banner.style.setProperty('--pop',1+.48*(1-intro)**3+.14*(1-outro)**2);
    this.banner.style.opacity=Math.min(intro*3+.15,outro);
  }
  finish(winner,timeout){
    this.intro=0;
    this.outro=1.36;
    this.winner=winner.toUpperCase();
    this.clearCombo();
    this.announce(timeout?'TIME UP!':'GHEE KHATAM!','ko',1.32);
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
      if(last>.8&&this.intro<=.8)this.announce('FIGHT!','fight',.8);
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
