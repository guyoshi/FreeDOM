/** Bonds between characters and what each one likes. Nothing changes a bond by itself yet. */
export const BONDS=[
  {id:'conhecido',label:'Conhecido',hint:'O começo de todos.'},
  {id:'colega',label:'Colega',hint:'Trabalham bem juntos.'},
  {id:'amigo',label:'Amigo',hint:'Gostam de estar perto.'},
  {id:'melhor-amigo',label:'Melhor amigo',hint:'Contam tudo um ao outro.'},
  {id:'mentor',label:'Mentor',hint:'Ensina o outro.',inverse:'aprendiz'},
  {id:'aprendiz',label:'Aprendiz',hint:'Aprende com o outro.',inverse:'mentor'},
  {id:'rival',label:'Rival',hint:'Competem, mas se respeitam.'},
  {id:'desafeto',label:'Desafeto',hint:'Não se dão.'},
  {id:'paixonite',label:'Paixonite',hint:'Só um lado sente.',oneSided:true},
  {id:'namorado',label:'Namoro',hint:'Os dois sentem.'},
  {id:'casado',label:'Casamento',hint:'Vivem juntos.'},
  {id:'familia',label:'Família',hint:'Parentes.'}
] as const;
export type BondId=typeof BONDS[number]['id'];
export const bondOf=(id:string|undefined)=>BONDS.find(b=>b.id===id)??BONDS[0];
/** What `from` is to `to`. Stored per direction, so one-sided feelings fit. */
export type Bonds=Record<string,BondId>;
export const bondKey=(from:string,to:string)=>from+'>'+to;
export function withBond(bonds:Bonds,from:string,to:string,id:BondId):Bonds{
  if(from===to)throw Error('Um vínculo precisa de duas pessoas.');
  const bond=bondOf(id),next={...bonds,[bondKey(from,to)]:bond.id as BondId};
  if(!('oneSided' in bond))next[bondKey(to,from)]=('inverse' in bond?bond.inverse:bond.id) as BondId;
  return next;
}
export type Taste='favorite'|'liked'|'neutral'|'disliked';
export type Likes={favorite:string;liked:string[];disliked:string|string[]};
/** How a present goes down: what a resident likes wins over the groups everyone turns down. */
export type Present=Taste|'junk'|'dull';
export const presentOf=(likes:Likes|undefined,groups:{junk?:readonly string[];dull?:readonly string[]}|undefined,item:string):Present=>{
  const own=tasteOf(likes,item);if(own!=='neutral')return own;
  return groups?.junk?.includes(item)?'junk':groups?.dull?.includes(item)?'dull':'neutral';
};
export const tasteOf=(likes:Likes|undefined,item:string):Taste=>
  !likes?'neutral':likes.favorite===item?'favorite':likes.liked.includes(item)?'liked':[likes.disliked].flat().includes(item)?'disliked':'neutral';
export const TASTE_REACTION:Record<Taste,string>={favorite:'amou',liked:'gostou',neutral:'aceitou',disliked:'não gostou'};
