import * as z from 'zod';
const int=z.number().int();
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const unit=z.number().min(0).max(1);
export const animationSchema=z.strictObject({id,frames:z.array(int.min(0)).min(1).max(1024),fps:z.number().min(1).max(60),loop:z.boolean(),anchor:z.strictObject({x:unit,y:unit})});
export type Animation=z.infer<typeof animationSchema>;
export const spriteManifestSchema=z.object({schemaVersion:z.literal(1),frameWidth:int.min(1),frameHeight:int.min(1),anchor:z.strictObject({x:unit,y:unit}),frames:z.array(z.object({sourceIndex:int.min(0),atlasRect:z.strictObject({x:int.min(0),y:int.min(0),w:int.min(1),h:int.min(1)})}).passthrough()).min(1).max(1024)}).passthrough();
export function validateAnimations(manifest:unknown,animations:unknown){
 const m=spriteManifestSchema.parse(manifest),a=z.array(animationSchema).max(100).parse(animations);
 if(new Set(a.map(x=>x.id)).size!==a.length)throw Error('IDs de animação duplicados');
 for(const clip of a)if(clip.frames.some(i=>i>=m.frames.length))throw Error('Quadro inexistente em '+clip.id);
 return {schemaVersion:1,sheet:'sheet.png',manifest:m,animations:a};
}
