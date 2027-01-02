import {bottlesSchema} from './bottle.ts';
import {visualSettingsSchema} from './visual-lab.ts';
import {reliefSchema} from './relief.ts';
/** Portable, JSON-serializable project data. No renderer imports. */
import {houseRulesSchema} from './houses.ts';
import {migrateBorders} from './organic-border.ts';
import {visitorsSchema} from './visit.ts';
import {fogSchema} from './fog.ts';
import {creatureSchema} from './wildlife.ts';
import {farmAnimalsSchema} from './farm-animals.ts';
import {natureSchema} from './nature.ts';
import {milestonesSchema} from './milestones.ts';
import {firstStepsSchema} from './first-steps.ts';
import {taskSlotsSchema} from './duties.ts';
import {calendarSchema} from './calendar.ts';
import {usesArtCollision} from './tags.ts';
import * as z from 'zod';
import {progressSchema} from './progress.ts';
import {renewalSchema} from './renewal.ts';
import {wasteRulesSchema} from './waste.ts';
import {tilesetSchema} from './tileset.ts';
import {tilesetPackSchema} from './tileset-pack.ts';
import {controlsSchema} from './input.ts';
import {uiSchema} from './ui.ts';
import {economySchema} from './storage.ts';
import {questsSchema} from './quests.ts';
import {localizationSchema} from './localization.ts';
import {validatePlacements} from './placements.ts';
import {hudSchema} from './hud.ts';
import {behaviorSchema} from './behavior-schema.ts';
import {pagesSchema} from './pages.ts';
import {gatheringsSchema} from './gatherings.ts';
import {residentSchema,routineSchema} from './residents.ts';
import {dailySchema} from './daily.ts';
import {iconCatalogPathSchema} from './iconset.ts';
import {visualIdentitySchema} from './visual-identity.ts';
import {characterSchema,speedSchema,validateCharacter} from './characters.ts';
const identifier=z.string().regex(/^[a-z][a-z0-9_-]*$/);
const integer=z.number().int();
export const pointSchema=z.strictObject({x:integer,y:integer});
/** `model` points to a character model; `speed` overrides it for this instance only. */
export const entitySchema=pointSchema.extend({id:identifier,name:z.string(),eventId:identifier.optional(),model:identifier.optional(),speed:speedSchema.optional(),behavior:behaviorSchema.optional(),pages:pagesSchema.optional()});
/** Optional authoring layers: additive, so existing schemaVersion 1 projects stay valid. */
export const objectSchema=pointSchema.extend({id:identifier,type:identifier,eventId:identifier.optional(),pages:pagesSchema.optional()});
export const regionSchema=pointSchema.extend({id:identifier,width:integer.min(1),height:integer.min(1),eventId:identifier.optional(),points:z.array(z.strictObject({x:z.number(),y:z.number()})).min(3).max(200).optional()});
/** Multi-tile stamp (tree, house): sorted against characters by its base line. */
export const propSchema=pointSchema.extend({id:identifier,tileset:identifier,index:integer.min(0),w:integer.min(1).max(32),h:integer.min(1).max(32),base:integer.min(0).max(32)});
export const linkSchema=pointSchema.extend({id:identifier,toScene:identifier,toX:integer.min(0),toY:integer.min(0)});
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const lightSchema=z.strictObject({ambient:color,points:z.array(pointSchema.extend({radius:integer.min(1).max(32),color})).max(200)});
const layer=z.array(z.union([identifier,z.literal('')])).max(1000000);
export const sceneSchema=z.strictObject({
  /** False for indoor/covered maps, which do not receive weather-driven growth. */
  weatherExposed:z.boolean().optional(),
  id:identifier,startEffectsId:identifier.optional(),
  /** Key in settings.musicLibrary for this map; absent uses settings.music. */
  music:identifier.optional(),width:integer.min(1).max(1000000),height:integer.min(1).max(1000000),
  tileSize:integer.min(1).max(512),tiles:z.array(z.union([identifier,z.literal('')])).max(1000000),
  occluders:z.array(pointSchema).max(1000000).optional(),
  blocked:z.array(pointSchema).max(1000000),entities:z.array(entitySchema).max(1000000),
  objects:z.array(objectSchema).max(100000).optional(),regions:z.array(regionSchema).max(10000).optional(),
  details:layer.optional(),above:layer.optional(),customLayers:z.array(z.strictObject({id:identifier,name:z.string().max(60),tiles:layer})).max(32).optional(),layerOrder:z.array(identifier).max(40).optional(),hiddenLayers:z.array(identifier).max(40).optional(),eventLayers:z.array(z.strictObject({id:identifier,name:z.string().max(60)})).max(32).optional(),
  /** Per-cell collision override for tile masks. */
  masks:z.array(pointSchema.extend({mask:integer.min(0).max(65535)})).max(100000).optional(),
  props:z.array(propSchema).max(10000).optional(),
  /** Editor folder of this map, such as "Vila/Casas". */
  folder:z.string().max(200).optional(),
  /** Image shown where there is no ground (holes); black without one. */
  background:z.string().startsWith('data:image/').max(3000000).optional(),
  /** Painted pack materials per cell: 'pack:material' or ''. */
  materials:z.array(z.string().max(90)).max(1000000).optional(),
  /** Materials laid over the ground (paths, tall grass), same format. */
  overlays:z.array(z.string().max(90)).max(1000000).optional(),
  /** Curved outline for a ground material on this map (drawing only; collision stays per cell). */
  curves:z.array(pointSchema.extend({smooth:z.number().min(0).max(1),layer:z.literal('overlay').optional()})).max(200000).optional(),
  /** Old formats, converted to `curves` on load. */
  straight:z.array(pointSchema).max(100000).optional(),borders:z.record(z.string().max(90),z.strictObject({smooth:z.number().min(0).max(1),foam:z.boolean()})).optional(),
  packProps:z.array(pointSchema.extend({id:identifier,pack:identifier,prop:identifier,/** Visual offset in tiles from the cell (a hive hanging in a canopy); the cell stays the anchor. */dx:z.number().min(-4).max(4).optional(),dy:z.number().min(-4).max(4).optional()})).max(10000).optional(),
  /** Organic spline paths/rivers drawn over terrain, in tile coordinates. */
  paths:z.array(z.strictObject({id:identifier,material:z.string().max(90),width:z.number().min(.2).max(8),
    points:z.array(z.strictObject({x:z.number(),y:z.number()})).min(2).max(500)})).max(1000).optional(),links:z.array(linkSchema).max(1000).optional(),light:lightSchema.optional()
});
/** Additive: absent means a PC-only game. */
export const platformsSchema=z.strictObject({mobile:z.boolean()});
/** A music track of the project's media (audio/*): used for the background loop and short cutscene tunes. */
const musicTrackSchema=z.strictObject({src:z.string().regex(/^audio\/[\w/-]+\.(m4a|mp3|ogg|wav)$/),volume:z.number().min(0).max(1).default(.6),crossfadeMs:z.number().int().min(0).max(30000).default(4000)});
/** Project settings edited in Sistemas → Projeto. Additive; absent uses defaults. */
export const projectSettingsSchema=z.strictObject({
  language:z.enum(['pt-BR','en-GB']).default('pt-BR'),
  resolution:z.strictObject({width:integer.min(320).max(7680),height:integer.min(240).max(4320)}).default({width:1920,height:1080}),
  pixelArt:z.boolean().default(true),
  /** Manifesto de identidade visual do jogo (docs/ASSETS-ID.md): declarado aqui ou derivado dos dados. */
  identity:visualIdentitySchema.optional(),
  /** 'none': pure simulation, nobody is steered and every character lives on its own. Absent: the first character is the player. */
  control:z.enum(['avatar','none']).optional(),
  /** Cena de teste isolada (recorte de mapa gerado por `freedom scene`, docs/TEST_SCENE.md): não
   *  recebe as peças iniciais do perfil de progressão, que são do mapa de origem. Num jogo de
   *  verdade fica ausente. */
  testScene:z.boolean().optional(),
  /** Background music from public/audio, repeating with a crossfade. */
  /** Day and night over the game view, and weather by chance. Absent: always a clear noon. */
  /** Raw material that grows back or is brought in by itself. */
  renewal:renewalSchema.optional(),
  /** Optional reusable rubbish system; no effect in games without it. */
  waste:wasteRulesSchema.optional(),
  progress:progressSchema.optional(),
  /** The trade each character already knows a little, by character or model id. */
  training:z.strictObject({talents:z.record(z.string(),z.string())}).optional(),
  /** Ceilings on what the player may set up, so a save never grows heavy. */
  limits:z.strictObject({buildings:z.number().int().min(1).max(1000),placed:z.number().int().min(1).max(20000),painted:z.number().int().min(1).max(100000),
    /** Own ceilings; when given, what the map already holds counts too. */ flowers:z.number().int().min(1).max(20000).optional(),fences:z.number().int().min(1).max(20000).optional(),
    /** Which pack props count as "flowers": 'pack:prop', or 'pack:*' for a whole pack. */ flowerProps:z.array(z.string().min(1).max(120)).max(200).optional()}).optional(),
  /** Names of the months, their length and the seasons. Absent: days are only counted. */
  calendar:calendarSchema.optional(),
  houses:houseRulesSchema.optional(),
  nature:natureSchema.optional(),
  milestones:milestonesSchema.optional(),
  /** Organic first-steps discoveries (docs/FIRST_STEPS.md); absent means on with the usual ids. */
  firstSteps:firstStepsSchema.optional(),
  /** Task-queue spaces, unlocked by a finished building and a milestone (configurable per project). */
  tasks:taskSlotsSchema.optional(),
  /** Fruit supply that follows the population: without it every tree refills by itself. */
  harvest:z.strictObject({perResident:z.number().int().min(1).max(100),min:z.number().int().min(0).max(1000),perDay:z.number().int().min(1).max(100),
    perTree:z.number().int().min(1).max(32),restDays:z.number().min(0).max(60),nearRadius:z.number().int().min(1).max(500),nearShare:z.number().min(0).max(1)}).optional(),
  /** Pack props (pack:prop) with the sheets of things the game animates on its own. */
  shoreArt:z.strictObject({foam:z.string().optional(),ripples:z.string().optional(),crab:z.string().optional(),spot:z.string().optional(),
    /** Rings spreading on the water over a rare shoal (`fishingSpots.shoals`): how strong, from 0 to 1. */ spotRipples:z.number().min(0).max(1).optional(),
    /** Wet-sand band by the water: strength 0 (off) to 1. Absent means 1. */ wetSand:z.number().min(0).max(1).optional(),
    /** Seconds for one full visual tide cycle (low to high and back). Drawing only, no rule reads it. */ tideSeconds:z.number().min(10).max(3600).optional()}).optional(),
  /** The living look of the sea and its shores (docs/WEATHER.md, Fase C): caustics on the shallows,
   *  an exceptionally clear sea on some calm days, morning mist on the lakes, storm surf. Opt-in:
   *  absent keeps every project exactly as it was. Presentation only. */
  sea:z.strictObject({
    caustics:z.union([z.boolean(),z.strictObject({strength:z.number().min(0).max(1).optional()})]).optional(),
    crystal:z.union([z.literal(false),z.strictObject({chance:z.number().min(0).max(100).optional(),from:z.number().int().min(1).max(1000).optional()})]).optional(),
    lakeMist:z.union([z.literal(false),z.strictObject({chance:z.number().min(0).max(100).optional(),liftWind:z.number().min(0).max(1).optional()})]).optional(),
    surf:z.union([z.literal(false),z.strictObject({strength:z.number().min(0).max(1).optional()})]).optional(),
    bioluminescence:z.union([z.boolean(),z.strictObject({strength:z.number().min(0).max(1).optional()})]).optional()}).optional(),
  /** The living look of the ground (docs/WEATHER.md, Fase E): damp soil after rain and heat cracks
   *  after a dry spell. Opt-in: absent keeps every project exactly as it was. Presentation only;
   *  the per-material weights (`wet`, `pebbles`, `cracks`, `blend`) live in the tileset pack. */
  ground:z.strictObject({
    wet:z.union([z.literal(false),z.strictObject({strength:z.number().min(0).max(2).optional(),drySeconds:z.number().min(10).max(3600).optional()})]).optional(),
    cracks:z.union([z.literal(false),z.strictObject({strength:z.number().min(0).max(1).optional(),from:z.number().int().min(1).max(30).optional()})]).optional()}).optional(),
  /** Prado vivo (plano visual, Fase G): folhas de capim decorativas que balançam no vento e
   *  vivem numa camada GPU (SpriteGPULayer, só WebGL). Opt-in: ausente deixa o projeto exatamente
   *  como estava. Só apresentação: nada se colhe, clica ou colide numa folha. */
  meadow:z.strictObject({materials:z.array(z.string().regex(/^[\w-]+:[\w-]+$/)).min(1).max(16),
    density:z.number().min(.02).max(1).optional(),size:z.number().min(.1).max(.8).optional(),
    alpha:z.number().min(.1).max(1).optional(),colors:z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).min(1).max(8).optional(),
    cap:z.number().int().min(16).max(30000).optional()}).optional(),
  /** Laboratório visual (Fase H do plano visual; docs/EFFECTS.md): perfis visuais nomeados do
   *  projeto e o ativo que o jogo aplica (brilho, brilho de borda, sombras e umidade). Opt-in:
   *  ausente deixa o projeto exatamente como estava; o Estúdio de efeitos guarda e valida. */
  visual:visualSettingsSchema.optional(),
  /** Relevo com luz (normal maps do mapa; docs/PHASER.md): qual arte veste qual mapa normal, com que
   *  força por material e por família de material. Opt-in: ausente deixa o projeto como estava. */
  relief:reliefSchema.optional(),
  /** Camera of the game view. `fallShake`: how much the ground trembles when a felled tree lands on screen (share of the view). */
  camera:z.strictObject({fallShake:z.number().min(0).max(.03).optional()}).optional(),
  /** Which scenery (pack:prop, or pack:* for all of a pack) gives off which ambient particles. Fires spark by themselves. */
  particles:z.array(z.strictObject({kind:z.enum(['leaves','petals','pollen','fireflies','spores','drops','seeds']),props:z.array(z.string().regex(/^[\w-]+:([\w-]+|\*)$/)).min(1).max(64)})).max(16).optional(),
  /** Bits that fly off the thing being worked on, by interaction id; 'name*' takes every id that starts so, and 'construir' is building. */
  /** Colours of the outlines round residents and the bottle, and of the shine of a rare find. */
  highlight:z.strictObject({hover:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),selected:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),bottle:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),rare:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()}).optional(),
  workParticles:z.array(z.strictObject({kind:z.enum(['chips','sparks','soil','fibers','drops','steam','dust']),interactions:z.array(z.string().min(1).max(64)).min(1).max(64)})).max(8).optional(),
  /** Small animals seen around the map (see wildlife.ts). */
  wildlife:z.array(creatureSchema).max(24).optional(),
  /** Domestic farm animals (docs/ANIMALS.md). */
  farmAnimals:farmAnimalsSchema.optional(),
  /** Places where many fireflies gather every clear night. */
  fireflyGroves:z.array(z.strictObject({x:z.number().int().min(0),y:z.number().int().min(0),radius:z.number().min(1).max(30),count:z.number().int().min(1).max(200)})).max(8).optional(),
  /** How a new game opens: how many of the cast are already there (drawn at random; the rest arrive later) and the shelter waiting for the first. */
  start:z.strictObject({residents:z.number().int().min(1).max(50).optional(),
    /** Arrival greeting per resident model: the event offered, lit, until first talked to. Game data, not engine text. */
    greeting:z.record(z.string().regex(/^[a-z][a-z0-9_-]*$/),z.string().regex(/^[a-z][a-z0-9_-]*$/)).optional(),
    shelter:z.strictObject({building:z.string().min(1),x:z.number().int().min(0),y:z.number().int().min(0)}).optional(),
    /** What the starting resident hands over after the first talk, by resident model:
        the seed varies with who is there. `fallback` covers a model not listed. */
    seedGift:z.strictObject({byResident:z.record(z.string(),z.record(z.string(),z.number().int().min(0).max(999))).optional(),
      fallback:z.record(z.string(),z.number().int().min(0).max(999)).optional()}).optional(),
    /** Opening scene: the boat sails from `from` to `shore`, the newcomer walks to `land`; at the camp they head to `walk`. */
    intro:z.strictObject({boat:z.string().startsWith('data:image/png;base64,').max(100000),
      from:z.strictObject({x:z.number(),y:z.number()}),shore:z.strictObject({x:z.number(),y:z.number()}),
      land:z.strictObject({x:z.number(),y:z.number()}),walk:z.strictObject({x:z.number().int(),y:z.number().int()})}).optional()}).optional(),
  /** Newcomers who come by boat (see visit.ts). */
  visitors:visitorsSchema.optional(),
  /** Daily allowance each resident gets on their own for personal tastes, capped (see pockets.ts). */
  allowance:z.strictObject({daily:z.number().int().min(0).max(10000),cap:z.number().int().min(0).max(1000000)}).optional(),
  /** Fog over parts of a map, each lifted when enough newcomers join (see fog.ts). */
  fog:fogSchema.optional(),
  /** Trees (pack:prop) a storm may strike, and the chance of it in each storm after the first. */
  /** Campfires: which scenery (pack:prop) is one, how it looks in each state, and the pot in its three stages. */
  /** Gatherings the player schedules at a place (see gatherings.ts). */
  gatherings:gatheringsSchema.optional(),
  /** Bottles washing ashore, with letters and maps to buried chests. */ bottles:bottlesSchema.optional(),
  campfire:z.strictObject({props:z.array(z.string()).min(1).max(32),off:z.string(),embers:z.string(),lit:z.string(),pot:z.tuple([z.string(),z.string(),z.string()])}).optional(),
  /** Bushes and the like: while the object of a `ready` piece recovers from use, it is drawn with
   * `stages`, from just used to almost ready. */
  regrow:z.array(z.strictObject({ready:z.string(),stages:z.array(z.string()).min(1).max(8)})).max(64).optional(),
  /** Food in the hand: the plate (pack:prop) goes under the items listed, whose pictures have none. */
  meal:z.strictObject({plate:z.string(),items:z.array(z.string()).max(200)}).optional(),
  /** Rod and float. Tip and grip are fractions of the rod picture, one per direction. */
  fishing:z.strictObject({rod:z.record(z.enum(['up','down','left','right']),z.strictObject({art:z.string(),tip:z.tuple([z.number(),z.number()]),grip:z.tuple([z.number(),z.number()])})),float:z.string(),bite:z.string()}).optional(),
  lightning:z.strictObject({props:z.array(z.string()).min(1).max(32),chance:z.number().int().min(0).max(100).default(12),
    /** Scenery (pack:prop) left by the bolt: the charred stump instead of the cut one, and a scorch mark under it. */ stump:z.string().optional(),mark:z.string().optional()}).optional(),
  sky:z.strictObject({dayNight:z.boolean().default(true),/** Hour of sunrise and nightfall. */ dawn:z.number().min(3).max(9).optional(),dusk:z.number().min(16).max(22.5).optional(),
    weather:z.strictObject({periodHours:z.number().int().min(1).max(12).default(3),/** First day it may rain. */ from:z.number().int().min(1).max(1000).optional(),
      day:z.strictObject({rain:z.number().min(0).max(100),storm:z.number().min(0).max(100),cloudy:z.number().min(0).max(100).optional()}),
      night:z.strictObject({rain:z.number().min(0).max(100),storm:z.number().min(0).max(100),cloudy:z.number().min(0).max(100).optional()}),
      /** Seasonal hook (docs/WEATHER.md): by calendar season id, partial chances overriding day/night.
          Absent or empty: weather ignores the season, exactly as before. No season has weather of its own yet. */
      heat:z.union([z.literal(false),z.strictObject({seasons:z.array(identifier).max(12).optional(),peakChance:z.number().min(0).max(100).optional(),edgeChance:z.number().min(0).max(100).optional(),minDays:z.number().int().min(1).max(14).optional(),maxDays:z.number().int().min(1).max(14).optional(),gapDays:z.number().int().min(0).max(60).optional(),maxPerSeason:z.number().int().min(0).max(12).optional(),fromHour:z.number().min(0).max(24).optional(),toHour:z.number().min(0).max(24).optional()})]).optional(),
      /** Shooting-star night (chuva de estrelas): rare clear nights, only after enough residents. */
      meteors:z.union([z.literal(false),z.strictObject({chance:z.number().min(0).max(100).optional(),from:z.number().int().min(1).max(1000).optional(),minResidents:z.number().int().min(0).max(64).optional(),/** Key in settings.musicLibrary for the shower's one-play track. */ music:identifier.optional()})]).optional(),
      /** Shared wind field (docs/WIND.md): opt-in. Absent or false keeps the project exactly as it was. */
      wind:z.union([z.literal(false),z.strictObject({strength:z.number().min(0).max(1).optional(),transitionHours:z.number().min(0).max(4).optional(),patchCells:z.number().min(2).max(128).optional(),
        skies:z.record(z.enum(['clear','cloudy','rain','storm']),z.strictObject({strength:z.number().min(0).max(1).optional(),gust:z.number().min(0).max(1).optional(),gustRate:z.number().min(0).max(6).optional()})).optional(),
        materials:z.record(identifier,z.strictObject({strength:z.number().min(0).max(4).optional(),frequency:z.number().min(0).max(8).optional(),inertia:z.number().min(0).max(1).optional(),gust:z.number().min(0).max(2).optional(),amplitude:z.number().min(0).max(1).optional()})).optional()})]).optional(),
      seasons:z.record(identifier,z.strictObject({day:z.strictObject({rain:z.number().min(0).max(100).optional(),storm:z.number().min(0).max(100).optional(),cloudy:z.number().min(0).max(100).optional()}).optional(),night:z.strictObject({rain:z.number().min(0).max(100).optional(),storm:z.number().min(0).max(100).optional(),cloudy:z.number().min(0).max(100).optional()}).optional()})).optional()}).optional()}).optional(),
  /** The game's own icon catalogue in its media (semantic id -> local art +
   *  Unicode aliases; docs/ICONSET.md). Absent: embedded `daily.emotes` and
   *  the engine kit answer, exactly as before. */
  icons:z.strictObject({catalog:iconCatalogPathSchema}).optional(),
  music:musicTrackSchema.optional(),
  /** Named tracks a map can choose with scene.music; unused tracks simply wait in the library. */
  musicLibrary:z.record(identifier,musicTrackSchema).optional(),
  /** Short tune of a cutscene the player may skip (the new-house celebration). Absent: the background music carries on. */
  cutsceneMusic:musicTrackSchema.optional(),
  /** Title screen over a small living clone of the starting scene (docs/TITLE.md).
      Absent: shown with the project title; `enabled:false` goes straight into the game. */
  title:z.strictObject({enabled:z.boolean().default(true),
    /** Logo text; absent uses the project title. */ name:z.string().min(1).max(60).optional(),
    /** Logo picture (media path or data URL) shown instead of the text; absent keeps the text. */ logo:z.string().min(1).max(2000000).optional(),
    /** How many of the cast wander the little scene. */ residents:z.number().int().min(0).max(12).optional(),
    /** Centre of the little scene, in cells; absent uses the arrival camp or the map centre. */
    at:z.strictObject({x:z.number().int().min(0),y:z.number().int().min(0)}).optional(),
    /** The title's own looping track; absent plays the starting map's music. */
    music:musicTrackSchema.optional()}).optional(),
  /** The game's loading screen: a boat sailing to the island as the preload
      advances (docs/TITLE.md). Each picture is a media path of the game
      (art/loading/boat.png) or a data URL; any of them absent, or a file
      that fails, is simply left out, with no drawn stand-in, and never
      blocks. `terrain` is the tile atlas the sea, sand and grass are cut
      from. The logo is the title's own (`title.logo`), the name its reserve.
      `tips` are the game's own lines for the middle of the screen, drawn at
      random while it loads; absent, the island game's defaults show
      (packages/core/loading.ts). */
  loading:z.strictObject({
    boat:z.string().min(1).max(2000000).optional(),
    terrain:z.string().min(1).max(2000000).optional(),
    palm:z.string().min(1).max(2000000).optional(),
    tree:z.string().min(1).max(2000000).optional(),
    shell:z.string().min(1).max(2000000).optional(),
    tips:z.array(z.string().trim().min(1).max(240)).min(1).max(100).optional()}).optional()
});
export const projectMetadataSchema=z.strictObject({
  author:z.string().max(120).default(''),version:z.string().max(40).default('0.1.0'),description:z.string().max(500).default('')
});
export const projectSchema=z.strictObject({/** Global NPCs with a daily schedule. */ residents:z.array(residentSchema).max(500).optional(),/** What characters do by the hour on their own. */ daily:dailySchema.optional(),routine:routineSchema.optional(),platforms:platformsSchema.optional(),settings:projectSettingsSchema.optional(),metadata:projectMetadataSchema.optional(),schemaVersion:z.literal(1),id:identifier,title:z.string(),scene:sceneSchema,
  /** Other maps of the same game; `scene` is the starting one. */
  maps:z.array(sceneSchema).max(200).optional(),mapFolders:z.array(z.string().max(200)).max(500).optional(),tilesets:z.array(tilesetSchema).max(64).optional(),packs:z.array(tilesetPackSchema).max(32).optional(),systems:z.array(identifier).max(32).optional(),controls:controlsSchema.optional(),ui:uiSchema.optional(),/** Currencies, items, inventory and warehouse. */ economy:economySchema.optional(),hud:hudSchema.optional(),characters:z.array(characterSchema).max(200).optional(),/** Missões: passos com objetivos e recompensa (docs/QUESTS.md). */quests:questsSchema.optional(),/** Textos em outros idiomas, com queda para pt-BR (docs/LOCALIZATION.md). */localization:localizationSchema.optional()});
