/** Biblioteca de sons pré-definida da engine: qualquer projeto usa pelo id, sem importar arquivo. */
export const AUDIO_LIBRARY=[
 {id:'trovao',label:'Trovão',src:'audio/trovao.ogg',loop:false},
 {id:'chuva',label:'Chuva',src:'audio/chuva.ogg',loop:true},
 {id:'vento',label:'Vento',src:'audio/vento.ogg',loop:true},
 {id:'agua',label:'Água',src:'audio/agua.ogg',loop:true},
 {id:'passaro',label:'Pássaro',src:'audio/passaro.ogg',loop:false},
 {id:'passo',label:'Passo',src:'audio/passo.ogg',loop:false},
 {id:'porta',label:'Porta',src:'audio/porta.ogg',loop:false},
 {id:'moeda',label:'Moeda',src:'audio/moeda.ogg',loop:false},
 {id:'clique',label:'Clique',src:'audio/clique.ogg',loop:false},
 {id:'confirmar',label:'Confirmar',src:'audio/confirmar.ogg',loop:false},
 {id:'cancelar',label:'Cancelar',src:'audio/cancelar.ogg',loop:false},
 {id:'erro',label:'Erro',src:'audio/erro.ogg',loop:false},
] as const;
export type AudioLibraryId=typeof AUDIO_LIBRARY[number]['id'];
/** Ambientes em loop com crossfade embutido: repetem sem corte em qualquer mapa. */
export const AMBIENCE_LIBRARY=[
 {id:'amb-chuva',label:'Chuva',src:'audio/amb/chuva.ogg'},
 {id:'amb-tempestade',label:'Tempestade',src:'audio/amb/tempestade.ogg'},
 {id:'amb-mar',label:'Mar',src:'audio/amb/mar.ogg'},
 {id:'amb-vento',label:'Vento',src:'audio/amb/vento.ogg'},
 {id:'amb-floresta-dia',label:'Floresta de dia',src:'audio/amb/floresta-dia.ogg'},
 {id:'amb-floresta-noite',label:'Floresta à noite',src:'audio/amb/floresta-noite.ogg'},
 {id:'amb-grilos',label:'Grilos',src:'audio/amb/grilos.ogg'},
 {id:'amb-rio',label:'Rio',src:'audio/amb/rio.ogg'},
 {id:'amb-cachoeira',label:'Cachoeira',src:'audio/amb/cachoeira.ogg'},
 {id:'amb-fogueira',label:'Fogueira',src:'audio/amb/fogueira.ogg'},
 {id:'amb-caverna',label:'Caverna',src:'audio/amb/caverna.ogg'},
 {id:'amb-escuridao',label:'Escuridão',src:'audio/amb/escuridao.ogg'},
 {id:'amb-laboratorio',label:'Laboratório',src:'audio/amb/laboratorio.ogg'},
 {id:'amb-cidade',label:'Cidade',src:'audio/amb/cidade.ogg'},
 {id:'amb-mercado',label:'Mercado',src:'audio/amb/mercado.ogg'},
 {id:'amb-templo',label:'Templo',src:'audio/amb/templo.ogg'},
 {id:'amb-neve',label:'Neve',src:'audio/amb/neve.ogg'},
 {id:'amb-deserto',label:'Deserto',src:'audio/amb/deserto.ogg'},
 {id:'amb-pantano',label:'Pântano',src:'audio/amb/pantano.ogg'},
 {id:'amb-coruja',label:'Coruja',src:'audio/amb/coruja.ogg'},
] as const;
