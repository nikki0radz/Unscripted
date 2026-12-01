const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const elements=new Map();const element=id=>{if(!elements.has(id))elements.set(id,{hidden:true,textContent:"",disabled:false,classList:{toggle(){}}});return elements.get(id);};
const entries=new Map(),audios=new Map();
const db={transaction(names,mode){const staged=[],requests=[];let aborted=false;const tx={abort(){aborted=true;},error:null,objectStore(name){const data=name==="entries"?entries:audios;return{get(id){const req={result:structuredClone(data.get(id))};requests.push(req);return req},put(row){staged.push(()=>data.set(row.id,structuredClone(row)));return{}},delete(id){staged.push(()=>data.delete(id));return{}},getAll(){return{result:structuredClone([...data.values()])}}}}};setImmediate(()=>{for(const req of requests)req.onsuccess?.();if(aborted){tx.onabort?.();return;}for(const fn of staged)fn();tx.oncomplete?.();});return tx;}};
let stopTask=null;
class Recorder{static isTypeSupported(){return true}constructor(){this.state="inactive";this.mimeType="audio/webm"}start(){this.state="recording"}stop(){this.state="inactive";this.ondataavailable?.({data:new Blob(["new audio"],{type:"audio/webm"})});stopTask=this.onstop?.();}}
const context={console,crypto:globalThis.crypto,Blob,Date,Map,Set,structuredClone,Promise,Event,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},MediaRecorder:Recorder,
document:{getElementById:element},navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})}},
localStorage:{getItem:()=>null},sessionStorage:{getItem:()=>null},
window:{MediaRecorder:Recorder,indexedDB:{},dispatchEvent(){}}};
let source=fs.readFileSync("app.js","utf8");
source=source.replace("  init();", '  state.db = globalThis.fixtureDb; showToast=message=>{globalThis.lastToast=message};openEntry=id=>{state.selected=id};switchView=view=>{state.view=view};activeAI=()=>false;globalThis.testRecording={state,startRecording,stopRecording,togglePause,startClip,flushClip,cancelRecording,updateRecorderUI,saveInterview,savePerspective,searchMatches,chooseAskSources,allClips};');
context.fixtureDb=db;
vm.runInNewContext(source,context);
const T=context.testRecording;
(async()=>{
 const old={id:"entry",title:"Earlier entry",createdAt:new Date().toISOString(),parts:[{id:"old-part",type:"recording",clips:[{id:"old-clip"}]}]};
 entries.set(old.id,old);audios.set("old-clip",{id:"old-clip",blob:new Blob(["old"])});
 T.state.entries=structuredClone([...entries.values()]);
 await T.startRecording("entry");const rec=T.state.recording;
 assert.match(element("recordTimer").textContent,/^00:00$/);
 rec.clipStarted=0;T.updateRecorderUI();assert.equal(element("recordTimer").textContent,"00:00","uninitialised timer must never show epoch time");
 rec.clipStarted=Date.now();T.flushClip(rec);await stopTask;
 assert.equal(audios.size,2,"autosaved clip exists");
 T.cancelRecording();await stopTask;
 assert.equal(entries.get("entry").parts.length,1,"earlier part stays");
 assert.equal(audios.size,1,"cancel deletes autosaved current clip");
 assert(audios.has("old-clip"));assert.equal(T.state.recording,null);
 T.state.entries=structuredClone([...entries.values()]);
 await T.startRecording(null);const newId=T.state.recording.entryId;
 T.cancelRecording();await stopTask;
 assert(!entries.has(newId),"cancel removes a new empty entry");
 // Cancel while an autosave is waiting for IndexedDB.
 T.state.entries=structuredClone([...entries.values()]);
 await T.startRecording("entry");const race=T.state.recording;T.flushClip(race);
 T.cancelRecording();await stopTask;
 assert.equal(audios.size,1);assert.equal(entries.get("entry").parts.length,1);
 T.state.view="settings";
 const answers=[{id:"q1",createdAt:new Date().toISOString(),question:"What matters?",answer:"Being fair",skipped:false,sourceIds:["entry"]},{id:"q2",question:"What next?",answer:"",skipped:true}];
 const interviewId=await T.saveInterview({goal:"Confidence",answers,complete:false},null);assert.equal(entries.get(interviewId).kind,"interview");assert.match(entries.get(interviewId).parts[0].text,/Being fair/);assert.equal(entries.get(interviewId).parts.length,1,"skipped questions are omitted");
 await T.saveInterview({goal:"Confidence",answers:[{...answers[0],answer:"Being honest"}],complete:true},interviewId);assert.equal(entries.get(interviewId).interview.complete,true);assert.equal(entries.get(interviewId).parts.length,1);assert.match(entries.get(interviewId).parts[0].text,/Being honest/);
 assert.equal(await T.saveInterview({goal:"Random",answers:[{question:"Q?",answer:"",skipped:true}],complete:false},null),null);
 T.state.selected=null;
 await T.savePerspective("entry",{parentQuestionId:"q1",question:"What else could be true?",answer:"I feel more confident now",sourceIds:[],audio:[{blob:new Blob(["reflection voice"],{type:"audio/webm"}),duration:42000}]});
 const reflected=entries.get("entry"),part=reflected.parts.at(-1);assert.equal(part.reflectionAnswer,true);assert.equal(part.parentQuestionId,"q1","added thought remains linked to its original question");assert.equal(part.type,"note");assert(T.searchMatches(reflected,"more confident"));assert(T.chooseAskSources("confident").sources.some(x=>x.text.includes("more confident")));assert(T.allClips(reflected).some(x=>x.id===part.clips[0].id));assert(audios.has(part.clips[0].id));
 const count=audios.size;await assert.rejects(T.savePerspective("missing",{question:"Question?",answer:"Answer",audio:[{blob:new Blob(["discard"]),duration:10}]}));assert.equal(audios.size,count,"missing entry never leaves orphan audio");
 await assert.rejects(T.savePerspective("entry",{question:"Question?",answer:"",audio:[]}));
 // A single finish action stops capture and saves, including paused/in-flight clips.
 T.state.entries=structuredClone([...entries.values()]);await T.startRecording("entry");
 const active=T.state.recording,activePart=active.partId;
 T.stopRecording();T.stopRecording();assert.equal(active.recorder.state,"inactive","first action stops the microphone recorder immediately");assert(active.closing);assert.equal(element("finishRecording").disabled,true);assert.equal(element("finishRecording").textContent,"Saving…");
 await stopTask;assert.equal(T.state.recording,null);assert.equal(entries.get("entry").parts.find(p=>p.id===activePart).clips.length,1,"double tap saves one clip");
 await T.startRecording("entry");const paused=T.state.recording,pausedPart=paused.partId;
 assert.equal(element("finishRecording").textContent,"Finish & save");assert.equal(element("finishRecording").disabled,false);
 T.togglePause();await stopTask;assert(paused.paused);const savedClips=entries.get("entry").parts.find(p=>p.id===pausedPart).clips.length;
 T.stopRecording();await new Promise(resolve=>setImmediate(resolve));assert.equal(T.state.recording,null);assert.equal(entries.get("entry").parts.find(p=>p.id===pausedPart).clips.length,savedClips,"finishing while paused does not add a clip");
 await T.startRecording("entry");const saving=T.state.recording;T.flushClip(saving);T.stopRecording();await stopTask;assert.equal(T.state.recording,null,"finish during autosave waits for that clip and never restarts capture");
 // The Android path waits for native startup and acknowledges its final saved clip.
 let finishCalls=0,releaseStart,releaseFinish,failFinish=false;
 context.window.UnscriptedNative={status:()=>({totalMs:22000}),finish:()=>{finishCalls++;return failFinish?Promise.reject(Error("Still saving audio")):new Promise(resolve=>releaseFinish=resolve)}};
 const native={native:true,entryId:"entry",partId:"native",stream:{getTracks:()=>[]},recorder:{state:"recording"},totalMs:22000,nativeStarting:new Promise(resolve=>releaseStart=resolve)};
 T.state.recording=native;T.stopRecording();T.stopRecording();assert(native.closing);assert.equal(finishCalls,0,"wait for an in-flight native start");releaseStart();await new Promise(resolve=>setImmediate(resolve));assert.equal(finishCalls,1);assert.equal(T.state.recording,native,"keep recorder visible until native audio is saved");releaseFinish();await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));assert.equal(T.state.recording,null);
 failFinish=true;T.state.recording={...native,closing:false,finishing:false,nativeStarting:Promise.resolve()};T.stopRecording();await new Promise(resolve=>setImmediate(resolve));assert.equal(T.state.recording.closing,false);assert.equal(element("finishRecording").disabled,false,"failed native save can be retried");assert.match(context.lastToast,/Still saving audio/);
 failFinish=false;T.stopRecording();await new Promise(resolve=>setImmediate(resolve));releaseFinish();await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));assert.equal(T.state.recording,null);
 const html=fs.readFileSync("index.html","utf8");assert(!html.includes('id="finishRecordingConfirmation"'));assert(!html.includes('id="confirmFinishRecording"'));assert(source.includes('$("finishRecording").onclick=stopRecording'));
 console.log("Passed: one-tap active/paused/auto-saving browser and native finish, duplicate-tap protection, native save retry, initial timer and cancellation preserving older recordings.");
})().catch(e=>{console.error(e);process.exit(1)});
