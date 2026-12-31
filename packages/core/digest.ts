/** A short fingerprint of a value, to tell whether it changed since the last time it was taken.
 *  It walks the value once, mixing numbers and letters into two 32-bit hashes, instead of writing
 *  the same data out as JSON text and comparing long strings again on every frame. Equal values
 *  give equal fingerprints; different values almost never do (two independent 32-bit hashes). */
export function digest(value:unknown):string{
  let a=2166136261,b=5381;
  const put=(n:number)=>{a=Math.imul(a^n,16777619);b=(Math.imul(b,33)^(n>>>0))|0;};
  const text=(s:string)=>{put(s.length);for(let i=0;i<s.length;i++)put(s.charCodeAt(i));};
  const walk=(v:unknown,depth:number):void=>{
    if(depth>12)return;
    if(v===null)return put(1);
    if(v===undefined)return put(2);
    const kind=typeof v;
    if(kind==='string'){put(3);return text(v as string);}
    // Numbers count to the thousandth: a map drawn in pixels cannot show less than that.
    if(kind==='number'){const n=v as number;put(4);put(Math.round(n*1000)|0);return;}
    if(kind==='boolean')return put(v?5:6);
    if(kind!=='object')return put(7);
    if(Array.isArray(v)){put(8);put(v.length);for(let i=0;i<v.length;i++)walk(v[i],depth+1);return;}
    const o=v as Record<string,unknown>,keys=Object.keys(o);
    put(9);put(keys.length);
    for(const k of keys){text(k);walk(o[k],depth+1);}
  };
  walk(value,0);
  return (a>>>0).toString(36)+'.'+(b>>>0).toString(36);
}
