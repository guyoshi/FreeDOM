/** Laboratório visual (Fase H do plano visual): o "perfil visual" de um projeto — um retrato de
 *  como o jogo deve parecer (hora e clima da cena, luz ambiente, sombras, brilho de borda,
 *  brilho/bloom, partículas, água, umidade visual, vento, qualidade), guardado por projeto em
 *  `settings.visual` (presets nomeados + o ativo opcional). Opt-in: sem `settings.visual` nada
 *  muda. Só apresentação: não toca no save, nas regras nem na simulação. Puro e validado; o
 *  Estúdio de efeitos usa `visualPreviewSteps` para mostrar o perfil no mapa real e o jogo usa
 *  `activeVisual` + `visualLook`/`visualShadow`/`visualWet` para aplicar o perfil ativo no que
 *  ele sabe aplicar. O que o preview não mostra volta como aviso em `visualWarnings`. */
import {z} from 'zod';
import {daylight} from './lighting.ts';

const presetName=z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/);
const percent=z.number().min(0).max(200);
/** Perfil visual: todos os campos são opcionais e limitados. */
export const visualProfileSchema=z.strictObject({
  /** Hora do dia mostrada na cena (0 a 24). A prévia usa; o jogo segue o relógio. */
  hour:z.number().min(0).max(24).optional(),
  /** Céu da cena: limpo, nublado, chuva ou tempestade. A prévia usa; o jogo segue o clima. */
  weather:z.enum(['clear','cloudy','rain','storm']).optional(),
  /** Lua cheia: só referência salva (o jogo segue o calendário). */
  moon:z.enum(['none','full']).optional(),
  /** Perfil de qualidade da prévia: leve desliga brilho, sombras e água, como no jogo. */
  quality:z.enum(['leve','media','alta']).optional(),
  /** Luz ambiente: 100 é a luz do horário; abaixo escurece, acima clareia. */
  ambient:z.number().min(0).max(150).optional(),
  /** Sombras: 0 desliga; 100 é o normal do jogo; a prévia usa o mesmo tanto de opacidade. */
  shadows:z.number().min(0).max(100).optional(),
  /** Brilho de borda do sol baixo: 100 é o normal do jogo (só o jogo aplica). */
  rim:percent.optional(),
  /** Brilho difuso (bloom): 100 é o normal do jogo; a prévia usa como força do filtro. */
  bloom:z.number().min(0).max(100).optional(),
  /** Densidade de partículas: 100 é o normal (na prévia, a intensidade da chuva). */
  particles:z.number().min(0).max(100).optional(),
  /** Água, cáusticas e reflexos: 0 desliga (na prévia, o filtro de água; o brilho vem primeiro). */
  water:z.number().min(0).max(100).optional(),
  /** Umidade visual do chão: 0 é só a da chuva; acima deixa o chão úmido mesmo em tempo seco. */
  wet:z.number().min(0).max(100).optional(),
  /** Normal maps: referência (na prévia use um material da biblioteca). */
  normals:z.boolean().optional(),
  /** Força do relevo (normal maps do projeto): 100 é como a arte foi gerada, 0 achata tudo. */
  relief:percent.optional(),
  /** Vento: força e rajadas em 100 = normal; direção em graus (0 leste, 90 sul). */
  wind:z.strictObject({strength:percent.optional(),direction:z.number().min(0).max(359).optional(),gusts:percent.optional()}).optional()
});
export type VisualProfile=z.infer<typeof visualProfileSchema>;
/** O que o projeto guarda: presets validados e o nome do que está ativo no jogo. */
export const visualSettingsSchema=z.strictObject({presets:z.record(presetName,visualProfileSchema).optional(),active:presetName.optional()});
export type VisualSettings=z.infer<typeof visualSettingsSchema>;
export type VisualFull={hour:number;weather:'clear'|'cloudy'|'rain'|'storm';moon:'none'|'full';quality:'leve'|'media'|'alta';
  ambient:number;shadows:number;rim:number;bloom:number;particles:number;water:number;wet:number;normals:boolean;relief:number;
  wind:{strength:number;direction:number;gusts:number}};
