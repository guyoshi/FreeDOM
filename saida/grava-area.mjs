/* Temporário: acrescenta a fala da pista "area" (marcar uma área) aos 11 moradores. */
import {readFileSync,writeFileSync} from 'node:fs';
const file='C:/sites/FreeDOM/Projects/island-demo/media/progression.json';
const antes=readFileSync(file,'utf8');
const linhas={
  lina:'Dá para marcar uma área no mapa e colher tudo de uma vez. Vamos?',
  noah:'Marque uma área e eu recolho tudo. Andar galho por galho é desperdício.',
  mira:'Escolha um pedaço da ilha; a lua ilumina a colheita inteira.',
  dora:'Marque uma área, querido: eu recolho tudo de uma vez e ninguém fica de fora.',
  violeta:'Marque uma área com critério e eu recolho tudo com elegância.',
  bruno:'Marque uma área e eu limpo o terreno de uma vez.',
  theo:'Q-quer marcar uma área? Acho que consigo colher tudo de uma vez.',
  rafa:'Marque a área inteira: colher tudo de uma vez rende mais.',
  lola:'Novidade: dá para marcar uma área e colher tudo de uma vez!',
  otto:'Marcar a área inteira rende mais por viagem. Faça as contas.',
  rosa:'Marque uma área, querido: colho tudo de uma vez e sobra tempo para o jantar.'
};
let texto=antes;
for(const [id,fala] of Object.entries(linhas)){
  if(fala.length>100)throw Error('fala longa demais: '+id+' ('+fala.length+')');
  const re=new RegExp('("'+id+'": \\{[\\s\\S]*?"sell": "[^"\\n]*")');
  const achou=re.exec(texto);
  if(!achou)throw Error('não achei o bloco de '+id);
  if(achou[0].includes('"area"'))throw Error(id+' já tem area');
  texto=texto.replace(achou[0],achou[0]+',\n      "area": '+JSON.stringify(fala));
}
const antesJ=JSON.parse(antes),depoisJ=JSON.parse(texto);
const esperado=structuredClone(antesJ);
for(const [id,fala] of Object.entries(linhas))esperado.guide[id].area=fala;
if(JSON.stringify(depoisJ)!==JSON.stringify(esperado))throw Error('mudou mais do que devia');
const faltando=Object.entries(depoisJ.guide).filter(([,g])=>!'area' in g).map(([id])=>id);
if(faltando.length)throw Error('sem area: '+faltando.join(', '));
writeFileSync(file,texto,'utf8');
console.log('ok: area escrita para',Object.keys(linhas).length,'moradores; total no guia',Object.keys(depoisJ.guide).length);
