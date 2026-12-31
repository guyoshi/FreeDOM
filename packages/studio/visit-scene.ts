/** What the view shows of a visit: the boat by the beach, the newcomer at the camp, the arrival
 *  cutscene and the departure. The rules are in core/visit.ts. */
import {arrivalFrame,departureFrame} from '../core/visit.ts';
import type {Facing,VisitSpot,Visitors} from '../core/visit.ts';

type Visitor={id:string;name:string;day:number;spot:VisitSpot};
export type VisitShow={kind:'arrive'|'leave';who:Visitor;ms:number};
export function createVisitScene(){
  let key:string|undefined,last:Visitor|undefined,show:VisitShow|undefined;
  return {
    get show(){return show;},
    /** A new game or a loaded one: whoever is already there needs no scene. */
    reset(){key=last=show=undefined;},
    /** After each turn of the game: starts the scene when someone arrives or sails away. */
    watch(visitor:Visitor|undefined,stayed:(id:string)=>boolean){
      const now=visitor?visitor.id+':'+visitor.day:'';
      if(key===undefined||now===key){key=now;last=visitor;return;}
      if(visitor)show={kind:'arrive',who:visitor,ms:0};
      else if(last&&!stayed(last.id))show={kind:'leave',who:last,ms:0};
      key=now;last=visitor;
    },
    advance(ms:number){
      if(!show)return undefined;
      show.ms+=ms;
      if(this.frame()?.done)return this.end();
      return undefined;
    },
    end(){const finished=show;show=undefined;return finished;},
    frame(){
      if(!show)return undefined;
      return show.kind==='arrive'?arrivalFrame(show.who.spot,show.ms):{...departureFrame(show.who.spot,show.ms),camp:false,black:0};
    },
    /** The boat and whoever it brought, as they are to be drawn now. */
    view(rules:Visitors,visitor:Visitor|undefined){
      const f=this.frame(),who=show?.who??visitor;if(!who)return undefined;
      const heading:Facing=f?.heading??({up:'up',down:'down',left:'left',right:'right'} as const)[towards(who.spot)];
      return {boat:{ref:rules.boats[heading],...(f?f.boat:who.spot.shore)},
        actor:{id:who.id,name:who.name,...(f?f.actor:who.spot.camp),facing:(f?f.facing:'down') as Facing,moving:f?.moving??false}};
    }
  };
}
function towards({from,shore}:VisitSpot):Facing{
  return Math.abs(shore.x-from.x)>Math.abs(shore.y-from.y)?(shore.x>from.x?'right':'left'):(shore.y>from.y?'down':'up');
}
