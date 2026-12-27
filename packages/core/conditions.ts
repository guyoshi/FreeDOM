import * as z from 'zod';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const scalar=z.union([z.boolean(),z.string().max(4096),z.number().finite()]);
export type Condition=
 | {op:'exists';key:string}
 | {op:'eq'|'ne'|'gt'|'gte'|'lt'|'lte';key:string;value:string|number|boolean}
 | {op:'all'|'any';conditions:Condition[]}
 | {op:'not';condition:Condition};
export const conditionSchema:z.ZodType<Condition>=z.lazy(()=>z.discriminatedUnion('op',[
 z.strictObject({op:z.literal('exists'),key:id}),
 z.strictObject({op:z.enum(['eq','ne','gt','gte','lt','lte']),key:id,value:scalar}),
 z.strictObject({op:z.enum(['all','any']),conditions:z.array(conditionSchema).min(1).max(16)}),
 z.strictObject({op:z.literal('not'),condition:conditionSchema})
]));
/** Bound the input before recursive parsing, including malformed inputs. */
export function checkConditionBudget(input:unknown){
 let count=0;const stack=[{value:input,depth:1}];
 while(stack.length){const {value,depth}=stack.pop()!;if(++count>256||depth>16)throw Error('Condition complexity limit exceeded');
  if(value&&typeof value==='object')for(const v of Object.values(value))if(v&&typeof v==='object')stack.push({value:v,depth:depth+1});
 }
}
export function evaluateCondition(c:Condition,values:ReadonlyMap<string,unknown>):boolean{
 if(c.op==='all')return c.conditions.every(x=>evaluateCondition(x,values));
 if(c.op==='any')return c.conditions.some(x=>evaluateCondition(x,values));
 if(c.op==='not')return !evaluateCondition(c.condition,values);
 if(!('key'in c))return false;
 if(c.op==='exists')return values.has(c.key);
 if(!values.has(c.key))return false;
 const a=values.get(c.key),b=c.value;
 if(c.op==='eq')return a===b;
 if(c.op==='ne')return a!==b;
 if(typeof a!=='number'||typeof b!=='number')return false;
 switch(c.op){case 'gt':return a>b;case 'gte':return a>=b;case 'lt':return a<b;case 'lte':return a<=b;}
}
