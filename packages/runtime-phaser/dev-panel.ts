/** Modo DEV panel: fixed glass on the right, never modal — the game stays
 * clickable on the left. Icon tabs with tooltips, chosen option lit, no
 * explanatory text under headings. Every action that changes the partida
 * asks for confirmation inside the panel first; the footer (restore the
 * pre-DEV snapshot, manual save, autosave switch) is always visible. */
import {button,div,el,icon,span} from './ui-kit.ts';
import type {icons} from './ui-kit.ts';
import './dev-panel.css';
import {TIME_PRESETS,overrideHoursLeft} from '../core/dev-mode.ts';
import type {DevOverrides} from '../core/dev-mode.ts';

export type DevView={
  day:number;hour:number;weather:string;cloudy:boolean;heatwave:boolean;
  tide:number;fullMoon:boolean;meteors:boolean;
  overrides:DevOverrides;frozenClock:boolean;speed:string;
  allowAutosave:boolean;hasSnapshot:boolean;
  currencies:{id:string;name:string;amount:number}[];
  items:{id:string;name:string}[];
  residents:{id:string;name:string}[];
  away:{id:string;name:string}[];
  species:{id:string;name:string}[];
  fogAreas:{id:string;closed:boolean}[];
  tracks:{id:string;label:string}[];
  ambience:{id:string;label:string;mode:'normal'|'solo'|'mudo'}[];
  overlays:Record<string,boolean>;
  inspector:string;
  milestone?:string;firstStep?:string;
  diag:{fps:number;frameMs:number;heap?:number;lod:string;perf:string;
    state:string;save:string;errors:string[];log:string[]};
};
export type DevHost={
  view:()=>DevView;
  /** Run one DEV action; return a short status line for the panel. */
  act:(action:string,arg?:unknown)=>Promise<string|void>|string|void;
};

type Tab='tempo'|'clima'|'eventos'|'mundo'|'moradores'|'economia'|'audio'|'diagnostico';
const TABS:[Tab,keyof typeof icons,string][]=[
  ['tempo','calendar','Tempo'],['clima','sun','Clima'],
  ['eventos','star','Eventos'],['mundo','map','Mundo'],
  ['moradores','people','Moradores'],['economia','shop','Economia'],
  ['audio','chat','Áudio e diálogos'],['diagnostico','gear','Diagnóstico']];

