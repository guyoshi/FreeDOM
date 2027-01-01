/* Temporário: confere o perfil de progressão da ilha com o esquema do motor. */
import {readFileSync} from 'node:fs';
import {progressionProfileSchema} from '../packages/core/progression-profile.ts';
const texto=readFileSync('C:/sites/FreeDOM/Projects/island-demo/media/progression.json','utf8');
const p=progressionProfileSchema.parse(JSON.parse(texto));
console.log('perfil ok; moradores com guia:',Object.keys(p.guide??{}).length,'| lina.area:',p.guide?.lina?.area);
