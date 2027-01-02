/** Fixed engine screens for Pausa and Configurações, drawn with the UI kit. */
import {button,div,el,hint,icon,span,bar,windowBox} from './ui-kit.ts';
import {loadAudioPrefs,saveAudioPrefs,fullVolume} from '../core/audio-prefs.ts';
import {defaultPlayerPrefs,GRAPHICS_PRESETS,graphicsPresetOf,type GraphicsPreset} from '../core/player-prefs.ts';
import {playerPrefs,setPlayerPrefs} from './prefs.ts';
import {t} from '../core/strings.ts';
/** What the running game offers in the pause menu. */
/** `pause` fires when the pause menu opens, however it was opened (P, Esc or button):
 * the game itself stops then, not just the screen. `resume` fires when it closes. */
export type MenuHost={save:()=>void;load?:()=>void;pause?:()=>void;resume:()=>void;restart?:()=>void;exit:{label:string;run:()=>void}};
const storage=()=>{try{return localStorage;}catch{return undefined;}};
export const settingsState=()=>JSON.stringify([playerPrefs(),loadAudioPrefs(storage()),typeof document!=='undefined'&&!!document.fullscreenElement]);
export function pauseWindow(host:MenuHost,close:()=>void,settings:()=>void,notice:string){
  const item=(label:string,draw:Parameters<typeof icon>[0],run:()=>void,main=false)=>button('gh-pill'+(main?' yellow':''),label,run,icon(draw,24),label);
  const box=windowBox(t('pausa.titulo'),close,notice,div('gh-menu',item(t('pausa.continuar'),'play',close,true),item(t('pausa.salvar'),'save',host.save),host.load?item(t('pausa.carregar'),'folder',host.load):null,item(t('pausa.configuracoes'),'gear',settings),item(host.exit.label,'exit',host.exit.run)),
    div('gh-hints pad-only',hint('A',t('pausa.escolher')),hint('B',t('pausa.voltar'))));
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
    return line(name,keyed(button('gh-opt step',name+': menos',()=>set(now-1),icon('minus',16)),bus+'-'),track,span('gh-level-n',String(now)),keyed(button('gh-opt step',name+': mais',()=>set(now+1),icon('plus',16)),bus+'+'));
  };
  const yesNo:[string,boolean][]=[[t('sim'),true],[t('nao'),false]];
  const box=windowBox(t('config.titulo'),close,notice,div('gh-settings',
    div('gh-setcol',div('gh-sec',t('config.som')),volume(t('config.som.geral'),'master'),volume(t('config.som.musica'),'music'),volume(t('config.som.ambiente'),'ambience'),volume(t('config.som.efeitos'),'sfx'),volume(t('config.som.falas'),'voice'),
      div('gh-sec',t('config.tela')),choice(t('config.tela.modo'),[[t('config.tela.cheia'),true],[t('config.tela.janela'),false]],!!document.fullscreenElement,full=>{
        void (full?document.documentElement.requestFullscreen():document.exitFullscreen()).then(redraw,()=>{});}),
      choice(t('config.tela.tamanho'),[['90%',90],['100%',100],['115%',115]] as [string,90|100|115][],prefs.uiScale,uiScale=>setPlayerPrefs({uiScale})),
      div('gh-sec',t('config.desempenho')),
      choice<GraphicsPreset|'custom'>(t('config.desempenho.perfil'),[[t('config.desempenho.rapido'),'performance'],[t('config.desempenho.equilibrado'),'balanced'],[t('config.desempenho.qualidade'),'quality']],graphicsPresetOf(prefs),preset=>{
        if(preset!=='custom')setPlayerPrefs(GRAPHICS_PRESETS[preset]);}),
      choice(t('config.desempenho.resolucao'),[['50%',50],['65%',65],['85%',85],['100%',100]] as [string,50|65|85|100][],prefs.renderScale,renderScale=>setPlayerPrefs({renderScale})),
      choice(t('config.desempenho.fps'),[['30',30],['60',60]] as [string,30|60][],prefs.frameLimit,frameLimit=>setPlayerPrefs({frameLimit})),
      choice(t('config.desempenho.sombras'),yesNo,prefs.shadows,shadows=>setPlayerPrefs({shadows})),
      choice(t('config.desempenho.imagem'),[[t('config.desempenho.nitida'),'alta'],[t('config.desempenho.leve'),'leve']] as [string,'alta'|'leve'][],prefs.quality,quality=>setPlayerPrefs({quality})),
      choice(t('config.desempenho.luz'),yesNo,prefs.lamps,lamps=>setPlayerPrefs({lamps}))),
    div('gh-setcol',div('gh-sec',t('config.jogo')),
      choice(t('config.jogo.texto'),[[t('config.jogo.lenta'),'slow'],[t('config.jogo.normal'),'normal'],[t('config.jogo.nahora'),'instant']] as [string,'slow'|'normal'|'instant'][],prefs.textSpeed,textSpeed=>setPlayerPrefs({textSpeed})),
      choice(t('config.jogo.dicas'),yesNo,prefs.discoveryHints,discoveryHints=>setPlayerPrefs({discoveryHints})),
      choice(t('config.jogo.nomes'),yesNo,prefs.showNames,showNames=>setPlayerPrefs({showNames})),
      choice(t('config.jogo.tremor'),yesNo,prefs.motion,motion=>setPlayerPrefs({motion})),
      choice(t('config.jogo.particulas'),[[t('config.jogo.todos'),'all'],[t('config.jogo.reduzidos'),'reduced']] as [string,'all'|'reduced'][],prefs.weather,weather=>setPlayerPrefs({weather})),
      choice(t('config.jogo.pausar'),yesNo,prefs.pauseOnBlur,pauseOnBlur=>setPlayerPrefs({pauseOnBlur})),
      choice(t('config.jogo.dev'),yesNo,prefs.devMode,devMode=>setPlayerPrefs({devMode})),
      div('gh-sec',t('config.controles')),
      choice(t('config.controles.cursor'),[[t('config.jogo.lenta'),'slow'],[t('config.jogo.normal'),'normal'],[t('config.controles.rapida'),'fast']] as [string,'slow'|'normal'|'fast'][],prefs.cursorSpeed,cursorSpeed=>setPlayerPrefs({cursorSpeed})),
      choice(t('config.controles.vibracao'),yesNo,prefs.vibration,vibration=>setPlayerPrefs({vibration})),
      line(t('config.controles.botoes'),keyed(button('gh-opt',t('config.controles.configurar'),keys,t('config.controles.configurar')),'keys')))),
    // The mouse closes with the X above; button hints only show with a controller.
    div('gh-setfoot',keyed(button('gh-pill gh-reset',t('config.restaurar'),()=>{resetSettings();redraw();},span('gh-key pad-only','Y'),t('config.restaurar')),'reset'),div('gh-hints pad-only',hint('A',t('config.alterar')),hint('B',t('pausa.voltar')))));
  box.classList.add('gh-config');return box;
}