/** "Como está": o perfil vazio (100 em tudo que é do jogo; cena de manhã limpa). */
export const VISUAL_DEFAULTS:VisualFull={hour:9,weather:'clear',moon:'none',quality:'media',
  ambient:100,shadows:100,rim:100,bloom:100,particles:100,water:0,wet:0,normals:false,relief:100,
  wind:{strength:100,direction:90,gusts:100}};
/** O perfil completo: valida o que veio e completa o que falta com os padrões. */
export function visualProfileOf(raw:VisualProfile|undefined):VisualFull{
  const own=visualProfileSchema.parse(raw??{}),d=VISUAL_DEFAULTS,w=own.wind??{};
  return {hour:own.hour??d.hour,weather:own.weather??d.weather,moon:own.moon??d.moon,quality:own.quality??d.quality,
    ambient:own.ambient??d.ambient,shadows:own.shadows??d.shadows,rim:own.rim??d.rim,bloom:own.bloom??d.bloom,
    particles:own.particles??d.particles,water:own.water??d.water,wet:own.wet??d.wet,normals:own.normals??d.normals,
    relief:own.relief??d.relief,
    wind:{strength:w.strength??d.wind.strength,direction:w.direction??d.wind.direction,gusts:w.gusts??d.wind.gusts}};
}
/** As configurações visuais do projeto, validadas; vazio quando o projeto não optou. */
export function visualSettingsOf(project:{settings?:{visual?:VisualSettings}}):VisualSettings{
  const parsed=visualSettingsSchema.safeParse(project.settings?.visual??{});
  return parsed.success?parsed.data:{};
}
/** O perfil ativo do projeto (nome + completo), ou undefined quando não há. */
export function activeVisual(project:{settings?:{visual?:VisualSettings}}):{name:string;profile:VisualFull}|undefined{
  const settings=visualSettingsOf(project),name=settings.active;if(!name)return undefined;
  const raw=settings.presets?.[name];if(!raw)return undefined;
  try{return {name,profile:visualProfileOf(raw)};}catch{return undefined;}
}
/** Um passo de efeito como o Estúdio de efeitos já entende (ações de events.ts). */
export type VisualStep=Record<string,unknown>&{action:string};
/** Aviso em palavras simples: o que a prévia não mostra ou o que precisa de cuidado. */
export type VisualNote={code:string;text:string};
const clamp=(v:number,low:number,high:number)=>Math.max(low,Math.min(high,v));
const hex=(r:number,g:number,b:number)=>'#'+[r,g,b].map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');
/** A luz ambiente do horário, escurecida ou clareada pelo "luz ambiente" do perfil (100 = como é). */
export function visualAmbient(hour:number,factor:number,sun?:{dawn?:number;dusk?:number}):string{
  const base=daylight(hour,sun),k=clamp(factor/100,0,1.5);
  const ch=(i:number)=>parseInt(base.slice(i,i+2),16)*k;
  return hex(ch(1),ch(3),ch(5));
}
/** O que a prévia monta com o perfil: uma receita curta de efeitos já existentes (hora, luz,
 *  sombras, clima, brilho/água) e o quanto de umidade o chão pede. */
