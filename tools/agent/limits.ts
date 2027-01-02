/** Limites declarados do FreeDOM Agent, numa fonte só: a CLI recusa fora da faixa com
 *  USAGE antes de qualquer efeito colateral e o daemon recusa o mesmo pedido direto
 *  com USAGE, em vez de grampear em silêncio (grampear faz o pedido virar outra coisa
 *  sem ninguém saber: `--hold 0` virando 80 ms, `--limit -5` virando "sem corte").
 *  Zero explícito é zero; NaN e texto onde vai número são erro, não padrão escondido. */

export const LIMITS={
  viewport:{widthMin:320,widthMax:7680,heightMin:240,heightMax:4320},
  seed:{min:1,max:4294967295},
  keyHoldMs:{min:0,max:10000},
  keyTimes:{min:1,max:200},
  dragSteps:{min:1,max:60},
  dragHoldMs:{min:0,max:5000},
  waitTimeoutMs:{min:50,max:120000},
  stepTicks:{min:1,max:5000},
  perfSeconds:{min:0.5,max:30},
  inspectLimit:{min:1,max:200},
  inspectEntity:{maxLength:128},
  editBatchOps:{min:1,max:100},
  benchmarkRepeat:{min:1,max:20},
  listLimit:{min:1,max:200},
  queryFields:{maxFields:20,maxLength:64},
  listsSummary:{objectsFrom:20,anyFrom:80,sampleObjects:3,samplePrimitives:12,referencesFrom:10},
  projectCache:{minBytes:1000000},
  lines:{min:1,max:1000000},
  tokens:{min:1,max:1000000},
  chars:{min:1,max:1000000},
  coord:{min:-100000,max:100000},
  wheelDy:{min:-100000,max:100000},
  tolerance:{min:0,max:1},
  threshold:{min:0,max:255},
  bodyBytes:1024*1024,
} as const;

export type Checked<T>={ok:true;value:T}|{ok:false;error:string};
const ok=<T>(value:T):Checked<T>=>({ok:true,value});
const bad=(error:string):Checked<never>=>({ok:false,error});

/** Inteiro dentro da faixa. Aceita número (daemon) ou texto decimal (CLI); recusa
 *  fração, NaN, infinito, texto não numérico e fora da faixa — sem arredondar. */
export function intInRange(value:unknown,label:string,min:number,max:number):Checked<number>{
  let n:number;
  if(typeof value==='number')n=value;
  else if(typeof value==='string'&&/^-?\d+$/.test(value.trim()))n=Number(value.trim());
  else return bad(`${label} pede um número inteiro entre ${min} e ${max} (recebido: ${JSON.stringify(value)}).`);
  if(!Number.isInteger(n)||n<min||n>max)
    return bad(`${label} pede um número inteiro entre ${min} e ${max} (recebido: ${JSON.stringify(value)}).`);
  return ok(n);
}

/** Número (pode ser fracionário) dentro da faixa, finito. */
export function numInRange(value:unknown,label:string,min:number,max:number):Checked<number>{
  let n:number;
  if(typeof value==='number')n=value;
  else if(typeof value==='string'&&value.trim()!==''&&Number.isFinite(Number(value)))n=Number(value);
  else return bad(`${label} pede um número entre ${min} e ${max} (recebido: ${JSON.stringify(value)}).`);
  if(!Number.isFinite(n)||n<min||n>max)
    return bad(`${label} pede um número entre ${min} e ${max} (recebido: ${JSON.stringify(value)}).`);
  return ok(n);
}

/** Coordenada finita dentro da faixa declarada (tela e mundo). */
export function coordInRange(value:unknown,label:string):Checked<number>{
  return numInRange(value,label,LIMITS.coord.min,LIMITS.coord.max);
}

export type Viewport={width:number;height:number};
export function parseViewport(value:unknown,label='--viewport'):Checked<Viewport>{
  const m=typeof value==='string'?/^(\d+)x(\d+)$/.exec(value.trim()):null;
  if(!m)return bad(`${label} no formato 1280x720 (recebido: ${JSON.stringify(value)}).`);
  const width=intInRange(m[1],`${label} (largura)`,LIMITS.viewport.widthMin,LIMITS.viewport.widthMax);
  if(!width.ok)return width;
  const height=intInRange(m[2],`${label} (altura)`,LIMITS.viewport.heightMin,LIMITS.viewport.heightMax);
  if(!height.ok)return height;
  return ok({width:width.value,height:height.value});
}

export const MOUSE_BUTTONS=['left','right','middle'] as const;
export type MouseButton=typeof MOUSE_BUTTONS[number];
export function parseButton(value:unknown,label='--button'):Checked<MouseButton>{
  return (MOUSE_BUTTONS as readonly string[]).includes(value as string)
    ?ok(value as MouseButton)
    :bad(`${label} pede left, right ou middle (recebido: ${JSON.stringify(value)}).`);
}

