"use strict";

// Installed before the classic scripts in both documents. Texture ordinals are
// local to a context, independent of the native object handles.
module.exports = function observe() {
  window.requestAnimationFrame=()=>0;
  const proto=WebGL2RenderingContext.prototype;
  const textures=new WeakMap(), targets=new WeakMap(), locations=new WeakMap();
  const inputs=[], uniforms={}, log=[];
  let unit=0, next=0, target=null;
  function hook(method,record) {
    const original=proto[method];
    proto[method]=function(...args) {
      const result=original.apply(this,args);
      record(result,...args);
      return result;
    };
  }
  hook("activeTexture",(_,v)=>unit=v-WebGL2RenderingContext.TEXTURE0);
  const current=[];
  hook("bindTexture",(_,type,texture)=>{
    current[unit]=texture;
    inputs[unit]=textures.get(texture);
  });
  hook("texStorage2D",(_,type,levels,format,w,h)=>{
    inputs[unit]=[++next,format,w,h];
    textures.set(current[unit],inputs[unit]);
    log.push(["allocate",inputs[unit]]);
  });
  hook("bindFramebuffer",(_,type,framebuffer)=>target=framebuffer);
  hook("framebufferTexture2D",(_,type,attachment,textarget,texture)=>targets.set(target,textures.get(texture)));
  hook("getUniformLocation",(loc,program,name)=>locations.set(loc,name));
  for (const name of ["uniform1i","uniform1ui","uniform1f","uniform2f","uniform4f"]) {
    hook(name,(_,loc,...values)=>uniforms[locations.get(loc)]=name.endsWith("f") ? values.map(Math.fround) : values);
  }
  hook("drawArrays",()=>log.push(["draw",targets.get(target)??"screen",inputs.slice(0,3),{...uniforms}]));
  hook("texSubImage2D",()=>log.push(["upload",inputs[unit]]));
  hook("deleteTexture",(_,texture)=>log.push(["free",textures.get(texture)]));
  hook("clear",(_,mask)=>log.push(["clear",targets.get(target),mask]));
  window.takeTrace=()=>log.splice(0);
};
