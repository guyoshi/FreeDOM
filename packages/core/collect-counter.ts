/** The "+N item" lines over a character's head. A line adds up while it is on screen; once gone, it starts over. */
export const LINE_LIFE=3000;
export type Line={item:string;count:number;at:number};

export function createCounter(){
  const owners=new Map<string,Line[]>();
  const lines=(owner:string,now:number):Line[]=>{
    const alive=(owners.get(owner)??[]).filter(l=>now-l.at<LINE_LIFE);
    if(alive.length)owners.set(owner,alive);else owners.delete(owner);
    return alive;
  };
  return {
    lines,
    /** The line that changed goes to the end: it is shown closest to the head, and older ones rise. */
    add(owner:string,item:string,count:number,now:number){
      const list=lines(owner,now),before=list.find(l=>l.item===item);
      owners.set(owner,[...list.filter(l=>l!==before),{item,count:(before?.count??0)+count,at:now}]);
    },
    owners:()=>[...owners.keys()],
    clear:()=>owners.clear()
  };
}