export function mountDevPanel(parent:HTMLElement,host:DevHost){
  let open=false,tab:Tab='tempo',status='',statusErr=false;
  let pending:{label:string;run:()=>void}|undefined;
  let resident='',other='',item='',search='',visitor='',species='';
  let amount=100,itemCount=1,duration=''; /* '' = keep, '0' = no expiry */
  let importText='';
  const root=div('gh-dev');root.hidden=true;
  root.setAttribute('role','complementary');root.setAttribute('aria-label','Modo DEV');
  const toggle=button('gh-dev-btn','Modo DEV',()=>{open=!open;render(true);},'DEV');
  parent.append(toggle,root);

  const run=async(label:string,action:string,arg?:unknown)=>{
    try{
      const out=await host.act(action,arg);
      status=typeof out==='string'&&out?out:label+' ✓';statusErr=false;
    }catch(e){status=e instanceof Error?e.message:String(e);statusErr=true;}
    render(true);
  };
  /** Actions that change the partida confirm inside the panel first. */
  const ask=(label:string,action:string,arg?:unknown)=>{
    pending={label,run:()=>{pending=undefined;void run(label,action,arg);}};
    render(true);
  };
  const chip=(label:string,on:boolean,fn:()=>void,title=label)=>
    button('gh-dev-chip'+(on?' on':''),title,fn,label);
  const sec=(label:string)=>div('gh-dev-sec',label);
  const row=(...children:(Node|null)[])=>div('gh-dev-row',...children);
  const num=(value:number,set:(n:number)=>void,title:string)=>{
    const input=el('input',{className:'gh-dev-num',type:'number',value:String(value),
      title,'aria-label':title}) as HTMLInputElement;
    input.onchange=()=>set(Math.trunc(Number(input.value)||0));
    return input;
  };
  const select=(value:string,options:[string,string][],set:(v:string)=>void,title:string)=>{
    const node=el('select',{className:'gh-dev-select',title,'aria-label':title},
      ...options.map(([v,label])=>el('option',{value:v},label))) as HTMLSelectElement;
    node.value=value;node.onchange=()=>{set(node.value);render(true);};
    return node;
  };

  function body(v:DevView):Node[]{
    const over=v.overrides;
    const dur=duration===''?undefined:duration==='0'?null:Number(duration);
    const patch=(label:string,p:Partial<DevOverrides>)=>
      void run(label,'overrides',{patch:p,duration:dur});
    if(tab==='tempo')return [
      sec('Hora'),row(...TIME_PRESETS.map(p=>
        chip(p.label,Math.abs(v.hour-p.hour)<.01,
          ()=>ask(p.label,'set-hour',p.hour)))),
      row(chip('1 tick',false,()=>void run('1 tick','tick'))),
      sec('Avançar simulando'),row(...([1,6,24,168] as const).map(h=>
        chip(h===24?'+1d':h===168?'+7d':'+'+h+'h',false,
          ()=>ask('Avançar '+(h===24?'1 dia':h===168?'7 dias':h+'h'),
            'advance',h)))),
      sec('Relógio'),row(
        chip('Congelar relógio',v.frozenClock,
          ()=>void run('Relógio','freeze-clock',!v.frozenClock),
          'Congelar relógio (moradores continuam)')),
      sec('Velocidade'),row(...(['0,25×','normal','rápido','turbo'] as const)
        .map(s=>chip(s,v.speed===s,()=>void run('Velocidade '+s,'speed',s)))),
    ];
    if(tab==='clima'){
      const left=overrideHoursLeft(over,v.day,v.hour);
      return [
      sec('Duração'),row(select(duration,
        [['','Manter'],['0','Sem fim'],['1','1h'],['6','6h'],['24','1 dia']],
        x=>duration=x,'Duração dos ajustes de clima')),
      ...(left!==undefined?[div('gh-dev-note',
        'Ajustes por mais '+left.toFixed(1).replace('.',',')+'h')]:[]),
      sec('Céu'),row(...([['clear','Limpo'],['cloudy','Nublado'],
        ['rain','Chuva'],['storm','Tempestade']] as const).map(([id,label])=>
        chip(label,over.sky===id,()=>patch(label,{sky:over.sky===id?undefined:id})))),
      sec('Calor'),row(
        chip('Onda de calor',over.heat===true,()=>patch('Calor',{heat:true})),
        chip('Sem calor',over.heat===false,()=>patch('Sem calor',{heat:false}))),
      sec('Vento'),row(...([[0,'Calmo'],[.5,'Fraco'],[1,'Normal'],[2,'Forte']] as const)
        .map(([n,label])=>chip(label,over.wind===n,()=>patch('Vento '+label,{wind:n})))),
      sec('Maré'),row(
        chip('Baixa',over.tide===0,()=>patch('Maré baixa',{tide:0})),
        chip('Alta',over.tide===1,()=>patch('Maré alta',{tide:1}))),
      sec('Lua'),row(
        chip('Cheia',over.moon===true,()=>patch('Lua cheia',{moon:true})),
        chip('Nova',over.moon===false,()=>patch('Lua nova',{moon:false}))),
      sec('Arco-íris'),row(
        chip('Mostrar',over.rainbow===true,()=>patch('Arco-íris',{rainbow:true})),
        chip('Esconder',over.rainbow===false,()=>patch('Sem arco-íris',{rainbow:false}))),
      row(chip('Limpar ajustes',false,()=>void run('Ajustes limpos','clear-overrides'))),
      div('gh-dev-note','Agora: '+v.weather+(v.cloudy?' nublado':'')+
        (v.heatwave?' · calor':'')+' · maré '+Math.round(v.tide*100)+'%'+
        (v.fullMoon?' · lua cheia':'')),
    ];}
    if(tab==='eventos')return [
      sec('Estrelas'),row(
        chip('Chuva de estrelas',over.meteors===true,
          ()=>patch('Estrelas',{meteors:over.meteors===true?undefined:true}),
          'Chuva de estrelas (com a música dela)')),
      sec('Visitante'),
      ...(v.away.length?[row(select(visitor||v.away[0].id,
          v.away.map(a=>[a.id,a.name] as [string,string]),
          x=>visitor=x,'Quem visita'),
        chip('Chamar',false,()=>ask('Visitante','visitor',visitor||v.away[0].id)))]
        :[div('gh-dev-note','Ninguém esperando para visitar.')]),
      sec('Garrafa'),row(chip('Garrafa na praia',false,
        ()=>ask('Garrafa','bottle'))),
      sec('Encontro'),row(chip('Encontro agora',false,
        ()=>ask('Encontro','encounter',{a:resident,b:other}),
        'Encontro entre os dois moradores escolhidos na aba Moradores')),
      sec('Névoa'),row(
        chip('Prévia sem névoa',over.fogPreview===true,
          ()=>patch('Prévia de névoa',{fogPreview:over.fogPreview===true?undefined:true}),
          'Névoa temporária: só a prévia, a partida não muda')),
      ...v.fogAreas.filter(f=>f.closed).map(f=>row(
        chip('Abrir névoa '+f.id+' de verdade',false,
          ()=>ask('Abrir névoa '+f.id,'reveal-fog',f.id)))),
      sec('Primeiros passos'),
      ...(v.firstStep?[div('gh-dev-note','Agora: '+v.firstStep)]:[]),
      row(chip('Aprender todos',false,()=>ask('Primeiros passos','first-steps',true)),
        chip('Recomeçar',false,()=>ask('Recomeçar primeiros passos','first-steps',false))),
      sec('Marcos'),
      ...(v.milestone?[div('gh-dev-note',v.milestone)]:[]),
      row(chip('Avançar marco',false,()=>ask('Avançar marco','milestone',false)),
        chip('Tudo liberado',false,()=>ask('Tudo liberado','open-everything'))),
    ];
    if(tab==='mundo')return [
      sec('Camadas'),row(...([['colisao','Colisão'],['caminhos','Caminhos'],
        ['nevoa','Névoa'],['regioes','Regiões'],['grade','Grade']] as const)
        .map(([id,label])=>chip(label,!!v.overlays[id],
          ()=>void run(label,'overlay',id)))),
      sec('Inspetor'),div('gh-dev-note',v.inspector||'Clique numa célula do mapa.'),
      sec('Foto'),row(chip('Foto limpa',false,()=>void run('Foto','photo'),
        'Foto limpa (sem interface)')),
      sec('Animal de fazenda'),
      ...(v.species.length?[row(select(species||v.species[0].id,
          v.species.map(s=>[s.id,s.name] as [string,string]),
          x=>species=x,'Espécie'),
        chip('Adicionar',false,
          ()=>ask('Animal','farm-animal',species||v.species[0].id)))]
        :[div('gh-dev-note','Sem espécies de fazenda.')]),
      sec('Mundo'),row(
        chip('Renovar natureza',false,()=>ask('Renovar','renew')),
        chip('Terminar obras',false,()=>ask('Terminar obras','finish-builds')),
        chip('Crescer plantações',false,()=>ask('Crescer plantações','grow-crops'))),
    ];
    if(tab==='moradores'){
      const who=resident||v.residents[0]?.id||'';
      const whom=other||v.residents.find(r=>r.id!==who)?.id||'';
      return [
      sec('Morador'),div('gh-dev-list',...v.residents.map(r=>
        button('gh-dev-item'+(r.id===who?' on':''),r.name,
          ()=>{resident=r.id;render(true);},r.name))),
      row(chip('Câmera',false,()=>void run('Câmera','camera',who)),
        chip('Trazer pra perto',false,()=>ask('Trazer morador','bring',who)),
        chip('Congelar',false,()=>ask('Congelar morador','freeze-resident',who)),
        chip('Descongelar',false,()=>ask('Descongelar morador','unfreeze-resident',who))),
      sec('Presets'),row(...([['descansado','Descansado'],['faminto','Faminto'],
        ['cansado','Cansado'],['feliz','Feliz'],['triste','Triste'],
        ['rico','Rico']] as const).map(([id,label])=>
        chip(label,false,()=>ask(label,'preset',{id:who,preset:id})))),
      sec('Ajustes'),row(num(amount,n=>amount=n,'Quantidade'),
        ...([['energia','Energia'],['comida','Comida'],['humor','Humor'],
          ['confianca','Confiança'],['bolsa','Bolsa'],['pontos','Pontos']] as const)
          .map(([id,label])=>chip('+ '+label,false,
            ()=>ask(label,'adjust',{id:who,what:id,delta:amount})))),
      sec('Cenas'),row(
        chip('Conversa',false,()=>void run('Conversa','scene',{id:who,kind:'conversa'})),
        chip('Pedido',false,()=>ask('Pedido','scene',{id:who,kind:'pedido'})),
        chip('Presente',false,()=>ask('Presente','scene',{id:who,kind:'presente'}))),
      sec('Relação com'),row(select(whom,
          v.residents.filter(r=>r.id!==who).map(r=>[r.id,r.name] as [string,string]),
          x=>other=x,'Outro morador'),
        num(amount,n=>amount=n,'Pontos de relação'),
        chip('Definir',false,()=>ask('Relação','relation',{a:who,b:whom,points:amount}))),
      sec('Habilidade'),row(
        chip('+ Pontos',false,()=>ask('Pontos de habilidade','adjust',
          {id:who,what:'pontos',delta:amount}))),
      div('gh-dev-note','Escolha de habilidade já feita não volta atrás.'),
    ];}
    if(tab==='economia'){
      const found=v.items.filter(i=>!search||
        i.name.toLowerCase().includes(search.toLowerCase())||
        i.id.includes(search.toLowerCase())).slice(0,40);
      const picked=item||found[0]?.id||'';
      return [
      sec('Dinheiro e conchas'),
      ...v.currencies.map(c=>row(span('',c.name+': '+c.amount),
        num(amount,n=>amount=n,'Quantidade'),
        chip('+',false,()=>ask(c.name,'money',{currency:c.id,mode:'add',value:amount})),
        chip('Definir',false,()=>ask(c.name,'money',{currency:c.id,mode:'set',value:amount})))),
      sec('Item'),row((()=>{
        const input=el('input',{className:'gh-dev-search',type:'search',
          placeholder:'Buscar item',value:search,'aria-label':'Buscar item'}) as HTMLInputElement;
        input.oninput=()=>{search=input.value;render(true);
          const again=root.querySelector<HTMLInputElement>('.gh-dev-search');
          again?.focus();again?.setSelectionRange(search.length,search.length);};
        return input;})(),num(itemCount,n=>itemCount=n,'Quantidade do item')),
      div('gh-dev-list',...found.map(i=>
        button('gh-dev-item'+(i.id===picked?' on':''),i.name,
          ()=>{item=i.id;render(true);},i.name))),
      row(chip('Dar item',false,()=>ask('Dar item','give-item',{item:picked,count:itemCount})),
        chip('Tirar item',false,()=>ask('Tirar item','give-item',{item:picked,count:-itemCount}))),
      sec('Mercado'),row(
        chip('Prateleira cheia',false,()=>ask('Mercado cheio','market',true)),
        chip('Esvaziar',false,()=>ask('Mercado vazio','market',false))),
      sec('Ferramentas'),row(
        chip('Consertar todas',false,()=>ask('Consertar ferramentas','tools',true)),
        chip('Desgastar todas',false,()=>ask('Desgastar ferramentas','tools',false))),
      sec('Receitas e Coleção'),row(
        chip('Aprender tudo',false,()=>ask('Receitas e Coleção','learn-all'))),
      sec('Marco'),row(
        chip('Avançar marco',false,()=>ask('Avançar marco','milestone',false)),
        chip('Tudo liberado',false,()=>ask('Tudo liberado','open-everything'))),
    ];}
    if(tab==='audio')return [
      sec('Faixas'),
      ...(v.tracks.length?v.tracks.map(t=>row(
        chip('▶ '+t.label,false,()=>void run(t.label,'track',t.id),
          'Prévia: '+t.label)))
        :[div('gh-dev-note','Sem faixas neste projeto.')]),
      sec('Ambientes'),
      ...v.ambience.map(a=>row(span('',a.label),
        ...(['normal','solo','mudo'] as const).map(mode=>
          chip(mode,a.mode===mode,()=>void run(a.label+' '+mode,'ambience',
            {id:a.id,mode}))))),
      row(chip('Parar tudo',false,()=>void run('Áudio parado','stop-audio'))),
      sec('Fala de morador'),row(select(resident||v.residents[0]?.id||'',
          v.residents.map(r=>[r.id,r.name] as [string,string]),
          x=>resident=x,'Morador'),
        ...([['comum','Comum'],['pedido','Pedido'],['presente','Presente']] as const)
          .map(([kind,label])=>chip(label,false,
            ()=>void run('Fala '+label,'speech',
              {id:resident||v.residents[0]?.id,kind})))),
    ];
    const d=v.diag;
    return [
      sec('Desempenho'),div('gh-dev-note',
        d.fps+' FPS · quadro '+d.frameMs.toFixed(1).replace('.',',')+' ms'+
        (d.heap!==undefined?'\nMemória: '+Math.round(d.heap/1048576)+' MB':'')+
        '\nLOD: '+d.lod+'\n'+d.perf),
      sec('Estado'),div('gh-dev-note',d.state),
      sec('Save'),div('gh-dev-note',d.save),
      row(chip('Exportar partida',false,()=>void run('Exportada','export')),
        chip('Importar partida',false,()=>{
          const input=el('input',{type:'file',accept:'.json,application/json'}) as HTMLInputElement;
          input.onchange=async()=>{
            const file=input.files?.[0];if(!file)return;
            importText=await file.text();
            ask('Importar partida','import',importText);
          };
          input.click();
        })),
      sec('Erros na tela'),
      div('gh-dev-log',d.errors.length?d.errors.join('\n'):'Nenhum.'),
      sec('Log'),div('gh-dev-log',d.log.length?d.log.join('\n'):'Vazio.'),
      row(chip('Limpar log',false,()=>void run('Log limpo','clear-log'))),
    ];
  }

  function render(force=false){
    toggle.classList.toggle('on',open);
    root.hidden=!open;
    if(!open)return;
    const active=document.activeElement;
    if(!force&&active&&root.contains(active)&&
        (active.tagName==='INPUT'||active.tagName==='SELECT'))return;
    const v=host.view();
    if(!resident&&v.residents[0])resident=v.residents[0].id;
    root.replaceChildren(
      div('gh-dev-head',span('gh-dev-title','DEV'),
        span('gh-dev-note','Dia '+v.day+' · '+
          String(Math.floor(v.hour)).padStart(2,'0')+':'+
          String(Math.floor(v.hour%1*60)).padStart(2,'0')),
        button('gh-dev-x','Fechar (Esc)',()=>{open=false;render(true);},
          icon('close',18))),
      div('gh-dev-tabs',...TABS.map(([id,glyph,label])=>
        button('gh-dev-tab'+(tab===id?' on':''),label,
          ()=>{tab=id;pending=undefined;render(true);},icon(glyph,20)))),
      ...(pending?[div('gh-dev-confirm',span('',pending.label+'?'),
        chip('Confirmar',true,()=>pending?.run()),
        chip('Cancelar',false,()=>{pending=undefined;render(true);}))]:[]),
      div('gh-dev-body',...body(v)),
      div('gh-dev-foot',
        row(chip('Permitir autosave',v.allowAutosave,
            ()=>void run('Autosave','allow-autosave',!v.allowAutosave),
            'Permitir autosave no DEV (pausado por padrão)'),
          chip('Salvar manual',false,()=>ask('Salvar manual','manual-save'))),
        row((()=>{
          const b=chip('Restaurar antes do DEV',false,
            ()=>ask('Restaurar antes do DEV','restore'),
            v.hasSnapshot?'Restaurar antes do DEV'
              :'Sem foto de antes do DEV nesta sessão');
          b.disabled=!v.hasSnapshot;b.classList.add('danger');return b;
        })()),
        div('gh-dev-status'+(statusErr?' err':''),status)));
  }
  const onKey=(e:KeyboardEvent)=>{
    if(open&&e.key==='Escape'){e.stopPropagation();open=false;render(true);}
  };
  document.addEventListener('keydown',onKey,true);
  render(true);
  return {
    update:()=>render(),
    toggle:()=>{open=!open;render(true);},
    get open(){return open;},
    dispose:()=>{document.removeEventListener('keydown',onKey,true);
      toggle.remove();root.remove();},
  };
}