/** Condição de espera conhecida. Nome errado é erro de uso na hora, não uma espera
 *  inteira até o timeout parecer que a condição só não aconteceu. */
export function parseWaitCondition(value:unknown):Checked<string>{
  const cond=typeof value==='string'?value:'';
  if(['ready','title','playing','dialog','no-dialog'].includes(cond))return ok(cond);
  if(/^(text|notext|sel):.+$/s.test(cond))return ok(cond);
  if(/^log>=\d+$/.test(cond))return ok(cond);
  return bad(`Condição de espera desconhecida: ${JSON.stringify(value)}. Use ready|title|playing|dialog|no-dialog|text:<trecho>|notext:<trecho>|sel:<css>|log>=N.`);
}

/** Seções de inspeção: lista de nomes bem formados. O conjunto válido quem conhece é
 *  a página (um jogo pode registrar seção própria), então aqui só o formato é
 *  conferido; seção pedida que não volta é avisada pelo nome na resposta. */
export function parseSections(value:unknown,label='--section'):Checked<string[]>{
  if(typeof value!=='string'||!value.trim())return bad(`${label} pede nomes de seção separados por vírgula.`);
  const names=value.split(',').map(s=>s.trim());
  const wrong=names.filter(n=>!/^[A-Za-z][A-Za-z0-9_-]*$/.test(n));
  if(wrong.length)return bad(`${label}: nome de seção mal formado: ${wrong.map(n=>JSON.stringify(n)).join(', ')}.`);
  return ok([...new Set(names)]);
}

/** Id de entidade do filtro de inspeção (`--entity`, distinto do `--id` de sessão):
 *  texto não vazio até o teto declarado, sem caractere de controle. O casamento é
 *  por id/item/name na página; aqui só o formato é conferido. */
export function parseEntityId(value:unknown,label='--entity'):Checked<string>{
  if(typeof value!=='string'||!value.trim()||value.trim().length>LIMITS.inspectEntity.maxLength
    ||/[\u0000-\u001f\u007f]/.test(value))
    return bad(`${label} pede um id de entidade de 1 a ${LIMITS.inspectEntity.maxLength} caracteres, sem controle (recebido: ${JSON.stringify(value)}).`);
  return ok(value.trim());
}

/** Campos pedidos por `query --fields` (projeção): nomes separados por vírgula, cada um
 *  com segmentos simples (letra, dígito, `_`, `$`, `-`) e caminho por ponto, ex.: `price`,
 *  `profile.traits`, `entities.0.name`. Nome de protótipo (`__proto__`, `constructor`,
 *  `prototype`) é recusado nomeando o campo; duplicado some (o pedido é o mesmo);
 *  acima do teto declarado é erro nomeado, nunca corte silencioso. */
const FIELD_SEGMENT=/^[A-Za-z0-9_$-]+$/;
const BLOCKED_FIELDS=['__proto__','constructor','prototype'];
export function parseQueryFields(value:unknown,label='--fields'):Checked<string[]>{
  if(typeof value!=='string'||!value.trim())return bad(`${label} pede nomes de campo separados por vírgula (ex.: price,category).`);
  if(value.length>LIMITS.queryFields.maxLength)
    return bad(`${label} passa do teto de ${LIMITS.queryFields.maxLength} caracteres (recebido: ${value.length}).`);
  const names=value.split(',').map(s=>s.trim());
  for(const name of names){
    if(!name)return bad(`${label}: campo vazio em ${JSON.stringify(value)} (ex.: price,category).`);
    const parts=name.split('.');
    if(parts.some(p=>!FIELD_SEGMENT.test(p)))
      return bad(`${label}: campo mal formado: ${JSON.stringify(name)} (use caminho simples, ex.: price, profile.traits, entities.0.name).`);
    const blocked=parts.find(p=>BLOCKED_FIELDS.includes(p));
    if(blocked)return bad(`${label}: campo proibido: ${JSON.stringify(name)} (${blocked} não é dado do projeto).`);
  }
  const unique=[...new Set(names)];
  if(unique.length>LIMITS.queryFields.maxFields)
    return bad(`${label} pede ${unique.length} campos; o teto é ${LIMITS.queryFields.maxFields} por consulta.`);
  return ok(unique);
}

/** Faixa de linhas do `code read --lines A-B`, em linhas do arquivo (linha 1 é a
 *  primeira, as mesmas que o `code outline` mostra em line/endLine). Só INICIO-FIM com
 *  inteiros dentro da faixa declarada e início <= fim; texto solto, zero, negativo,
 *  fração, faixa invertida ou sem traço é erro nomeado — nada vira "a faixa mais
 *  próxima" em silêncio. */
