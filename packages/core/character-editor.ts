/** Typed commands over character models, shared by the Studio, the CLI and AI. Atomic: all or nothing. */
import * as z from 'zod';
import {characterSchema,clipSchema,slice,fromStudio,layouts,speedSchema,motions,entryModes} from './characters.ts';
import type {Layout,Character} from './characters.ts';
import {validateProject} from './model.ts';
import type {Project,Entity} from './model.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/);
const image=z.string().startsWith('data:image/'),size=z.number().int().min(1);
export const characterCommand=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('character.put'),character:characterSchema.partial({speed:true,scale:true})}),
  z.strictObject({type:z.literal('character.remove'),id}),
  z.strictObject({type:z.literal('character.sheet'),id,image,width:size,height:size,layout:z.enum(Object.keys(layouts) as [Layout,...Layout[]]),columns:size.optional(),rows:size.optional()}),
  z.strictObject({type:z.literal('character.atlas'),id,image,width:size,height:size,studio:z.unknown()}),
  /** Um clipe do sprite (por estado e direção). */
  z.strictObject({type:z.literal('character.clip'),id,clip:clipSchema}),
  /** Tira um clipe do sprite (a direção daquele estado volta a usar a queda ou o espelho). */
  z.strictObject({type:z.literal('character.clip.remove'),id,clipId:clipSchema.shape.id}),
  /** Em que quadro o estado começa ao ser entrado (rest = quadro de descanso); null volta ao padrão. */
  z.strictObject({type:z.literal('character.entry'),id,motion:z.enum(motions),mode:z.enum(entryModes).nullable()}),
  /** Normal map of the current sheet; null removes it. width/height must match the sheet. */
  z.strictObject({type:z.literal('character.normal'),id,image:image.nullable(),width:size.optional(),height:size.optional()}),
  /** null clears; omitted keeps. */
  z.strictObject({type:z.literal('character.assign'),sceneId:id,entityId:id,model:id.nullable().optional(),speed:speedSchema.nullable().optional()})
]);
export type CharacterCommand=z.infer<typeof characterCommand>;
export function editCharacters(source:Project,commands:unknown):Project{
  const project=structuredClone(source),list=z.array(characterCommand).min(1).max(500).parse(commands);
  const models=()=>project.characters??=[];
  const scenes=[project.scene,...project.maps??[]];
  const model=(key:string):Character=>{const m=models().find(c=>c.id===key);if(!m)throw Error('Modelo inexistente: '+key);return m;};
  for(const c of list){
    switch(c.type){
      case 'character.put':{
        const old=models().find(x=>x.id===c.character.id);
        const next=characterSchema.parse({speed:5,scale:1,...old,...c.character});
        project.characters=old?models().map(x=>x.id===next.id?next:x):[...models(),next];break;
      }
      case 'character.remove':{
        model(c.id);project.characters=models().filter(x=>x.id!==c.id);
        for(const s of scenes)for(const e of s.entities)if(e.model===c.id)delete e.model;
        break;
      }
      case 'character.sheet':model(c.id).sprite=slice(c.layout,c.image,c.width,c.height,c.columns,c.rows);break;
      case 'character.atlas':model(c.id).sprite=fromStudio(c.studio,c.image,c.width,c.height);break;
      case 'character.clip':{
        const sprite=model(c.id).sprite;if(!sprite)throw Error('Adicione a spritesheet antes das animações.');
        sprite.animations=[...sprite.animations.filter(a=>a.id!==c.clip.id),c.clip];break;
      }
      case 'character.clip.remove':{
        const sprite=model(c.id).sprite;if(!sprite)throw Error('Adicione a spritesheet antes das animações.');
        sprite.animations=sprite.animations.filter(a=>a.id!==c.clipId);break;
      }
      case 'character.entry':{
        const sprite=model(c.id).sprite;if(!sprite)throw Error('Adicione a spritesheet antes das transições de estado.');
        const entry={...(sprite.entry??{})};
        if(c.mode===null)delete entry[c.motion];else entry[c.motion]=c.mode;
        if(Object.keys(entry).length)sprite.entry=entry;else delete sprite.entry;
        break;
      }
      case 'character.normal':{
        const sprite=model(c.id).sprite;if(!sprite)throw Error('Adicione a spritesheet antes do normal map.');
        if(c.image===null)delete sprite.normal;
        else{
          if(c.width!==sprite.width||c.height!==sprite.height)throw Error(`O normal map precisa ter o mesmo tamanho da folha (${sprite.width}×${sprite.height}).`);
          sprite.normal=c.image;
        }
        break;
      }
      case 'character.assign':{
        const e:Entity|undefined=scenes.find(s=>s.id===c.sceneId)?.entities.find(x=>x.id===c.entityId);
        if(!e)throw Error(`Personagem inexistente: ${c.sceneId}/${c.entityId}`);
        if(c.model===null)delete e.model;else if(c.model!==undefined)e.model=model(c.model).id;
        if(c.speed===null)delete e.speed;else if(c.speed!==undefined)e.speed=c.speed;
        break;
      }
    }
  }
  if(!project.characters?.length)delete project.characters;
  validateProject(project);
  return project;
}
