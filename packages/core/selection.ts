/** Picking a resident is not holding them.
 *
 * Selection (the open card) and following (the camera going along) are
 * screen state: the resident keeps their routine. Picking a resident
 * opens the card and the camera follows them at once; the follow button
 * only hides the card, for watching the routine with no window over
 * it. A resident is only held still, looking at the player, for a reason: an open talk, the
 * order mode aimed at them, or briefly when an important alert is clicked.
 * The alert hold always expires on its own, so nobody stands frozen for
 * days because their card was left open. */

/** Why a resident is being held still. */
export type HoldReason='talk'|'order'|'alert';
/** How long an important alert holds a resident looking at the player. */
export const ALERT_HOLD_SECONDS=4;

export class ResidentFocus{
  /** Whose card is open; '' when nobody is picked. */
  card='';
  /** Whose routine the camera follows; '' when not following. */
  following='';
  /** Following with the card hidden (the follow button); picking a
   * resident follows with the card open instead. */
  watching=false;
  private heldId='';
  private heldReason:HoldReason|undefined;
  private heldUntil=0;

  /** Clicking a resident opens their card and the camera follows them
   * right away, card still open; they keep walking their routine. An
   * important alert holds them looking at the player for a few seconds,
   * then lets go even with the card still open. Picking anyone moves the
   * follow (and the card) to them. */
  select(id:string,opts:{important?:boolean;now?:number}={}){
    this.following=id;
    this.watching=false;
    this.card=id;
    if(this.heldReason==='alert')this.clearHold();
    if(opts.important&&id)this.hold(id,'alert',opts.now);
  }
  /** Closing the card drops a brief alert hold; a talk or order hold is
   * released by closing that talk or order, not the card. */
  closeCard(){
    this.card='';
    this.following='';
    this.watching=false;
    if(this.heldReason==='alert')this.clearHold();
  }
  /** Watch mode (the follow button): the camera already follows whoever
   * was picked, so this only hides the card, to watch the routine with
   * no window over it. Toggling again brings the card back; the camera
   * keeps following either way. */
  toggleFollow(id:string){
    if(!id)return;
    if(this.watching&&this.following===id){this.watching=false;return;}
    this.card=id;
    this.following=id;
    this.watching=true;
    if(this.heldReason==='alert')this.clearHold();
  }
  get cardVisible(){return !!this.card&&!this.watching;}
  /** Leaving the follow (dragging or panning the camera by hand): the
   * camera is the player's again and the card, if hidden, comes back.
   * Returns whether a follow was on. */
  exitFollow():boolean{
    if(!this.following)return false;
    this.following='';
    this.watching=false;
    return true;
  }
  /** Hold a resident still for a reason. Only an alert hold carries a
   * deadline; talk and order holds last until released. */
  hold(id:string,reason:HoldReason,now=0){
    if(!id)return;
    this.heldId=id;
    this.heldReason=reason;
    this.heldUntil=reason==='alert'?now+ALERT_HOLD_SECONDS*1000:0;
  }
  /** Let go of a hold. With a reason, only that reason lets go, so closing
   * an order never cuts a talk short (or the other way round). */
  release(reason?:HoldReason){
    if(reason&&this.heldReason!==reason)return;
    this.clearHold();
  }
  private clearHold(){this.heldId='';this.heldReason=undefined;this.heldUntil=0;}
  /** Who is held still right now, expiring a brief alert hold on time. */
  held(now=0):string{
    if(this.heldReason==='alert'&&now>=this.heldUntil)this.clearHold();
    return this.heldId;
  }
  get reason():HoldReason|undefined{return this.heldReason;}
}
