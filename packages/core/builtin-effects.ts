/** Fixed effects shipped with FreeDOM: every project can run them by ID, none can change them.
    Project-specific effects are ordinary recipes of the project (made by hand or by an AI). */
import {effectPresets} from './effects.ts';
/** Stands for "whoever the effect is run on"; filled in when the effect runs. */
export const EFFECT_TARGET='fx-alvo';
export type BuiltinEffect={id:string;name:string;kind:'screen'|'action';group?:string;steps:readonly Record<string,unknown>[]};
const screenNames:Record<string,string>={'fx-clear':'Dia / limpar','fx-night':'Noite com lanterna','fx-rain':'Chuva','fx-tempestade':'Tempestade','fx-snow':'Neve','fx-memory':'Memória sépia','fx-cycle':'Ciclo dia/noite','fx-water':'Ondulação','fx-fog':'Névoa'};
const burst=(color:string,count:number)=>({action:'particles.burst',entityId:EFFECT_TARGET,count,color});
const wait=(durationMs:number)=>({action:'wait',durationMs});
const emote=(name:string,durationMs=1200)=>({action:'actor.emote',entityId:EFFECT_TARGET,emote:name,durationMs});
const anim=(animation:string,durationMs:number)=>({action:'actor.animate',entityId:EFFECT_TARGET,animation,durationMs});
const tint=(material:string,strength:number)=>({action:'material.set',targetId:EFFECT_TARGET,material,strength});
const untint=tint('none',0);
const shake=(durationMs:number,intensity:number)=>({action:'camera.shake',durationMs,intensity});
const flash=(color:string,durationMs=160)=>({action:'camera.flash',durationMs,color});
const act=(group:string,id:string,name:string,steps:Record<string,unknown>[]):BuiltinEffect=>({id:'fx-'+id,name,kind:'action',group,steps});
/** Ready-made action effects for the most common moments of a game. */
const actionEffects:BuiltinEffect[]=[
 act('Trabalho','cortar','Cortar madeira',[anim('shake',300),burst('#a86b32',14),wait(150),burst('#7cbf4b',10)]),
 act('Trabalho','minerar','Minerar pedra',[anim('bounce',300),shake(150,.006),burst('#b9bec7',18),wait(120),burst('#6f7683',8)]),
 act('Trabalho','cavar','Cavar',[anim('bounce',350),burst('#8a5a34',20)]),
 act('Trabalho','regar','Regar',[burst('#6ec6ff',16),wait(180),burst('#a9e1ff',14),wait(180),burst('#6ec6ff',10)]),
 act('Trabalho','plantar','Plantar',[anim('bounce',300),burst('#8a5a34',10),wait(150),burst('#8fe06a',14)]),
 act('Trabalho','pescar','Fisgou um peixe',[emote('exclamation',600),anim('bounce',400),burst('#8fd8ff',24)]),
 act('Trabalho','cozinhar','Cozinhar',[anim('march',700),burst('#ffffff',10),wait(250),burst('#ffd089',12),emote('happy',800)]),
 act('Trabalho','construir','Construir',[anim('shake',250),burst('#d9b98a',14),wait(200),anim('shake',250),burst('#d9b98a',14),wait(150),burst('#ffe66b',18)]),
 act('Conquistas','coletar','Coletar item',[anim('pulse',250),burst('#ffffff',10),burst('#ffe66b',10)]),
 act('Conquistas','moedas','Ganhar moedas',[burst('#ffd23f',18),wait(140),burst('#fff1a8',14),anim('pulse',250)]),
 act('Conquistas','nivel','Subir de nível',[flash('#fff6c2'),tint('glow',.8),anim('spin',600),burst('#ffe66b',36),wait(200),burst('#ffffff',24),emote('happy',900),untint]),
 act('Conquistas','missao','Missão concluída',[tint('glow',.6),anim('bounce',600),burst('#7be08a',28),wait(200),burst('#ffe66b',20),untint]),
 act('Conquistas','raro','Item raro',[flash('#e9d4ff'),tint('glow',1),burst('#c58bff',30),wait(250),burst('#7fe7ff',24),wait(400),untint]),
 act('Conquistas','ideia','Teve uma ideia',[emote('idea'),burst('#ffe66b',12),anim('pulse',300)]),
 act('Emoções','apaixonado','Apaixonado',[emote('heart',1400),burst('#ff6f9c',18),anim('pulse',600)]),
 act('Emoções','comemorar','Comemorar',[anim('bounce',700),emote('music'),burst('#ff8fb3',16),wait(150),burst('#7fe7ff',16)]),
 act('Emoções','triste','Triste',[tint('grayscale',.6),emote('sad',1500),untint]),
 act('Emoções','bravo','Bravo',[tint('sepia',.5),anim('shake',600),emote('angry'),burst('#ff5a3c',12),untint]),
 act('Emoções','susto','Levar um susto',[emote('exclamation',700),anim('bounce',300),shake(150,.005)]),
 act('Emoções','duvida','Ficar em dúvida',[emote('question',1300),anim('shake',350)]),
 act('Emoções','sono','Com sono',[emote('sleep',1800),anim('pulse',900)]),
 act('Emoções','nervoso','Nervoso',[emote('sweat',1100),anim('shake',700),burst('#8fd8ff',8)]),
 act('Estados','curar','Curar',[tint('glow',.5),burst('#7dff9b',20),wait(250),burst('#d8ffe0',14),wait(250),untint]),
 act('Estados','dano','Levar dano',[flash('#ff4040',120),shake(200,.008),burst('#ff4d4d',14),anim('shake',300)]),
 act('Estados','desmaiar','Desmaiar',[anim('fall',1200),emote('dots',900)]),
 act('Estados','envenenado','Envenenado',[tint('wind',.5),burst('#9b5cff',12),wait(300),burst('#7ccf3a',12),emote('sweat',800),untint]),
 act('Estados','congelado','Congelado',[tint('pixelate',.25),burst('#c8f1ff',24),wait(900),untint,burst('#ffffff',14)]),
 act('Estados','energia','Recuperar energia',[tint('glow',.6),burst('#ffb03a',18),anim('pulse',600),untint]),
 act('Estados','surgir','Aparecer',[tint('dissolve',.8),burst('#bfe8ff',20),wait(180),tint('dissolve',.4),wait(180),untint,flash('#ffffff',100)]),
 act('Estados','teleporte','Teleporte',[anim('spin',500),tint('dissolve',.4),burst('#8ad7ff',24),wait(200),tint('dissolve',.9),burst('#c58bff',24),wait(250),untint])
];
export const builtinEffects:readonly BuiltinEffect[]=[
 ...effectPresets().map(p=>({id:p.id,name:screenNames[p.id]??p.id,kind:'screen' as const,steps:p.steps})),
 {id:'fx-colheita',name:'Colheita brilhante',kind:'action',group:'Trabalho',steps:[{action:'material.set',targetId:EFFECT_TARGET,material:'glow',strength:.7},burst('#ffe66b',24),{action:'wait',durationMs:600},{action:'material.set',targetId:EFFECT_TARGET,material:'none',strength:0}]},
 {id:'fx-impacto',name:'Impacto',kind:'action',group:'Estados',steps:[{action:'camera.shake',durationMs:300,intensity:.01},burst('#ffffff',16)]},
 {id:'fx-presente',name:'Presente recebido',kind:'action',group:'Conquistas',steps:[burst('#ff8fb3',20),{action:'wait',durationMs:250},burst('#ffe66b',12)]},
 ...actionEffects
];
/** A project recipe or, failing that, a fixed effect of the engine. */
export function findRecipe<T extends {id:string}>(library:readonly T[],id:string):T|undefined{
 return library.find(r=>r.id===id)??builtinEffects.find(e=>e.id===id) as unknown as T|undefined;
}
