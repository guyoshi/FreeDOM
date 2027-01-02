/** Os textos do próprio motor fora do código (Lote D, item D7): uma chave por frase visível, o
 *  português como base e a tradução vinda de `project.localization` na chave `motor:<chave>`. A queda
 *  é a mesma do resto: idioma pedido → idioma de queda → o português daqui. Dai puro, sem DOM. */
import type {Localization} from './localization.ts';

export const engineTexts={
  'pausa.titulo':'Pausa','pausa.continuar':'Continuar','pausa.salvar':'Salvar','pausa.carregar':'Carregar',
  'pausa.configuracoes':'Configurações','pausa.sair':'Sair','pausa.escolher':'Escolher','pausa.voltar':'Voltar',
  'config.titulo':'Configurações',
  'config.som':'Som','config.som.geral':'Geral','config.som.musica':'Música','config.som.ambiente':'Ambiente',
  'config.som.efeitos':'Efeitos','config.som.falas':'Som das falas',
  'config.tela':'Tela','config.tela.modo':'Modo','config.tela.cheia':'Cheia','config.tela.janela':'Janela',
  'config.tela.tamanho':'Tamanho da interface',
  'config.desempenho':'Desempenho','config.desempenho.perfil':'Perfil','config.desempenho.rapido':'Rápido',
  'config.desempenho.equilibrado':'Equilibrado','config.desempenho.qualidade':'Qualidade',
  'config.desempenho.resolucao':'Resolução','config.desempenho.fps':'Limite de FPS',
  'config.desempenho.sombras':'Sombras do sol e nuvens','config.desempenho.imagem':'Imagem',
  'config.desempenho.nitida':'Nítida','config.desempenho.leve':'Leve','config.desempenho.luz':'Luz de postes e fogo',
  'config.jogo':'Jogo','config.jogo.texto':'Velocidade do texto','config.jogo.lenta':'Lenta',
  'config.jogo.normal':'Normal','config.jogo.nahora':'Na hora','config.jogo.dicas':'Dicas de descoberta',
  'config.jogo.nomes':'Mostrar nomes','config.jogo.tremor':'Tremor e flashes','config.jogo.particulas':'Partículas e clima',
  'config.jogo.todos':'Todos','config.jogo.reduzidos':'Reduzidos','config.jogo.pausar':'Pausar ao sair da janela',
  'config.jogo.dev':'Modo DEV',
  'config.controles':'Controles','config.controles.cursor':'Velocidade do cursor','config.controles.rapida':'Rápida',
  'config.controles.vibracao':'Vibração','config.controles.botoes':'Botões e teclas','config.controles.configurar':'Configurar botões e teclas',
  'config.restaurar':'Restaurar padrão','config.alterar':'Alterar',
  'janela.inventario':'Inventário','janela.armazem':'Armazém','janela.jornada':'Jornada da Ilha',
  'janela.plantar':'Plantar','janela.reciclagem':'Reciclagem','janela.mercado':'Mercado',
  'janela.presentear':'Presentear','hud.mochila':'Mochila',
  'sim':'Sim','nao':'Não'
} as const;
export type EngineTextKey=keyof typeof engineTexts;

/** A tradução de uma frase do motor: idioma pedido → idioma de queda → o português do código. */
export function engineText(key:EngineTextKey,loc:Localization|undefined,language:string):string{
  if(!loc)return engineTexts[key];
  const own=loc.translations[language]?.['motor:'+key],fallback=loc.translations[loc.fallback]?.['motor:'+key];
  return own??fallback??engineTexts[key];
}
/** As frases do motor com a chave que a tradução usa, para a tela e o comando as mostrarem. */
export const engineCatalog=()=>Object.entries(engineTexts).map(([key,text])=>
  ({key:`motor:${key}`,where:'motor' as const,label:`Motor: ${key}`,text}));

/** Onde o jogo guarda o idioma em uso, para as janelas do motor lerem sem receber o projeto. */
let live:{loc?:Localization;language:string}={language:'pt-BR'};
export const setEngineTexts=(loc:Localization|undefined,language:string)=>{live={loc,language};};
export const engineLanguage=()=>live.language;
/** A frase do motor no idioma em uso no jogo. */
export const t=(key:EngineTextKey)=>engineText(key,live.loc,live.language);
