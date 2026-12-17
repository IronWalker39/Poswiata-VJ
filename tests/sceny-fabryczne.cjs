"use strict";
const launch=require("./browser.cjs"),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),path=require("node:path"),fs=require("node:fs");
(async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage(),errors=[];
    await page.addInitScript(require("./slad-webgl.cjs"));
    page.on("pageerror",err=>errors.push(err.message));
    page.on("console",msg=>{if(msg.type()==="error") errors.push(msg.text());});
    const url=pathToFileURL(path.resolve(__dirname,"../index.html")).href;
    for(const format of ["","?history=rgba8"]){
      for(let i=0;i<11;i++){
        await page.goto(url+format);
        const result=await page.evaluate(async i=>{
          const row=sceneCatalog[i],el=byId("scene-picker");
          el.value=row.id;
          await el.onchange();
          sceneBar.paint();
          const gl=byId("gpu").getContext("webgl2");
          const gpu=gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
          const dtMs=row.payload.signal.profile==="ntsc"?1001/60:20;
          takeTrace();
          for(let n=1;n<=40;n++) renderField({time:n*dtMs/1000,number:n,parity:n%2,dtMs});
          videoEngine.present();
          const feedback=takeTrace().filter(c=>c[0]==="draw" && c[3].mode[0]===10).length;
          const canvas=document.createElement("canvas");
          canvas.width=240;canvas.height=135;
          const ctx=canvas.getContext("2d");
          ctx.drawImage(byId("gpu"),0,0,240,135);
          const pix=ctx.getImageData(0,0,240,135).data;
          const mean=pix.reduce((sum,v,i)=>sum+(i%4===3?0:v),0)/(240*135*3);
          // Factory scenes are stored as v3 and read through the v4 migration; modules
          // that may be modulated also list their (empty) entries.
          const expected=scene.migrate(row.payload),live=scene.serialize();
          for(const [id,m] of Object.entries(live.modules)) if(!expected.modules[id]?.modulation && !Object.keys(m.modulation??{}).length) delete m.modulation;
          return {gpu,row,expected,mean,feedback,format:videoEngine.historyFormat,screen:canvas.toDataURL(),live,
            message:byId("scene-dirty").textContent+byId("scene-notice").textContent};
        },i);
        if(!i) console.log(result.gpu,result.format);
        const {row,mean,feedback}=result;
        console.log(row.name,row.payload.route,row.payload.signal.profile,mean.toFixed(2),feedback);
        assert.equal(result.message,"");
        if(i) assert.deepEqual(result.live,result.expected);
        assert.ok(mean>0 && mean<255);
        if(row.name==="Fosfor i spirala") assert.equal(feedback,40);
        fs.mkdirSync("test-results",{recursive:true});
        fs.writeFileSync("test-results/factory-"+result.format+"-"+i+".png",Buffer.from(result.screen.split(",")[1],"base64"));
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