export function visualPreviewSteps(raw:VisualProfile|undefined,sun?:{dawn?:number;dusk?:number}):{profile:VisualFull;steps:VisualStep[];wet:number}{
  const p=visualProfileOf(raw),steps:VisualStep[]=[],fx=p.quality!=='leve';
  steps.push({action:'daynight.set',enabled:false,dayLengthMs:60000,startHour:p.hour,sync:false});
  steps.push({action:'lighting.ambient',color:visualAmbient(p.hour,p.ambient,sun)});
  if(fx&&p.shadows>0)steps.push({action:'lighting.shadows',enabled:true,opacity:Math.round(clamp(p.shadows/100*.55,0,1)*1000)/1000});
  if(p.weather==='rain'||p.weather==='storm'){
    steps.push({action:'weather.set',weather:'rain',intensity:Math.round(clamp(.15+p.particles/100*.85,.05,1)*1000)/1000});
    if(p.weather==='storm')steps.push({action:'weather.lightning',minSeconds:6,maxSeconds:14});
  }else steps.push({action:'weather.set',weather:'none',intensity:0});
  if(fx&&p.bloom>0)steps.push({action:'filter.set',filter:'bloom',strength:Math.round(clamp(p.bloom/100*.4,0,1)*1000)/1000});
  else if(fx&&p.water>0)steps.push({action:'filter.set',filter:'water',strength:Math.round(clamp(p.water/100*.5,0,1)*1000)/1000});
  return {profile:p,steps,wet:p.wet>0?visualWetFloor(raw):0};
}
/** A umidade visual que o perfil pede para o chão (0 a 1); 0 não muda nada. */
export function visualWetFloor(raw:VisualProfile|undefined):number{
  return clamp(visualProfileOf(raw).wet/100,0,1);
}
/** A força do relevo que o perfil pede (0 a 2; 1 é a arte como foi gerada). Vale no jogo e no laboratório. */
export function visualRelief(raw:VisualProfile|undefined):number{
  return clamp(visualProfileOf(raw).relief/100,0,2);
}
/** O que a prévia precisa saber do computador e do projeto para avisar direito. */
export type VisualCaps={webgl:boolean;ground:boolean};
/** Avisos do perfil, em palavras simples (o que a prévia não mostra, o que exige WebGL ou dado). */
export function visualWarnings(raw:VisualProfile|undefined,caps:VisualCaps):VisualNote[]{
  const p=visualProfileOf(raw),out:VisualNote[]=[];
  const looks=p.ambient!==100||p.bloom>0||p.shadows>0||p.water>0;
  if(!caps.webgl&&looks)out.push({code:'webgl',text:'Sem WebGL, luz ambiente, brilho, sombras e água não aparecem na prévia.'});
  if(p.quality==='leve'&&looks)out.push({code:'leve',text:'Qualidade leve desliga brilho, sombras e água — na prévia e no jogo.'});
  if(p.quality!=='leve'&&p.bloom>0&&p.water>0)out.push({code:'one-filter',text:'A prévia mostra um filtro por vez: fica o brilho; a água só aparece no jogo.'});
  if(p.rim!==100)out.push({code:'rim',text:'Brilho de borda vale no jogo; a prévia não mostra.'});
  if(p.wind.strength!==100||p.wind.gusts!==100||p.wind.direction!==90)out.push({code:'wind',text:'Vento: as setas da prévia (quando ligadas) mostram a força, a direção e as rajadas do perfil; no jogo o vento vem do céu e do campo do projeto.'});
  if(p.wet>0&&!caps.ground)out.push({code:'no-ground',text:'O chão úmido precisa do chão vivo do projeto (settings.ground) para aparecer.'});
  if(p.moon==='full')out.push({code:'moon',text:'Lua cheia é do calendário do jogo; fica salva como referência.'});
  if(p.normals)out.push({code:'normals',text:'Normal maps: escolha um material da biblioteca em Avançado para ver o relevo na prévia.'});
  if(p.relief!==100)out.push({code:'relief',text:'Força do relevo: vale no jogo para os normal maps do projeto (settings.relief); na prévia o relevo é o do material da biblioteca.'});
  if(p.weather==='cloudy')out.push({code:'cloudy',text:'Nublado não muda o céu da prévia; no jogo a luz fica mais baixa e as nuvens correm.'});
  if(p.particles!==100&&p.weather!=='rain'&&p.weather!=='storm')out.push({code:'particles',text:'Partículas: a prévia só mostra na chuva; no jogo valem folhas, pólen e bichos.'});
  return out;
}
/** O jogo aplica o perfil ativo no que ele sabe aplicar: brilho difuso e brilho de borda do
 *  horário (100 = como o jogo já faz). Sem perfil, devolve o que recebeu. */
