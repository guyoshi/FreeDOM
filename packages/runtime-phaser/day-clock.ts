import Phaser from 'phaser';
import {advanceHour} from '../core/lighting.ts';
type Cycle={hour:number,length:number,enabled:boolean};
const clocks=new WeakMap<Phaser.Game,DayClock>();
/** Presentation clock shared by scenes; simulation time stays separate. */
export function gameDayClock(game:Phaser.Game){let c=clocks.get(game);if(!c){c=new DayClock(game);clocks.set(game,c);}return c;}
export class DayClock{
 private cycle?:Cycle;
 constructor(game:Phaser.Game){
  const step=(_time:number,delta:number)=>{if(this.cycle?.enabled)this.cycle.hour=advanceHour(this.cycle.hour,delta,this.cycle.length);};
  game.events.on(Phaser.Core.Events.STEP,step);
  game.events.once(Phaser.Core.Events.DESTROY,()=>game.events.off(Phaser.Core.Events.STEP,step));
 }
 get hour(){return this.cycle?.hour;}
 set(enabled:boolean,hour:number,length:number){this.cycle={enabled,hour:hour%24,length};}
 clear(){this.cycle=undefined;}
}
