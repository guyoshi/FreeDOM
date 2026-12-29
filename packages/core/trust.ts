/** Trust grows a little each day, each way of earning it once a day. Counters live in the resident's `states`. */
import {addTrust} from './needs.ts';
export const DAY_CAP=55;
type States=Record<string,string>;
type Attributes=Record<string,number>;
function add(s:States,a:Attributes,key:string,points:number){
  const done=(s.t_keys??'').split(',').filter(Boolean),sum=Number(s.t_sum??0),n=Math.max(0,Math.min(points,DAY_CAP-sum));
  if(done.includes(key))return 0;
  s.t_keys=[...done,key].join(',');s.t_sum=String(sum+n);addTrust(a,n);return n;
}
/** A new day: what only shows at its end (never hungry, worked within its limits) is paid first. */
function roll(s:States,a:Attributes,day:number){
  if(s.t_day===String(day))return;
  if(s.t_day!==undefined){
    if(!s.t_hungry)add(s,a,'fed',15);
    if(s.t_work&&!s.t_limit)add(s,a,'work',10);
  }
  s.t_day=String(day);for(const k of ['t_sum','t_keys','t_hungry','t_work','t_limit'])delete s[k];
}
export function earnTrust(s:States,a:Attributes,day:number,key:string,points:number){roll(s,a,day);return add(s,a,key,points);}
export function noteDay(s:States,a:Attributes,day:number,seen:{hungry:boolean;limit:boolean;working:boolean}){
  roll(s,a,day);
  if(seen.hungry)s.t_hungry='1';if(seen.limit)s.t_limit='1';if(seen.working)s.t_work='1';
}
