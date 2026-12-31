/** Balloons over heads: how they unfold, crumple away, and take turns.
 *  One shared timing for every renderer (DOM head layer, spoken dialogue,
 *  build bubble, title diorama, Phaser marks), so a balloon always rises
 *  flattened from the head, opens with a slight overshoot, settles, and
 *  crumples back down before it goes. Pure data and tick logic: no DOM,
 *  no clock of its own. */

/** Rising and unfolding from the tail, flattened against the head. */
export const BALLOON_IN_MS=320;
/** Crumpling back down into the head before the element is hidden. */
export const BALLOON_OUT_MS=260;
/** The little pause after one balloon has crumpled away, before the next. */
export const BALLOON_GAP_MS=220;
/** Simulation ticks are 300ms, so two ticks cover the crumple plus the pause:
 *  the next speaker only starts once the last balloon is gone from the screen. */
export const BALLOON_GAP_TICKS=2;

export type BalloonTurn={
  /** Who is speaking and which turn, e.g. `talk:a|b:2` or `sign:a:7`. */
  key:string;
  /** How long the balloon stays up, in simulation ticks. */
  ticks:number;
  show():void;
  hide():void;
  /** Called once the balloon has crumpled away and the pause has passed. */
  done?():void;
  /** Checked while queued and while up; a turn that stops being valid is dropped. */
  valid?():boolean;
};

/** Ambient NPC-to-NPC speech, one balloon at a time across the whole scene.
 *  Turns queue in the order they were asked for; the next one only shows
 *  after the previous hid and the gap ticks passed. Player dialogue, needs
 *  and alerts never pass through here, so their order is untouched. */
export class BalloonTurns{
  private queue:BalloonTurn[]=[];
  private active:{turn:BalloonTurn;left:number}|undefined;
  private resting:{turn:BalloonTurn;left:number}|undefined;
  /** Asks for a turn. The same key asked twice is one turn, never two. */
  enqueue(turn:BalloonTurn):boolean{
    if(this.has(turn.key))return false;
    this.queue.push(turn);return true;
  }
  has(key:string){
    return this.active?.turn.key===key||this.resting?.turn.key===key||this.queue.some(t=>t.key===key);
  }
  hasPrefix(prefix:string){
    return [this.active?.turn,this.resting?.turn,...this.queue].some(t=>t?.key.startsWith(prefix));
  }
  /** Drops queued turns under a prefix, and crumples the one up if it matches.
   *  A dropped turn never calls `done`: whoever cancelled it owns what follows. */
  cancelPrefix(prefix:string){
    this.queue=this.queue.filter(t=>!t.key.startsWith(prefix));
    if(this.active?.turn.key.startsWith(prefix)){this.active.turn.hide();this.active=undefined;this.resting=undefined;}
    else if(this.resting?.turn.key.startsWith(prefix))this.resting=undefined;
  }
  get busy(){return !!this.active||!!this.resting||this.queue.length>0;}
  tick(){
    if(this.active){
      const {turn}=this.active;
      if(turn.valid&&!turn.valid()){turn.hide();this.active=undefined;this.resting={turn:{...turn,done:undefined},left:BALLOON_GAP_TICKS};return;}
      if(--this.active.left>0)return;
      turn.hide();this.active=undefined;this.resting={turn,left:BALLOON_GAP_TICKS};return;
    }
    if(this.resting){
      if(--this.resting.left>0)return;
      const {turn}=this.resting;this.resting=undefined;turn.done?.();
      // Fall through: the next turn may rise in this same tick, the pause is over.
    }
    let next=this.queue.shift();
    while(next&&next.valid&&!next.valid())next=this.queue.shift();
    if(next){next.show();this.active={turn:next,left:Math.max(1,next.ticks)};}
  }
}
