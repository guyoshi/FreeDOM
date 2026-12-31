/** Work counts of the running game: how much the engine had to look at, copy, paint or keep.
 *  Nothing here changes what is seen or played: the counters only count. The play benchmark
 *  (tools/play-bench.py) reads them before and after each optimisation step, so a step is only
 *  called done when the work really went down in the game. */
export type WorkCounts={
  /** Frames offered to the painter, and how many of them really had to paint again. */
  draws:number;repaints:number;signatureChars:number;charactersListed:number;
  /** Things handed to the Phaser screen, how many times that list was built again, and how many
   *  of those things needed a new object (the rest is the same object moved from the last list). */
  worldListings:number;worldItems:number;worldItemsMade:number;marksListed:number;
  /** Things on screen whose sprite really had to be moved or reshaped (the rest was already so). */
  spritesTouched:number;
  /** Ground props looked at when the scene is painted (the ones in view, not the whole map). */
  propsScanned:number;
  /** Ground pieces painted, only their water painted again, how many are kept and their bytes. */
  groundPainted:number;groundWaterPainted:number;groundKept:number;groundBytes:number;groundPeakBytes:number;
  /** Nível LOD da vista atual, bytes unificados por nível, o auxiliar
   *  (scratch/pathLayers/swatches/cores/vista distante) e despejos do teto. */
  groundLod:number;groundBytesLod0:number;groundBytesLod1:number;groundBytesLod2:number;groundBytesLod3:number;
  groundAuxBytes:number;groundEvicted:number;groundFar:number;
  /** Copies of the simulation state taken. */
  simCopies:number;
  /** Fruit trees looked at and fruit pictures built. */
  treesScanned:number;fruitSlots:number;
  /** Path searches and cells opened by them. */
  pathCalls:number;pathCells:number;
  /** How many times a map was rebuilt as it is played, and how many times its collision was made again. */
  sceneBuilds:number;wallBuilds:number;
  /** Prado vivo (Fase G): folhas na camada GPU do prado e quantas vezes ela foi repovoada. */
  meadowMembers:number;meadowBuilds:number;
};
/** One plain object: a counter costs one addition, never a lookup by name. */
export const perf:WorkCounts={draws:0,repaints:0,signatureChars:0,charactersListed:0,
  worldListings:0,worldItems:0,worldItemsMade:0,marksListed:0,spritesTouched:0,propsScanned:0,
  groundPainted:0,groundWaterPainted:0,groundKept:0,groundBytes:0,groundPeakBytes:0,
  groundLod:0,groundBytesLod0:0,groundBytesLod1:0,groundBytesLod2:0,groundBytesLod3:0,
  groundAuxBytes:0,groundEvicted:0,groundFar:0,
  simCopies:0,treesScanned:0,fruitSlots:0,pathCalls:0,pathCells:0,sceneBuilds:0,wallBuilds:0,
  meadowMembers:0,meadowBuilds:0};
/** A copy for whoever reads it (the browser page, the tests, the benchmark). */
export const perfRead=():WorkCounts=>({...perf});
/** Back to zero, for a new measurement. */
export const perfReset=():WorkCounts=>{
  for(const name of Object.keys(perf) as (keyof WorkCounts)[])perf[name]=0;
  return perf;
};
