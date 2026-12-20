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
 let responses=0;
 let sample=[0,0,255];
 globalThis.device={log:s=>logs.push(s),color:()=>sample};
 globalThis.XMLHttpRequest=class {
  open(method,url) {this.method=method;this.url=url}
  setRequestHeader(k,v){this.headers={[k]:v}}
  async send(body){
    const res=await fetch(this.url,{method:this.method,headers:this.headers,body});
    this.status=res.status;this.responseText=await res.text();this.readyState=4;this.onreadystatechange();
    responses++;
  }
 };
 globalThis.RingMode='Canvas';
 globalThis.CanvasFPS=20;
 globalThis.PaletteTiming='Live';
 assert.equal(p.Version(),'2.6.1');
 async function waitForResponses(expected) {
   for(let i=0;i<100 && responses<expected;i++) await new Promise(r=>setTimeout(r,10));
   assert.equal(responses,expected);
 }
 p.Initialize();p.Render();
 await waitForResponses(2);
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
 globalThis.CanvasRefresh=1;
 await new Promise(r=>setTimeout(r,1050));
 p.Render();
 await waitForResponses(3);
 assert.deepEqual(calls[2],calls[1], "resend the exact solid-blue request");
 for (const color of [[255,0,0],[0,255,0]]) {
   await new Promise(r=>setTimeout(r,550));
   sample=color;
   const count=calls.length;
   const completed=responses;
   p.Render();
   await waitForResponses(completed+1);
   assert.equal(calls.length,count+1);
   const {R,G,B}=JSON.parse(calls.at(-1)[2]).Setting.Colors[0];
   assert.deepEqual([R,G,B],color);
 }
 // Exercise the captured palette modes over real loopback requests.
 async function changeMode(mode) {
   const count = calls.length;
   const completed=responses;
   await new Promise(r=>setTimeout(r,100));
   globalThis.RingMode = mode;
   p.Render();
   await waitForResponses(completed+2);
   assert.equal(calls.length,count+2);
   assert.equal(calls.at(-1)[1],calls[1][1]);
   assert.ok(logs.some(s=>s.startsWith(mode+" ") && /Lighting HTTP 200/.test(s)));
   return JSON.parse(calls.at(-1)[2]);
 }
 const rgb = payload => payload.Setting.Colors.map(c=>[c.R,c.G,c.B]);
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
 const captured=[[255,0,0],[0,255,0],[0,0,255],[255,255,0],[0,255,255],[255,0,255]];
 const capturedByPoint=new Map(positions.map((point,index)=>[point.join(','),captured[index]]));
 globalThis.device.color=(x,y)=>capturedByPoint.get([x,y].join(','));
 for(const [name,id,count,reverse] of palettes) {
   const payload = await changeMode("Canvas "+name);
   assert.equal(payload.Mode,id);
   assert.equal(payload.Setting.Brightness,100);
   assert.equal(payload.Setting.Speed,75);
   assert.equal(payload.Setting.IsReverseDirection,reverse);
   const indices=Array.from({length:count},(_,i)=>Math.round(i*6/count));
   assert.deepEqual(rgb(payload),indices.map(index=>captured[index]));
 }
 const beforeRefresh=calls.length;
 await new Promise(r=>setTimeout(r,1050));
 p.Render();
 await new Promise(r=>setTimeout(r,100));
 assert.equal(calls.length,beforeRefresh,"keep the active animation running");
 const breathing=await changeMode("Canvas Breathing");
 assert.equal(breathing.Mode,3);
 assert.equal(breathing.Setting.Brightness,100);
 assert.equal(breathing.Setting.Speed,75);
 assert.equal(breathing.Setting.IsReverseDirection,null);
 assert.deepEqual(rgb(breathing),[captured[0]]);

 const nativeModes = [
   ["Native Rainbow",0,false],
   ["Native Rainbow Morph",4,null],
   ["Native Bullet Stack",13,false],
   ["Native Twinkle",14,null],
   ["Native Rainbow Wave",18,false],
 ];
 for(const [name,id,reverse] of nativeModes) {
   const payload=await changeMode(name);
   assert.equal(payload.Mode,id);
   assert.equal(payload.Setting.Colors,null);
   assert.equal(payload.Setting.Brightness,100);
   assert.equal(payload.Setting.Speed,75);
   assert.equal(payload.Setting.IsReverseDirection,reverse);
 }
 // Native animations should accept a speed-only update without discovery.
 const beforeSpeed = calls.length;
 globalThis.EffectSpeed = '50';
 await new Promise(r=>setTimeout(r,100));
 p.Render();
 await waitForResponses(beforeSpeed+1);
 assert.equal(calls.length,beforeSpeed+1);
 const changed=JSON.parse(calls.at(-1)[2]);
 assert.equal(changed.Mode,18);
 assert.equal(changed.Setting.Speed,50);
 assert.equal(changed.Setting.Colors,null);
 globalThis.EffectSpeed = '75';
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
   const completed=responses;
   sample=[0,0,0];
   await new Promise(r=>setTimeout(r,100));
   p.Render();
   await waitForResponses(completed+1);
   assert.equal(calls.length,count+1,name+' must allow a rapid re-render at 20 FPS');
   assert.deepEqual(rgb(JSON.parse(calls.at(-1)[2])),Array(6).fill([0,0,0]));
 }
 console.log('PASS loopback discovery, Static, 12 Canvas, Breathing, native and generated palettes, 20 FPS re-render');
}finally{server.close()}
