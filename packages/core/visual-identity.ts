/** C4 — manifesto de identidade visual de um jogo (por projeto): estilo, tamanho da peça, paleta e
 *  conjunto de ícones. O projeto declara em `settings.identity`; quando não declara, o manifesto é
 *  derivado dos dados dele (o que o jogo já é: pixel art do motor, peça da cena, ícones emoji).
 *
 *  O manifesto não desenha nada — é o contrato que diz o que o jogo deve parecer. A conferência
 *  (`identityProblems`) só aponta onde o projeto sai do próprio manifesto; não julga gosto. */
import * as z from 'zod';
import type {Project} from './model.ts';

const hex=z.string().regex(/^#[0-9a-f]{6}$/i,'use #rrggbb');

export const visualIdentitySchema=z.strictObject({
  schemaVersion:z.literal(1),
  name:z.string().min(1).max(80).optional(),
  /** pixel: arte em blocos (padrão do motor); smooth: arte suave, sem pixelização. */
  style:z.enum(['pixel','smooth']).optional(),
  /** Tamanho da peça quadrada do mapa, em pixels (o mesmo da cena). */
  tileSize:z.number().int().min(8).max(256).optional(),
  /** Cores que o jogo usa de propósito, com um papel para cada. */
  palette:z.array(z.strictObject({name:z.string().min(1).max(30),color:hex})).max(24).optional(),
  /** Ícones do jogo: emoji (padrão do motor), kit do motor ou sprites próprios. */
  icons:z.enum(['emoji','kit','sprites']).optional(),
  notes:z.string().max(400).optional()
});
export type VisualIdentity=z.infer<typeof visualIdentitySchema>;

/** O que o projeto declara; sem declaração, o manifesto derivado dos dados dele. */
export function visualIdentityOf(project:Project):{declared:boolean;identity:VisualIdentity}{
  const raw=(project.settings as {identity?:unknown}|undefined)?.identity;
  if(raw&&typeof raw==='object'){
    const parsed=visualIdentitySchema.safeParse(raw);
    if(parsed.success)return {declared:true,identity:parsed.data};
  }
  return {declared:false,identity:deriveIdentity(project)};
}

/** O manifesto derivado: o que o projeto já é, sem ninguém declarar nada. */
export function deriveIdentity(project:Project):VisualIdentity{
  return {
    schemaVersion:1,name:project.title,
    style:project.settings?.pixelArt===false?'smooth':'pixel',
    tileSize:project.scene.tileSize,
    icons:'emoji'
  };
}

/** Onde o projeto sai do próprio manifesto. Lista vazia quando está tudo de acordo (ou quando o
 *  manifesto é derivado, porque aí ele sai dos próprios dados). */
export function identityProblems(project:Project):string[]{
  const {declared,identity}=visualIdentityOf(project);
  if(!declared)return [];
  const out:string[]=[],pixel=project.settings?.pixelArt!==false;
  if(identity.style==='pixel'&&!pixel)out.push('o manifesto diz style "pixel", mas o projeto está com pixelArt: false');
  if(identity.style==='smooth'&&pixel)out.push('o manifesto diz style "smooth", mas o projeto está com pixelArt: true');
  if(identity.tileSize!==undefined&&identity.tileSize!==project.scene.tileSize)
    out.push(`o manifesto diz tileSize ${identity.tileSize}, mas a cena tem ${project.scene.tileSize}`);
  return out;
}