export function parseLineRange(value:unknown,label='--lines'):Checked<{from:number;to:number}>{
  if(typeof value!=='string'||!value.trim())
    return bad(`${label} pede uma faixa INICIO-FIM (ex.: --lines 120-160).`);
  const m=/^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(value);
  if(!m)
    return bad(`${label}: faixa mal formada: ${JSON.stringify(value)} (use INICIO-FIM, ex.: 120-160).`);
  const from=intInRange(m[1],`${label} início`,LIMITS.lines.min,LIMITS.lines.max);
  if(!from.ok)return from;
  const to=intInRange(m[2],`${label} fim`,LIMITS.lines.min,LIMITS.lines.max);
  if(!to.ok)return to;
  if(to.value<from.value)
    return bad(`${label}: o fim ${to.value} é antes do início ${from.value} (use INICIO-FIM com início <= fim).`);
  return ok({from:from.value,to:to.value});
}

/** Modo das listas grandes na resposta (`--lists`). `summary` (o padrão) resume lista
 *  grande — diz quantos itens são e mostra os primeiros — em vez de cortar em silêncio;
 *  `full` devolve a lista inteira para quem precisa dela. Valor fora desses dois é erro
 *  nomeado, não outro modo escondido. */
export function parseLists(value:unknown,label='--lists'):Checked<'summary'|'full'>{
  const v=typeof value==='string'?value.trim():'';
  if(v==='summary'||v==='full')return ok(v);
  return bad(`${label} aceita summary (padrão: lista grande vem resumida, com o tamanho e os primeiros itens) ou full (lista inteira). Recebido: ${JSON.stringify(value)}.`);
}

/** Partes que o `code outline --parts` deixa escolher: o mapa inteiro ou só as partes
 *  pedidas (símbolos, imports, exports, headings, tests, importers). Nome que não existe
 *  é erro nomeando os que valem; repetido some; ordem não importa. */
export const OUTLINE_PARTS=['symbols','imports','exports','headings','tests','importers'] as const;
export type OutlinePart=typeof OUTLINE_PARTS[number];
export function parseOutlineParts(value:unknown,label='--parts'):Checked<OutlinePart[]>{
  if(typeof value!=='string'||!value.trim())
    return bad(`${label} pede as partes do mapa separadas por vírgula (ex.: --parts symbols,exports).`);
  const names=value.split(',').map(s=>s.trim());
  if(names.some(n=>!n))
    return bad(`${label}: parte vazia em ${JSON.stringify(value)} (ex.: --parts symbols,exports).`);
  const ruins=names.filter(n=>!(OUTLINE_PARTS as readonly string[]).includes(n));
  if(ruins.length)
    return bad(`${label}: parte desconhecida: ${ruins.map(n=>JSON.stringify(n)).join(', ')}. Valem: ${OUTLINE_PARTS.join(', ')}.`);
  return ok([...new Set(names)] as OutlinePart[]);
}

type Body=Record<string,unknown>;
const point=(value:unknown,label:string):Checked<{x:number;y:number}>=>{
  if(!value||typeof value!=='object')return bad(`${label} pede um ponto {x,y}.`);
  const p=value as Body;
  const x=coordInRange(p.x,`${label}.x`);if(!x.ok)return x;
  const y=coordInRange(p.y,`${label}.y`);if(!y.ok)return y;
  return ok({x:x.value,y:y.value});
};

/** Valida o corpo de POST /act (daemon) com as mesmas faixas da CLI. Devolve o corpo
 *  normalizado (só campos conhecidos, números conferidos) ou o erro de uso. */
