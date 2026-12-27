import * as z from 'zod';
/** Manifest is shared by the module browser and agent CLI. Status is capability integration, not package presence. */
export const moduleSchema=z.strictObject({
 id:z.string().regex(/^[a-z][a-z0-9-]*$/),title:z.string(),description:z.string(),
 kind:z.enum(['core','native','external','tool']), availability:z.enum(['integrated','partial','planned','optional']),
 profiles:z.array(z.enum(['2d','3d'])), dependencies:z.array(z.string()), note:z.string()
});
export type Module=z.infer<typeof moduleSchema>;
const mods:Module[]=[
 {id:'phaser',title:'Phaser 4',description:'Renderização, entrada, cenas e infraestrutura do jogo.',kind:'native',availability:'integrated',profiles:['2d','3d'],dependencies:['phaser'],note:'Instalado no projeto; integração 3D futura.'},
 {id:'zod',title:'Zod',description:'Valida configurações e dados criados pela IA antes de executar.',kind:'core',availability:'integrated',profiles:['2d','3d'],dependencies:['zod'],note:'Schemas de projeto, eventos, módulos e estado de eventos.'},
 {id:'core',title:'Núcleo e eventos',description:'Regras do jogo, dados, escolhas e sequências de ações.',kind:'core',availability:'partial',profiles:['2d','3d'],dependencies:['zod'],note:'Eventos e estado iniciais; simulação avançada futura.'},
 {id:'sprites',title:'Sprites e animações',description:'Mostrar personagens, objetos e animar quadros.',kind:'native',availability:'partial',profiles:['2d'],dependencies:['phaser'],note:'Editor visual de atlas/animação e adaptador inicial; vincular assets a entidades e navegação depois.'},
 {id:'tilemaps',title:'Mapas e colisões',description:'Montar terrenos e impedir passagem por obstáculos.',kind:'native',availability:'partial',profiles:['2d'],dependencies:['phaser'],note:'Grade lógica e editor inicial; tileset/autotiles avançados futuros.'},
 {id:'camera',title:'Câmera',description:'Foco, zoom, movimento e transições.',kind:'native',availability:'partial',profiles:['2d'],dependencies:['phaser'],note:'Ações, follow, limites e presets parametrizáveis implementados; controles avançados futuros.'},
 {id:'filters',title:'Filtros e efeitos',description:'Brilho, cor, distorção e outros efeitos de imagem.',kind:'native',availability:'partial',profiles:['2d'],dependencies:['phaser'],note:'Estúdio visual, filtros nativos e GLSL originais de câmera; materiais por objeto futuros.'},
 {id:'lighting',title:'Iluminação',description:'Luzes, normal maps e cor ambiente.',kind:'native',availability:'partial',profiles:['2d'],dependencies:['phaser'],note:'Ambiente, ciclo, luzes seguindo entidades, normal maps e sombras aproximadas de grade; oclusão multilight futura.'},
 {id:'particles',title:'Partículas',description:'Chuva, fumaça, fogo e impactos.',kind:'native',availability:'partial',profiles:['2d'],dependencies:['phaser'],note:'Burst reutilizável e clima chuva/neve/poeira com limites.'},
 {id:'tweens',title:'Interpolação',description:'Movimentos suaves e animações por tempo.',kind:'native',availability:'partial',profiles:['2d'],dependencies:['phaser'],note:'Usado na câmera; presets futuros.'},
 {id:'audio',title:'Áudio',description:'Música, ambiente e sons de ações.',kind:'native',availability:'partial',profiles:['2d','3d'],dependencies:['phaser'],note:'Cues, loops, mixer entre cenas e crossfade; áudio espacial e gestão de assets futuros.'},
 {id:'physics',title:'Física 2D',description:'Colisões físicas, gravidade e corpos.',kind:'native',availability:'planned',profiles:[],dependencies:['phaser'],note:'Opcional por jogo; não substitui colisão lógica.'},
 {id:'world3d',title:'World3D',description:'Objetos e cenas 3D leves.',kind:'native',availability:'planned',profiles:['3d'],dependencies:['phaser'],note:'Perfil 3D futuro; não habilitado na execução 2D.'},
 {id:'pillow',title:'Pillow',description:'Recortar, converter, alinhar e empacotar imagens.',kind:'tool',availability:'integrated',profiles:['2d'],dependencies:['Pillow'],note:'Ferramenta de autoria Python; não acompanha o jogo.'},
 {id:'opencv',title:'OpenCV',description:'Detectar regiões, transparência e diferenças de quadros.',kind:'tool',availability:'integrated',profiles:['2d'],dependencies:['opencv-python-headless','numpy'],note:'Ferramenta de autoria Python; não acompanha o jogo.'},
 {id:'rex',title:'Rex Plugins',description:'Extensões especializadas de interface e efeitos.',kind:'external',availability:'optional',profiles:[],dependencies:['phaser4-rex-plugins'],note:'Não instalado; avaliar módulo específico.'},
 {id:'spector',title:'Spector.js',description:'Investigar desempenho e chamadas de renderização WebGL.',kind:'tool',availability:'partial',profiles:[],dependencies:['spectorjs'],note:'Dependência dev instalada; integração não concluída.'},
 {id:'visibility',title:'Polígonos de visibilidade',description:'Calcular áreas visíveis e oclusão por obstáculos.',kind:'external',availability:'optional',profiles:[],dependencies:[],note:'Selecionar biblioteca e licença quando necessário.'},
 {id:'gsap',title:'GSAP',description:'Animações complexas, se os tweens nativos não bastarem.',kind:'external',availability:'optional',profiles:[],dependencies:['gsap'],note:'Não instalado.'},
 {id:'howler',title:'Howler.js',description:'Áudio externo, caso o Phaser não cubra uma necessidade.',kind:'external',availability:'optional',profiles:[],dependencies:['howler'],note:'Não instalado.'}
];
export function moduleCatalogue():Module[]{return structuredClone(z.array(moduleSchema).parse(mods));}