export function visualLook<T extends {bloom:number;rim?:{side:number;strength:number}}>(look:T,raw:VisualProfile|undefined):T{
  if(!raw)return look;
  const p=visualProfileOf(raw),rim=look.rim?{...look.rim,strength:look.rim.strength*(p.rim/100)}:undefined;
  return {...look,bloom:clamp(look.bloom*(p.bloom/100),0,1),...(rim?{rim}:{})};
}
/** A sombra do sol que o desenho recebe: o tanto de sombra do perfil (100 = normal; 0 sem sombra). */
export function visualShadow<T extends {dx:number;length:number;alpha:number}>(sun:T|undefined,raw:VisualProfile|undefined):T|undefined{
  if(!sun||!raw)return sun;
  const k=clamp(visualProfileOf(raw).shadows/100,0,1);
  return {...sun,alpha:sun.alpha*k,length:sun.length*(.6+.4*k)};
}
/** A umidade do chão que o desenho recebe: a da chuva ou a que o perfil garante (0 nenhuma). */
export function visualWet(wet:number,raw:VisualProfile|undefined):number{
  return raw?Math.max(wet,visualWetFloor(raw)):wet;
}
/** Uma seta do vento na prévia (Fase Final do plano visual): posição no mapa (0 a 1), o vetor já
 *  multiplicado pela força (`dx`/`dy`), a força e o tanto de rajada naquele canto (0 a 1). */
export type WindArrow={x:number;y:number;dx:number;dy:number;speed:number;gust:number};
/** O vento do perfil num ponto da prévia (x e y de 0 a 1): direção em graus (0 leste, 90 sul),
 *  força (100% = 1; até 200% e a seta fica maior) e rajadas como manchas de vento mais forte que
 *  viajam pelo mapa. Puro e determinístico: o mesmo perfil dá sempre as mesmas setas. */
export function visualWindAt(raw:VisualProfile|undefined,x:number,y:number):{x:number;y:number;speed:number;gust:number}{
  const p=visualProfileOf(raw),rad=p.wind.direction*Math.PI/180;
  const strength=clamp(p.wind.strength/100,0,2),gusts=clamp(p.wind.gusts/100,0,2);
  const patch=.5+.5*Math.sin(x*6.1+y*4.3+Math.sin(y*5.7-x*3.3)*1.7);
  const gust=clamp(gusts*patch,0,1),speed=Math.max(0,Math.min(2.5,strength*(.7+.3*patch)*(1+.3*gust)));
  return {x:Math.cos(rad),y:Math.sin(rad),speed,gust};
}
/** As setas do vento da prévia: uma grade `cols`×`rows` sobre o mapa, com a direção, a força e as
 *  manchas de rajada do perfil (o "vetor de vento no laboratório" que o plano deixou para o fim). */
export function visualWindVectors(raw:VisualProfile|undefined,cols=9,rows=6):WindArrow[]{
  const out:WindArrow[]=[],c=Math.max(1,Math.min(24,Math.round(cols))),r=Math.max(1,Math.min(24,Math.round(rows)));
  for(let j=0;j<r;j++)for(let i=0;i<c;i++){
    const x=(i+.5)/c,y=(j+.5)/r,v=visualWindAt(raw,x,y);
    out.push({x,y,dx:v.x*v.speed,dy:v.y*v.speed,speed:v.speed,gust:v.gust});
  }
  return out;
}
export type VisualExport={schemaVersion:1;name:string;profile:VisualProfile};
/** O arquivo de um perfil para guardar ou passar adiante (validado). */
export function visualExportJson(name:string,raw:VisualProfile|undefined):VisualExport{
  return {schemaVersion:1,name:presetName.parse(name),profile:visualProfileSchema.parse(raw??{})};
}
/** Lê um perfil exportado (arquivo com nome+perfil, só o perfil, ou {visual:{name,profile}}). */
export function visualImport(value:unknown,fallbackName='importado'):{name:string;profile:VisualProfile}{
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Arquivo de perfil visual inválido.');
  const data=value as {name?:unknown;profile?:unknown;visual?:unknown};
  const body=(data.visual&&typeof data.visual==='object'?data.visual:data) as {name?:unknown;profile?:unknown};
  const candidate=body.profile??body;
  if(!candidate||typeof candidate!=='object'||Array.isArray(candidate))throw Error('Arquivo de perfil visual inválido.');
  const name=typeof body.name==='string'&&presetName.safeParse(body.name).success?body.name:fallbackName;
  return {name,profile:visualProfileSchema.parse(candidate)};
}
