/** Fixed engine screens for Pausa and Configurações, drawn with the UI kit. */
import {button,div,el,hint,icon,span,bar,windowBox} from './ui-kit.ts';
import {loadAudioPrefs,saveAudioPrefs,fullVolume} from '../core/audio-prefs.ts';
import {defaultPlayerPrefs,GRAPHICS_PRESETS,graphicsPresetOf,type GraphicsPreset} from '../core/player-prefs.ts';
import {playerPrefs,setPlayerPrefs} from './prefs.ts';
/** What the running game offers in the pause menu. */
/** `pause` fires when the pause menu opens, however it was opened (P, Esc or button):
 * the game itself stops then, not just the screen. `resume` fires when it closes. */
export type MenuHost={save:()=>void;load?:()=>void;pause?:()=>void;resume:()=>void;restart?:()=>void;exit:{label:string;run:()=>void}};
const storage=()=>{try{return localStorage;}catch{return undefined;}};
export const settingsState=()=>JSON.stringify([playerPrefs(),loadAudioPrefs(storage()),typeof document!=='undefined'&&!!document.fullscreenElement]);
export function pauseWindow(host:MenuHost,close:()=>void,settings:()=>void,notice:string){
  const item=(label:string,draw:Parameters<typeof icon>[0],run:()=>void,main=false)=>button('gh-pill'+(main?' yellow':''),label,run,icon(draw,24),label);
  const box=windowBox('Pausa',close,notice,div('gh-menu',item('Continuar','play',close,true),item('Salvar','save',host.save),host.load?item('Carregar','folder',host.load):null,item('Configurações','gear',settings),item(host.exit.label,'exit',host.exit.run)),
    div('gh-hints pad-only',hint('A','Escolher'),hint('B','Voltar')));
  box.classList.add('gh-pause');return box;
}
export function resetSettings(){setPlayerPrefs(defaultPlayerPrefs());saveAudioPrefs(fullVolume(),storage());}
export function settingsWindow(close:()=>void,redraw:()=>void,notice:string,keys:()=>void){
  const prefs=playerPrefs(),audio=loadAudioPrefs(storage());
  const line=(name:string,...control:Node[])=>div('gh-set',span('',name),span('gh-opts',...control));
  const keyed=(b:HTMLButtonElement,key:string)=>{b.dataset.key=key;return b;};
  const choice=<T,>(name:string,list:[string,T][],current:T,pick:(value:T)=>void)=>line(name,...list.map(([label,value])=>keyed(button('gh-opt'+(value===current?' on':''),name+': '+label,()=>{pick(value);redraw();},label),name+label)));
  const volume=(name:string,bus:keyof typeof audio)=>{
    const now=Math.round(audio[bus]*10),set=(n:number)=>{saveAudioPrefs({...audio,[bus]:Math.max(0,Math.min(10,n))/10},storage());redraw();};
    const track=bar(now/10,10);track.classList.add('gh-volume');
    return line(name,keyed(button('gh-opt step',name+': menos',()=>set(now-1),'−'),bus+'-'),track,span('gh-level-n',String(now)),keyed(button('gh-opt step',name+': mais',()=>set(now+1),'+'),bus+'+'));
  };
  const yesNo:[string,boolean][]=[['Sim',true],['Não',false]];
  const box=windowBox('Configurações',close,notice,div('gh-settings',
    div('gh-setcol',div('gh-sec','Som'),volume('Geral','master'),volume('Música','music'),volume('Ambiente','ambience'),volume('Efeitos','sfx'),volume('Som das falas','voice'),
      div('gh-sec','Tela'),choice('Modo',[['Cheia',true],['Janela',false]],!!document.fullscreenElement,full=>{
        void (full?document.documentElement.requestFullscreen():document.exitFullscreen()).then(redraw,()=>{});}),
      choice('Tamanho da interface',[['90%',90],['100%',100],['115%',115]] as [string,90|100|115][],prefs.uiScale,uiScale=>setPlayerPrefs({uiScale})),
      div('gh-sec','Desempenho'),
      choice<GraphicsPreset|'custom'>('Perfil',[['Rápido','performance'],['Equilibrado','balanced'],['Qualidade','quality']],graphicsPresetOf(prefs),preset=>{
        if(preset!=='custom')setPlayerPrefs(GRAPHICS_PRESETS[preset]);}),
      choice('Resolução',[['50%',50],['65%',65],['85%',85],['100%',100]] as [string,50|65|85|100][],prefs.renderScale,renderScale=>setPlayerPrefs({renderScale})),
      choice('Limite de FPS',[['30',30],['60',60]] as [string,30|60][],prefs.frameLimit,frameLimit=>setPlayerPrefs({frameLimit})),
      choice('Sombras do sol e nuvens',yesNo,prefs.shadows,shadows=>setPlayerPrefs({shadows})),
      choice('Imagem',[['Nítida','alta'],['Leve','leve']] as [string,'alta'|'leve'][],prefs.quality,quality=>setPlayerPrefs({quality})),
      choice('Luz de postes e fogo',yesNo,prefs.lamps,lamps=>setPlayerPrefs({lamps}))),
    div('gh-setcol',div('gh-sec','Jogo'),
      choice('Velocidade do texto',[['Lenta','slow'],['Normal','normal'],['Na hora','instant']] as [string,'slow'|'normal'|'instant'][],prefs.textSpeed,textSpeed=>setPlayerPrefs({textSpeed})),
      choice('Dicas de descoberta',yesNo,prefs.discoveryHints,discoveryHints=>setPlayerPrefs({discoveryHints})),
      choice('Mostrar nomes',yesNo,prefs.showNames,showNames=>setPlayerPrefs({showNames})),
      choice('Tremor e flashes',yesNo,prefs.motion,motion=>setPlayerPrefs({motion})),
      choice('Partículas e clima',[['Todos','all'],['Reduzidos','reduced']] as [string,'all'|'reduced'][],prefs.weather,weather=>setPlayerPrefs({weather})),
      choice('Pausar ao sair da janela',yesNo,prefs.pauseOnBlur,pauseOnBlur=>setPlayerPrefs({pauseOnBlur})),
      choice('Modo DEV',yesNo,prefs.devMode,devMode=>setPlayerPrefs({devMode})),
      div('gh-sec','Controles'),
      choice('Velocidade do cursor',[['Lenta','slow'],['Normal','normal'],['Rápida','fast']] as [string,'slow'|'normal'|'fast'][],prefs.cursorSpeed,cursorSpeed=>setPlayerPrefs({cursorSpeed})),
      choice('Vibração',yesNo,prefs.vibration,vibration=>setPlayerPrefs({vibration})),
      line('Botões e teclas',keyed(button('gh-opt','Configurar botões e teclas',keys,'Configurar'),'keys')))),
    // The mouse closes with the X above; button hints only show with a controller.
    div('gh-setfoot',keyed(button('gh-pill gh-reset','Restaurar padrão',()=>{resetSettings();redraw();},span('gh-key pad-only','Y'),'Restaurar padrão'),'reset'),div('gh-hints pad-only',hint('A','Alterar'),hint('B','Voltar'))));
  box.classList.add('gh-config');if(prefs.quality==='leve')box.classList.add('gh-glass-lite');return box;
}
