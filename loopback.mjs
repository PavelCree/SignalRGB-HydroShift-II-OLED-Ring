import http from 'node:http';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const path = String.raw`\\?\usb#vid_1cbe&pid_a068#synthetic#{test}`;
const calls=[];
const server=http.createServer(async (req,res)=>{
 let body=''; for await (const chunk of req) body+=chunk;
 calls.push([req.method,req.url,body]);
 res.setHeader("Content-Type","application/json");
 res.end(req.url==='/?action=SyncControllerList'?JSON.stringify({[path]:17104896}):"1");
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
try {
 const js=fs.readFileSync("HydroShiftRing.js","utf8").replace("127.0.0.1:11021","127.0.0.1:"+server.address().port);
 assert.ok(!js.includes('127.0.0.1:11021'));
 const p=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
 const logs=[];
 let sample=[0,0,255];
 globalThis.device={log:s=>logs.push(s),color:()=>sample};
 globalThis.XMLHttpRequest=class {
  open(method,url) {this.method=method;this.url=url}
  setRequestHeader(k,v){this.headers={[k]:v}}
  async send(body){
    const res=await fetch(this.url,{method:this.method,headers:this.headers,body});
    this.status=res.status;this.responseText=await res.text();this.readyState=4;this.onreadystatechange();
  }
 };
 globalThis.RingMode='Canvas';
 globalThis.CanvasFPS=20;
 globalThis.PaletteTiming='Live';
 assert.equal(p.Version(),'2.4.0');
 p.Initialize();p.Render();
 for(let i=0;i<100 && logs.length<2;i++) await new Promise(r=>setTimeout(r,10));
 assert.equal(calls.length,2);
 assert.deepEqual(calls[0],['POST','/?action=SyncControllerList','']);
 assert.equal(calls[1][0],'POST');
 assert.equal(calls[1][1],'/?action=Device&devicePath='+encodeURIComponent(Buffer.from(path).toString('base64'))+'&type=SetLightingEffectSetting');
 const expected = {
   IgnoreApply: false, Mode: 2, Setting: {
     Colors: [{ColorContext:null,A:255,R:0,G:0,B:255,ScA:1,ScR:0,ScG:0,ScB:1}],
     Brightness:100,Speed:null,IsReverseDirection:null
   }
 };

 assert.deepEqual(JSON.parse(calls[1][2]),expected);
 assert.match(logs[1],/Lighting HTTP 200/);
 for (const [index, color] of [[255,0,0],[0,255,0]].entries()) {
   await new Promise(r=>setTimeout(r,550));
   sample=color;
   p.Render();
   for(let i=0;i<100 && logs.length<3+index;i++) await new Promise(r=>setTimeout(r,10));
   assert.equal(calls.length,3+index);
   const {R,G,B}=JSON.parse(calls.at(-1)[2]).Setting.Colors[0];
   assert.deepEqual([R,G,B],color);
   assert.match(logs.at(-1),/Lighting HTTP 200/);
 }
 // Exercise the captured palette modes over real loopback requests.
 async function changeMode(mode) {
   const count = calls.length;
   await new Promise(r=>setTimeout(r,550));
   globalThis.RingMode = mode;
   p.Render();
   for(let i=0;i<100 && !logs.some(s=>s.startsWith(mode+" "));i++) {
     await new Promise(r=>setTimeout(r,10));
   }
   assert.equal(calls.length,count+2);
   assert.equal(calls.at(-1)[1],calls[1][1]);
   return JSON.parse(calls.at(-1)[2]);
 }
 const rgb = payload => payload.Setting.Colors.map(c=>[c.R,c.G,c.B]);
 const trial = await changeMode("Test Wave once");
 assert.equal(trial.Mode,1);
 assert.equal(trial.Setting.IsReverseDirection,false);
 assert.equal(trial.Setting.Speed,75);
 assert.deepEqual(rgb(trial),[[255,0,0],[0,255,0],[0,0,255],[255,255,0],[0,255,255],[255,0,255]]);
 globalThis.device.color=(x,y)=>[x,y,128];
 const palettes = [
   ["Wave",1,6,false],
   ["Paint",5,6,null],
   ["Tide",7,6,null],
   ["Runway",6,2,null],
   ["Blow Up",8,6,null],
   ["Meteor",9,6,false],
   ["Snooker",10,6,null],
   ["Mixing",11,2,null],
   ["Ping Pong",12,6,null],
   ["River",15,2,false],
   ["Hourglass",16,4,null],
   ["Electric Current",17,4,null],
 ];
 const positions=p.LedPositions();
 for(const [name,id,count,reverse] of palettes) {
   const payload = await changeMode("Canvas "+name);
   assert.equal(payload.Mode,id);
   assert.equal(payload.Setting.Brightness,100);
   assert.equal(payload.Setting.Speed,75);
   assert.equal(payload.Setting.IsReverseDirection,reverse);
   const indices=Array.from({length:count},(_,i)=>Math.round(i*6/count));
   assert.deepEqual(rgb(payload),indices.map(index=>[...positions[index],128]));
 }
 // Generated palettes must preserve a saturated input, while black must stay black.
 globalThis.device.color=()=>sample;
 for(const [name,id,reverse] of [["Prism Wave",1,false],["Aurora Tide",7,null]]) {
   sample=[255,0,0];
   const payload = await changeMode(name);
   const colors = rgb(payload);
   assert.equal(payload.Mode,id);
   assert.equal(payload.Setting.Speed,75);
   assert.equal(payload.Setting.IsReverseDirection,reverse);
   assert.equal(colors.length,6);
   assert.ok(colors.some(color=>color.join(',')==='255,0,0'),name+' must include the input red');
   assert.ok(new Set(colors.map(color=>color.join(','))).size>1,name+' must generate distinct colors');

   const count=calls.length;
   sample=[0,0,0];
   await new Promise(r=>setTimeout(r,100));
   p.Render();
   for(let i=0;i<100 && calls.length<count+1;i++) await new Promise(r=>setTimeout(r,10));
   assert.equal(calls.length,count+1,name+' must allow a rapid re-render at 20 FPS');
   assert.deepEqual(rgb(JSON.parse(calls.at(-1)[2])),Array(6).fill([0,0,0]));
 }
 console.log('PASS loopback discovery, Static, Wave test, 12 Canvas and two generated palettes, 20 FPS re-render');
}finally{server.close()}