export type Point=z.infer<typeof pointSchema>;
export type Entity=z.infer<typeof entitySchema>;
export type SceneObject=z.infer<typeof objectSchema>;
export type Region=z.infer<typeof regionSchema>;
export type Scene=z.infer<typeof sceneSchema>;
export type Project=z.infer<typeof projectSchema>;
export type Platforms=z.infer<typeof platformsSchema>;
export type ProjectSettings=z.infer<typeof projectSettingsSchema>;
export type ProjectMetadata=z.infer<typeof projectMetadataSchema>;
export type MusicTrack=z.infer<typeof musicTrackSchema>;
/** The track for a map: its library choice, else the project background music. */
export const musicForMap=(project:{settings?:ProjectSettings;scene:Scene;maps?:Scene[]},mapId:string):MusicTrack|undefined=>{const scene=[project.scene,...project.maps??[]].find(m=>m.id===mapId);return (scene?.music?project.settings?.musicLibrary?.[scene.music]:undefined)??project.settings?.music;};
/** The shooting-star shower's own track, when the project names one in the library. */
export const musicForMeteors=(project:{settings?:ProjectSettings}):MusicTrack|undefined=>{const meteors=project.settings?.sky?.weather?.meteors;return meteors&&meteors.music?project.settings?.musicLibrary?.[meteors.music]:undefined;};
/** The track for the title screen: its own, else the starting map's music. */
export const musicForTitle=(project:{settings?:ProjectSettings;scene:Scene;maps?:Scene[]},mapId:string):MusicTrack|undefined=>project.settings?.title?.music??musicForMap(project,mapId);
export const projectSettings=(project:{settings?:ProjectSettings}):ProjectSettings=>projectSettingsSchema.parse(project.settings??{});
export const projectMetadata=(project:{metadata?:ProjectMetadata}):ProjectMetadata=>projectMetadataSchema.parse(project.metadata??{});
/** Single authority for "does this game have a mobile version?" (default: no). */
export const mobileEnabled=(project:{platforms?:Platforms}):boolean=>project.platforms?.mobile===true;
export type WorldState={schemaVersion:1;projectId:string;sceneId:string;tick:number;entities:Entity[]};
export type Command={type:'move';entityId:string;to:Point};
export type WorldEvent={type:'entity.moved';entityId:string;from:Point;to:Point;tick:number};
/** Every character id events may refer to: map entities and global NPCs. */
export const characterIds=(p:{scene:Scene;maps?:Scene[];residents?:{id:string}[]}):string[]=>[...new Set([...[p.scene,...p.maps??[]].flatMap(m=>m.entities.map(e=>e.id)),...(p.residents??[]).map(r=>r.id)])];
export const key=(p:Point)=>`${p.x},${p.y}`;
/** Regions crossed into by one movement; the single definition of "entering". */
export function enteredRegions(regions:readonly Region[],from:Point,to:Point):Region[]{
  const inside=(r:Region,p:Point)=>{
    if(!r.points)return p.x>=r.x&&p.y>=r.y&&p.x<r.x+r.width&&p.y<r.y+r.height;
    let inside=false;const pts=r.points;
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){
      const a=pts[i],b=pts[j];
      if((a.y>p.y+.5)!==(b.y>p.y+.5)&&p.x+.5<(b.x-a.x)*(p.y+.5-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  };
  return regions.filter(r=>inside(r,to)&&!inside(r,from));
}
export function validPoint(p:unknown,width:number,height:number):p is Point{
  // Entities also contain id/name, so validate the coordinate projection.
  if(!p||typeof p!=='object')return false;
  const point=p as Point;
  return Number.isSafeInteger(point.x)&&Number.isSafeInteger(point.y)&&point.x>=0&&point.y>=0&&point.x<width&&point.y<height;
}
export function validateProject(value:unknown):asserts value is Project{
  // Shape/types are owned by Zod; world-reference invariants are owned here.
  const raw=value as {scene?:Parameters<typeof migrateBorders>[0];maps?:Parameters<typeof migrateBorders>[0][]};
  for(const map of [raw?.scene,...raw?.maps??[]])if(map)migrateBorders(map);
  const project=projectSchema.parse(value);
  validatePlacements(project);
  const scenes=[project.scene,...project.maps??[]],ids=new Set(scenes.map(s=>s.id));
  if(ids.size!==scenes.length)throw Error('Duplicate map ID');
  const tilesets=new Set((project.tilesets??[]).map(t=>t.id));
  if(tilesets.size!==(project.tilesets??[]).length)throw Error('Duplicate tileset ID');
  const models=new Set((project.characters??[]).map(c=>c.id));
  if(models.size!==(project.characters??[]).length)throw Error('Duplicate character model ID');
  (project.characters??[]).forEach(validateCharacter);
  const taken=new Set(scenes.flatMap(s=>[...s.entities,...s.objects??[]].map(e=>e.id)));
  for(const r of project.residents??[]){
    if(taken.has(r.id))throw Error('Duplicate global NPC ID: '+r.id);
    taken.add(r.id);
    if(r.model&&!models.has(r.model))throw Error('Missing character model: '+r.model);
    if(new Set(r.schedule.map(t=>t.hour)).size!==r.schedule.length)throw Error('Repeated hour in the schedule of '+r.id);
    for(const t of r.schedule){
      const map=scenes.find(s=>s.id===t.mapId);
      if(!map||!validPoint(t,map.width,map.height)||map.blocked.some(b=>key(b)===key(t)))throw Error('Invalid schedule place for '+r.id+': '+t.mapId+' '+key(t));
    }
  }
  for(const s of scenes){
    validateScene(s);
    for(const e of s.entities)if(e.model&&!models.has(e.model))throw Error('Missing character model: '+e.model);
    for(const p of s.props??[])if(!tilesets.has(p.tileset))throw Error('Missing tileset: '+p.tileset);
    for(const l of s.links??[]){
      const to=scenes.find(x=>x.id===l.toScene);
      if(!to||!validPoint({x:l.toX,y:l.toY},to.width,to.height))throw Error('Broken link: '+l.id);
    }
  }
}
function validateScene(s:z.infer<typeof sceneSchema>){
  const {width,height}=s;
  for(const l of [s.details,s.above,s.materials,s.overlays])if(l&&l.length!==width*height)throw Error('Invalid layer size');
  for(const list of [s.masks,s.props,s.links,s.light?.points])if(!(list??[]).every(p=>validPoint(p,width,height)))throw Error('Item outside the map');
  for(const list of [s.props,s.links])if(new Set((list??[]).map(p=>p.id)).size!==(list??[]).length)throw Error('Duplicate prop or link ID');
  if(width*height>1000000||s.tiles.length!==width*height)throw Error('Invalid tile grid');
  if(!s.blocked.every(p=>validPoint(p,width,height)))throw Error('Invalid collision grid');
  const blocked=new Set(s.blocked.map(key));
  if(s.occluders&&(!s.occluders.every(p=>validPoint(p,width,height))||new Set(s.occluders.map(key)).size!==s.occluders.length))throw Error('Invalid shadow occluder grid');
  if(blocked.size!==s.blocked.length)throw Error('Duplicate blocked cell');
  const ids=new Set<string>(),cells=new Set<string>();
  for(const e of s.entities){
    if(!validPoint(e,width,height)||ids.has(e.id)||blocked.has(key(e))||cells.has(key(e)))throw Error('Invalid/duplicate/blocked entity');
    ids.add(e.id);cells.add(key(e));
  }
  const objectIds=new Set<string>(),objectCells=new Set<string>();
  for(const o of s.objects??[]){
    if(!validPoint(o,width,height)||objectIds.has(o.id)||!usesArtCollision(s,o)&&(objectCells.has(key(o))||cells.has(key(o))))throw Error('Invalid/duplicate object: '+o.id);
    objectIds.add(o.id);if(!usesArtCollision(s,o))objectCells.add(key(o));
  }
  const regionIds=new Set<string>();
  for(const r of s.regions??[]){
    if(!validPoint(r,width,height)||r.x+r.width>width||r.y+r.height>height||regionIds.has(r.id))throw Error('Invalid/duplicate region: '+r.id);
    regionIds.add(r.id);
  }
}
