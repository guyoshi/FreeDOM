/** Outline or glow round a few chosen things of the map (the resident under the pointer, the bottle).
 *  WebGL only; each lit thing costs one extra pass, so this is for a handful, never for scenery. */
import Phaser from 'phaser';
/** `match` is a world item's key: 'a:<resident>', or with `prefix` its start, as 'p:<prop id>'. */
export type Highlight={match:string;/** `match` is only the start of the key. */prefix?:boolean;color:number;strength?:number;pulse?:boolean};
type Lit={glow:Phaser.Filters.Glow;rule:Highlight};
/** How far the light reaches, in art pixels. */
const REACH=6;
export function createGlows(scene:Phaser.Scene){
  const lit=new Map<Phaser.GameObjects.Sprite,Lit>();
  let still=false;
  const drop=(sprite:Phaser.GameObjects.Sprite)=>{
    const l=lit.get(sprite);if(!l)return;
    lit.delete(sprite);if(sprite.scene)sprite.filters?.internal.remove(l.glow);
  };
  const tick=(time:number)=>{
    for(const [sprite,l] of lit){
      if(!sprite.scene){lit.delete(sprite);continue;}
      const beat=l.rule.pulse&&!still?.65+.35*Math.sin(time/260):1;
      l.glow.outerStrength=(l.rule.strength??4)*beat;
    }
  };
  scene.events.on('update',tick);
  return {
    set(sprite:Phaser.GameObjects.Sprite,rule:Highlight|undefined){
      if(!rule)return drop(sprite);
      let l=lit.get(sprite);
      if(!l){
        sprite.enableFilters();if(!sprite.filters)return;
        const glow=sprite.filters.internal.addGlow(rule.color,rule.strength??4,0,1,false,10,REACH);
        // The light goes past the edges of the drawing.
        glow.setPaddingOverride(null);
        lit.set(sprite,l={glow,rule});
      }
      l.rule=rule;l.glow.color=rule.color;
    },
    freeze(value:boolean){still=value;}
  };
}
export const highlightOf=(rules:readonly Highlight[],key:string)=>rules.find(r=>r.prefix?key.startsWith(r.match):key===r.match);
export type Glows=ReturnType<typeof createGlows>;
