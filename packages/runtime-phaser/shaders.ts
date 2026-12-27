import Phaser from 'phaser';
const names=['water','heat','wind','fog','crt','dissolve'] as const;
export type CustomShader=typeof names[number];
export function isCustomShader(s:string):s is CustomShader{return (names as readonly string[]).includes(s);}
/** Original bounded single-pass GLSL. No arbitrary shader code from recipes. */
const fragment=`
#pragma phaserTemplate(shaderName)
precision mediump float;
uniform sampler2D uMainSampler;
uniform float uTime;
uniform float uStrength;
uniform float uMode;
uniform vec2 uResolution;
varying vec2 outTexCoord;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 vec2 uv=outTexCoord;float t=uTime;
 if(uMode<0.5){uv.x+=sin(uv.y*32.0+t*2.0)*0.012*uStrength;uv.y+=cos(uv.x*22.0+t)*0.006*uStrength;}
 else if(uMode<1.5){uv.x+=sin(uv.y*48.0+t*5.0)*sin(uv.y*9.0-t)*0.018*uStrength;}
 else if(uMode<2.5){uv.x+=sin(uv.y*12.0+t*2.5)*0.016*uStrength*uv.y;}
 vec4 c=texture2D(uMainSampler,clamp(uv,vec2(0.001),vec2(0.999)));
 if(uMode<0.5){c.rgb=mix(c.rgb,c.rgb*vec3(0.68,0.89,1.05),uStrength*0.25);}
 else if(uMode>2.5&&uMode<3.5){float n=0.5+0.25*sin(uv.x*14.0+t*0.35)+0.25*cos(uv.y*16.0-uv.x*4.0+t*0.25);c.rgb=mix(c.rgb,vec3(0.70,0.77,0.79)*c.a,n*uStrength*0.65);}
 else if(uMode>3.5&&uMode<4.5){float line=0.5+0.5*sin(uv.y*uResolution.y*1.5708);c.rgb*=1.0-uStrength*line*0.3;}
 else if(uMode>4.5){float n=hash(floor(uv*uResolution/3.0));float visible=step(uStrength,n);c.rgb*=visible;c.a*=visible;}
 gl_FragColor=c;
}`;
class FreedomShader extends Phaser.Filters.Controller{
 constructor(camera:Phaser.Cameras.Scene2D.Camera,readonly mode:CustomShader,readonly strength:number,readonly clock:()=>number){super(camera,'FreedomShader');}
}
class FreedomShaderNode extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader{
 constructor(manager:Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager){super('FreedomShader',manager,undefined,fragment);}
 setupUniforms(controller:Phaser.Filters.Controller,context:Phaser.Renderer.WebGL.DrawingContext){
  const c=controller as FreedomShader;
  this.programManager.setUniform('uTime',(c.clock()%600000)/1000);
  this.programManager.setUniform('uStrength',c.strength);
  this.programManager.setUniform('uMode',names.indexOf(c.mode));
  this.programManager.setUniform('uResolution',[context.width,context.height]);
 }
}
/** Controller for any camera or object filter list; `camera` is the camera that renders that list. */
export function customFilter(scene:Phaser.Scene,camera:Phaser.Cameras.Scene2D.Camera,mode:CustomShader,strength:number){
 const renderer=scene.game.renderer;if(renderer.type!==Phaser.WEBGL)throw Error('Shader requer WebGL.');
 const nodes=(renderer as Phaser.Renderer.WebGL.WebGLRenderer).renderNodes;
 if(!nodes.hasNode('FreedomShader'))nodes.addNodeConstructor('FreedomShader',FreedomShaderNode);
 return new FreedomShader(camera,mode,strength,()=>scene.time.now);
}
