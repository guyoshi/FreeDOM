import assert from 'node:assert/strict';import test from 'node:test';
import {DEFAULT_FARM_SPECIES,farmFrame,farmSpeciesSchema,recolorFarmPixels,rollFarmIdentity} from '../packages/core/farm-animals.ts';
import {Game} from '../packages/core/game.ts';import {newGame} from './fixtures/island-game.ts';
import {projectSchema} from '../packages/core/model.ts';
const project=(farmAnimals?:unknown)=>{const w=newGame('blank','Fazenda',20,20),p=structuredClone(w.project);p.scene.entities=p.scene.entities.slice(0,1).map(e=>({...e,x:19,y:19}));p.routine={startHour:8,dayLengthMs:24000};p.settings={...p.settings,...(farmAnimals?{farmAnimals}:{})} as typeof p.settings;
  return {p:projectSchema.parse(p),rules:w.rules};};
const make=(farmAnimals?:unknown,save?:unknown)=>{const {p,rules}=project(farmAnimals);return new Game(p,rules,save as never);};
const seq=(...xs:number[])=>{let i=0;return ()=>xs[Math.min(i++,xs.length-1)];};
test('six species, manifest variants, at most two rare each',()=>{
  assert.deepEqual(DEFAULT_FARM_SPECIES.map(s=>s.id),['galinha','pato','ovelha','cabra','vaca','cavalo']);
  for(const s of DEFAULT_FARM_SPECIES){farmSpeciesSchema.parse(s);
    assert.equal(s.variants.filter(v=>v.rarity==='rare').length,2,s.id);
    assert.ok(s.variants.some(v=>v.rarity==='common'));assert.ok(s.variants.some(v=>v.rarity==='uncommon'));}
  const bad=structuredClone(DEFAULT_FARM_SPECIES[0]);
  bad.variants.push({...bad.variants.at(-1)!,id:'terceira'});
  assert.throws(()=>farmSpeciesSchema.parse(bad),/duas variantes raras/);
});
test('rarity rolls 75/23/2 and pattern comes from the variant',()=>{
  const hen=DEFAULT_FARM_SPECIES[0];
  assert.equal(rollFarmIdentity(hen,seq(.749,0)).rarity,'common');
  assert.deepEqual(rollFarmIdentity(hen,seq(.75,0)),{variant:'carijo',pattern:'B',rarity:'uncommon'});
  assert.equal(rollFarmIdentity(hen,seq(.98,0)).rarity,'rare');
  assert.equal(rollFarmIdentity(hen,seq(.999,0)).rarity,'rare');
});
test('channel-mask recolour preserves outline, eyes, transparency and shading',()=>{
  const px=new Uint8ClampedArray([20,20,20,255, 200,200,200,255, 100,100,100,255, 0,0,0,0]);
  const regions=new Uint8ClampedArray([0,0,0,0, 255,0,0,255, 255,0,0,255, 255,0,0,255]);
  const patterns=new Uint8ClampedArray([0,0,0,0, 0,255,0,255, 0,0,0,0, 0,0,0,0]);
  const out=recolorFarmPixels(px,regions,patterns,{body:'#ff0000',secondary:null,accent:null,pattern:'#0000ff'},'B');
  assert.deepEqual([...out.slice(0,4)],[20,20,20,255]); // outline/eye untouched
  assert.ok(out[6]>out[4]); // pattern B paints over body
  assert.ok(out[8]>0&&out[9]===0&&out[10]===0); // body red, shaded
  assert.equal(out[15],0);
});
test('atlas frame picks direction row and walk sequence',()=>{
  assert.equal(farmFrame({facing:'down',action:'idle',seed:0},0),0);
  assert.equal(farmFrame({facing:'up',action:'act',seed:0},0),8);
  assert.equal(farmFrame({facing:'left',action:'rest',seed:0},0),14);
  assert.equal(farmFrame({facing:'right',action:'walk',seed:0},0),16);
});
test('identity and place persist; old saves load; bad variant rejects',()=>{
  const g=make();const a=g.addFarmAnimal('vaca',{x:5,y:5},undefined,seq(.99,0,.5));
  assert.equal(a.rarity,'rare');assert.equal(a.configVersion,1);
  const save=g.save();assert.equal(save.farmAnimals?.[0].variant,a.variant);
  const g2=make(undefined,save);
  assert.deepEqual(g2.farmAnimals().map(x=>[x.id,x.variant,x.pattern,x.x,x.y]),[[a.id,a.variant,a.pattern,5.5,5.5]]);
  const old=g.save();delete old.farmAnimals;const g3=make(undefined,old);
  assert.deepEqual(g3.farmAnimals(),[]);
  const bad=g.save();bad.farmAnimals![0].variant='inexistente';
  assert.throws(()=>make(undefined,bad),/inválido no save/);
});
test('movement respects blocked cells and gates; duck swims, hen does not',()=>{
  const {p,rules}=project();p.scene.materials![5*20+6]='ilha:agua';
  const g=new Game(p,rules);
  assert.throws(()=>g.addFarmAnimal('galinha',{x:6,y:5}),/não cabe/);
  assert.ok(g.addFarmAnimal('pato',{x:6,y:5}));
  const hen=g.addFarmAnimal('galinha',{x:3,y:3},undefined,seq(0,0,.5));
  for(let i=0;i<3000;i++)g.tick();
  const after=g.farmAnimals().find(a=>a.id===hen.id)!;
  assert.ok(Math.hypot(after.x-3.5,after.y-3.5)<=6.5);
  assert.notEqual(p.scene.materials![Math.floor(after.y)*20+Math.floor(after.x)],'ilha:agua');
});
test('configured product collects once per cycle, same for rare; none by default',()=>{
  const species=structuredClone(DEFAULT_FARM_SPECIES[0]);
  species.product={item:'ovo',count:1,everyDays:1};
  const {p,rules}=project({species:[species],chances:{common:75,uncommon:23,rare:2},version:1});
  p.economy={currencies:[],items:[{id:'ovo',name:'Ovo',icon:'🥚',description:'Ovo de galinha.',category:'other'}],inventory:{slots:15,start:{}},warehouse:{slots:50,start:{}},buildings:[]} as never;
  const g=new Game(projectSchema.parse(p),rules);
  const rare=g.addFarmAnimal('galinha',{x:4,y:4},undefined,seq(.99,0,.5));
  assert.equal(g.collectFarmAnimal(rare.id),undefined);
  for(let i=0;i<3000&&g.day<3;i++)g.tick();
  assert.deepEqual(g.collectFarmAnimal(rare.id),{item:'ovo',count:1});
  assert.equal(g.collectFarmAnimal(rare.id),undefined);
  const plain=make();const cow=plain.addFarmAnimal('vaca',{x:4,y:4});
  for(let i=0;i<3000&&plain.day<3;i++)plain.tick();assert.equal(plain.collectFarmAnimal(cow.id),undefined);
});

test('every variant recolours and every direction/pose frames',()=>{
  for(const sp of DEFAULT_FARM_SPECIES){
    assert.equal(sp.art?.frameWidth,sp.posture==='bird'?48:96,sp.id);
    for(const variant of sp.variants){
      const px=new Uint8ClampedArray([180,180,180,255,20,20,20,255]);
      const regions=new Uint8ClampedArray([255,0,0,255,0,0,0,0]);
      const patterns=new Uint8ClampedArray([255,255,0,255,0,0,0,0]);
      const out=recolorFarmPixels(px,regions,patterns,variant.colors,variant.pattern);
      assert.deepEqual([...out.slice(4)],[20,20,20,255],sp.id+'/'+variant.id);
      assert.ok(out[3]===255);
    }
    for(const facing of ['down','up','left','right'] as const)
      for(const action of ['idle','walk','act','rest'] as const){
        const f=farmFrame({facing,action,seed:1},0.5,sp.art?.fps);
        assert.ok(f>=0&&f<20,sp.id+facing+action);
      }
  }
});
