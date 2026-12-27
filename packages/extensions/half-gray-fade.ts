/** Example: fade to a colour and back, leaving part of the screen black and white. */
import type {Extension} from './types.ts';
const extension:Extension={
  name:'half-gray-fade',title:'Fade com parte em preto e branco',
  description:'Fades out and back in; one side of the screen stays black and white until cleared.',
  params:{side:'left',share:0.5,durationMs:1200,color:'#000000'},
  async run({layer,params,wait}){
    const half=Number(params.durationMs)/2,side=params.side==='right'?'right':'left';
    const gray=document.createElement('div'),veil=document.createElement('div');
    gray.style.cssText=`position:absolute;top:0;bottom:0;${side}:0;width:${Math.max(0,Math.min(1,Number(params.share)))*100}%;backdrop-filter:grayscale(1);display:none`;
    veil.style.cssText=`position:absolute;inset:0;background:${params.color};opacity:0;transition:opacity ${half}ms`;
    layer.append(gray,veil);
    veil.getBoundingClientRect();veil.style.opacity='1';await wait(half);
    gray.style.display='';veil.style.opacity='0';await wait(half);
    veil.remove();
  }
};
export default extension;