export function validateActBody(body:Body):Checked<Body>{
  const type=body.type;
  if(type==='key'){
    if(typeof body.key!=='string'||!body.key)return bad('Diga a tecla (key).');
    if(body.hold==='down'||body.hold==='up')return ok({type,key:body.key,hold:body.hold});
    const hold=body.hold===undefined?ok(0):intInRange(body.hold,'hold (ms)',LIMITS.keyHoldMs.min,LIMITS.keyHoldMs.max);
    if(!hold.ok)return hold;
    const times=body.times===undefined?ok(1):intInRange(body.times,'times',LIMITS.keyTimes.min,LIMITS.keyTimes.max);
    if(!times.ok)return times;
    return ok({type,key:body.key,hold:hold.value,times:times.value});
  }
  if(type==='click'){
    const button=body.button===undefined?ok<MouseButton>('left'):parseButton(body.button,'button');
    if(!button.ok)return button;
    if(typeof body.text==='string'&&body.text)return ok({type,text:body.text,button:button.value});
    if(body.world!==undefined){
      const world=point(body.world,'world');if(!world.ok)return world;
      return ok({type,world:world.value,button:button.value});
    }
    const x=coordInRange(body.x,'x');if(!x.ok)return x;
    const y=coordInRange(body.y,'y');if(!y.ok)return y;
    return ok({type,x:x.value,y:y.value,button:button.value});
  }
  if(type==='drag'){
    const from=point(body.from,'from');if(!from.ok)return from;
    const to=point(body.to,'to');if(!to.ok)return to;
    const steps=body.steps===undefined?ok(10):intInRange(body.steps,'steps',LIMITS.dragSteps.min,LIMITS.dragSteps.max);
    if(!steps.ok)return steps;
    const hold=body.hold===undefined?ok(80):intInRange(body.hold,'hold (ms)',LIMITS.dragHoldMs.min,LIMITS.dragHoldMs.max);
    if(!hold.ok)return hold;
    return ok({type,from:from.value,to:to.value,steps:steps.value,hold:hold.value});
  }
  if(type==='wheel'){
    const dy=numInRange(body.dy,'dy',LIMITS.wheelDy.min,LIMITS.wheelDy.max);
    if(!dy.ok)return dy;
    const out:Body={type,dy:dy.value};
    if(body.x!==undefined||body.y!==undefined){
      const x=coordInRange(body.x,'x');if(!x.ok)return x;
      const y=coordInRange(body.y,'y');if(!y.ok)return y;
      out.x=x.value;out.y=y.value;
    }
    return ok(out);
  }
  if(type==='tap'){
    const x=coordInRange(body.x,'x');if(!x.ok)return x;
    const y=coordInRange(body.y,'y');if(!y.ok)return y;
    return ok({type,x:x.value,y:y.value});
  }
  return bad(`Ação desconhecida: ${JSON.stringify(type)}`);
}

export function validatePerfBody(body:Body):Checked<{seconds:number}>{
  const seconds=body.seconds===undefined?ok(3)
    :numInRange(body.seconds,'seconds',LIMITS.perfSeconds.min,LIMITS.perfSeconds.max);
  return seconds.ok?ok({seconds:seconds.value}):seconds;
}

export function validateStepBody(body:Body):Checked<{ticks:number}>{
  const ticks=body.ticks===undefined?ok(1)
    :intInRange(body.ticks,'ticks',LIMITS.stepTicks.min,LIMITS.stepTicks.max);
  return ticks.ok?ok({ticks:ticks.value}):ticks;
}

/** Ajustes de teste (agent dev): a ação é da lista fechada; o valor vai como veio, e é a própria
 *  página (só em modo de teste) que valida e recusa o que não serve. */
export const DEV_ACTIONS=['import','overrides','clear-overrides','hour','camera','travel','house'] as const;
export function validateDevBody(body:Body):Checked<{action:string;arg:unknown}>{
  const action=typeof body.action==='string'?body.action.trim():'';
  if(!(DEV_ACTIONS as readonly string[]).includes(action))
    return bad(`Ajuste de teste desconhecido: ${JSON.stringify(body.action??null)} (use: ${DEV_ACTIONS.join(', ')}).`);
  return ok({action,arg:body.arg});
}

export function validateWaitBody(body:Body):Checked<{for:string;timeoutMs:number}>{
  const cond=parseWaitCondition(body.for);if(!cond.ok)return cond;
  const timeoutMs=body.timeoutMs===undefined?ok(15000)
    :intInRange(body.timeoutMs,'timeoutMs',LIMITS.waitTimeoutMs.min,LIMITS.waitTimeoutMs.max);
  return timeoutMs.ok?ok({for:cond.value,timeoutMs:timeoutMs.value}):timeoutMs;
}

/** Parâmetros de GET /inspect: limit presente tem de ser inteiro na faixa (ausente =
 *  sem corte, que é o padrão interno); sections, nomes bem formados. */
export function validateInspectParams(params:URLSearchParams):Checked<{sections?:string[];limit:number;entity?:string}>{
  let sections:string[]|undefined;
  const rawSections=params.get('sections');
  if(rawSections!==null){
    const parsed=parseSections(rawSections,'sections');
    if(!parsed.ok)return parsed;
    sections=parsed.value;
  }
  let limit=0;
  const rawLimit=params.get('limit');
  if(rawLimit!==null){
    const parsed=intInRange(rawLimit,'limit',LIMITS.inspectLimit.min,LIMITS.inspectLimit.max);
    if(!parsed.ok)return parsed;
    limit=parsed.value;
  }
  let entity:string|undefined;
  const rawEntity=params.get('entity');
  if(rawEntity!==null){
    const parsed=parseEntityId(rawEntity,'entity');
    if(!parsed.ok)return parsed;
    entity=parsed.value;
  }
  return ok({sections,limit,entity});
}
