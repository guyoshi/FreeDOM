/* Temporário: abre a ilha em modo de teste e mostra a mensagem de erro que aparece na tela. */
import {findChromium} from '../tools/agent/browser.ts';
const {chromium}=await import('playwright-core');
const found=findChromium();
const browser=await chromium.launch({executablePath:found.path,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await browser.newContext({viewport:{width:1280,height:720}});
const page=await ctx.newPage();
page.on('pageerror',e=>console.log('PAGEERROR:',String(e.message).slice(0,600)));
page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE erro:',m.text().slice(0,600));});
await page.goto('http://127.0.0.1:5195/play.html?projeto=Projects/island-demo/island-demo.freedom.json&seed=11&teste=1',{waitUntil:'load',timeout:90000});
const vistas=new Set();
for(let i=0;i<150;i++){
  const s=await page.evaluate(()=>({msg:document.querySelector('#message')?.textContent||'',texto:(document.body?.innerText||'').slice(0,160)})).catch(()=>undefined);
  if(s?.msg&&!vistas.has(s.msg)){vistas.add(s.msg);console.log('MENSAGEM:',s.msg.slice(0,900));}
  if(i%15===0)console.log(i,'tela=',JSON.stringify(s?.texto??'').slice(0,120));
  if(s&&/Montando|Jogo|Tidepaws|FreeDOM/.test(s.texto)&&vistas.size)break;
  await new Promise(r=>setTimeout(r,200));
}
await browser.close();
