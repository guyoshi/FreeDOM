/** The game's own calendar: month names, how long a month is and the seasons all come from `settings.calendar`.
 * Days are counted from 1 since the game started, so a calendar may change without touching saves. */
import * as z from 'zod';

export const calendarSchema=z.strictObject({
  months:z.array(z.string().min(1).max(24)).min(1).max(24),
  daysPerMonth:z.number().int().min(1).max(60),
  /** How a date reads: {day}, {month} and {year} are replaced. */
  format:z.string().min(1).max(60).default('{day} {month}'),
  /** Each season starts on a month (counted from 1) and lasts until the next one; the last one may run over the new year. */
  seasons:z.array(z.strictObject({id:z.string().regex(/^[a-z][a-z0-9_-]*$/),name:z.string().min(1).max(24),from:z.number().int().min(1).max(24)})).max(12).optional()
}).refine(c=>(c.seasons??[]).every(s=>s.from<=c.months.length),'Estação começa em um mês que não existe.')
  .refine(c=>new Set((c.seasons??[]).map(s=>s.from)).size===(c.seasons??[]).length,'Duas estações começam no mesmo mês.');
export type Calendar=z.infer<typeof calendarSchema>;
export type GameDate={/** Day of the month, from 1. */ day:number;/** Month, from 1. */ month:number;year:number;monthName:string;season?:{id:string;name:string};label:string};

export function dateOf(calendar:Calendar,totalDays:number):GameDate{
  const n=Math.max(0,Math.floor(totalDays)-1),length=calendar.daysPerMonth,months=calendar.months.length;
  const at=Math.floor(n/length),index=at%months,day=n%length+1,year=Math.floor(at/months)+1,monthName=calendar.months[index];
  const seasons=[...calendar.seasons??[]].sort((a,b)=>a.from-b.from),now=seasons.filter(s=>s.from<=index+1).at(-1)??seasons.at(-1);
  const values:Record<string,string>={day:String(day),month:monthName,year:String(year)};
  return {day,month:index+1,year,monthName,...(now?{season:{id:now.id,name:now.name}}:{}),label:calendar.format.replace(/\{(day|month|year)\}/g,(_,k:string)=>values[k])};
}
