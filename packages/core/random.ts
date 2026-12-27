/** Portable 32-bit stream: FNV-1a channel seed over UTF-16 code units, xorshift32.
 * Unity must reproduce unsigned arithmetic and the golden test vectors. */
export function deriveSeed(seed:number, channel:string):number {
  let hash=(seed>>>0)^2166136261;
  for(let i=0;i<channel.length;i++) hash=Math.imul(hash^channel.charCodeAt(i),16777619);
  return (hash>>>0)||1;
}
export class Random {
  private state:number;
  constructor(seed:number, channel:string){this.state=deriveSeed(seed,channel);}
  nextUint32():number {
    let n=this.state; n^=n<<13; n^=n>>>17; n^=n<<5;
    this.state=n>>>0;return this.state;
  }
}
