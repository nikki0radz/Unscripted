const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const bytes=Uint8Array.from([0,255,31,127,254,0,129]);
const clips=Array.from({length:11},(_,i)=>({id:'clip-'+i,mime:'audio/webm;codecs=opus',duration:120000,transcript:'Saved transcript '+i,transcriptionComplete:true}));
const original={id:'existing-entry',title:'My voice note',summary:'Summary for the entire entry',createdAt:'2026-11-30T12:00:00Z',updatedAt:'2026-11-30T13:00:00Z',tags:['Family'],parts:[{id:'other-part',type:'note',createdAt:'2026-11-30T11:00:00Z',text:'Do not export me'},{id:'voice',type:'recording',createdAt:'2026-11-30T12:00:00Z',summary:'This recording only',bulletPoints:['Original detail'],clips}]};
const fixture={entries:[original],audio:new Map(clips.map(c=>[c.id,new Blob([bytes],{type:c.mime})])),saved:[],restores:[],toast:''};
const before=JSON.stringify(original),elements=new Map(),storage=new Map([['unscripted-personal-profile','Newer Android profile'],['unscripted-reflection-profile','Newer Android context']]);
class Reader{readAsDataURL(blob){blob.arrayBuffer().then(a=>{this.result='data:'+blob.type+';base64,'+Buffer.from(a).toString('base64');this.onload();});}}
const context={console,crypto:globalThis.crypto,Blob,FileReader:Reader,atob,Uint8Array,Date,Map,Set,Promise,Event,fixture,setTimeout,clearTimeout,document:{getElementById:id=>{if(!elements.has(id))elements.set(id,{value:''});return elements.get(id);}},navigator:{},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},sessionStorage:{getItem:()=>null},window:{dispatchEvent(){},UnscriptedConfirm:async()=>true,UnscriptedNative:{exportBackup:(text,name)=>fixture.saved.push({text,name})}}};
let source=fs.readFileSync('app.js','utf8');
source=source.replace('  const getAudio = (id) => transaction("audio", "readonly", (s) => s.get(id)).then((row) => row?.blob);','  const getAudio = async id => fixture.audio.get(id);');
source=source.replace('  init();',`  state.entries=fixture.entries;refreshEntries=async()=>{};switchView=()=>{};showToast=text=>fixture.toast=text;window.UnscriptedDiary.restore=async(entries,audios)=>fixture.restores.push({entries,audios});globalThis.testTransfer={exportRecording,importBackup,setBusy:value=>state.processing=value?new Set(['busy']):new Set()};`);
vm.runInNewContext(source,context);
(async()=>{
 const T=context.testTransfer;
 assert.equal(await T.exportRecording(original.id,'voice'),true,fixture.toast);
 const file=fixture.saved[0],data=JSON.parse(file.text);
 assert.equal(data.version,1);assert.equal(data.entries.length,1);assert.equal(data.entries[0].parts.length,1);
 assert.equal(data.entries[0].summary,'This recording only','do not misattribute a multi-recording entry summary');
 assert.equal(data.entries[0].createdAt,original.parts[1].createdAt);
 assert.equal(data.entries[0].parts[0].clips.reduce((sum,c)=>sum+c.duration,0),22*60000,'include every clip of the 22-minute recording');
 assert.equal(data.audios.length,11);assert(!('profiles' in data));assert(!('profile' in data));
 const oldIds=new Set([original.id,...original.parts.map(p=>p.id),...clips.map(c=>c.id)]);
 const newIds=[data.entries[0].id,data.entries[0].parts[0].id,...data.audios.map(a=>a.id)];
 assert(newIds.every(id=>!oldIds.has(id)));assert.equal(new Set(newIds).size,newIds.length);
 assert.equal(JSON.stringify(original),before,'export never changes the source diary');
 // Exercise the installed app's existing v1 import path, including audio decoding.
 await T.importBackup({text:async()=>file.text});assert.equal(fixture.restores.length,1,fixture.toast);
 const restored=fixture.restores[0];
 for(let i=0;i<11;i++){
  assert.equal(restored.entries[0].parts[0].clips[i].id,restored.audios[i].id);
  assert.equal(restored.entries[0].parts[0].clips[i].transcript,clips[i].transcript);
  assert.equal(restored.audios[i].blob.type,clips[i].mime);
  assert.deepEqual(new Uint8Array(await restored.audios[i].blob.arrayBuffer()),bytes);
 }
 assert.equal(storage.get('unscripted-personal-profile'),'Newer Android profile');assert.equal(storage.get('unscripted-reflection-profile'),'Newer Android context');
 // The importer uses put by ID: even an entry copied during the earlier full
 // migration, and its recordings, cannot collide with the exported copy.
 const existing=new Map([[original.id,JSON.parse(before)],['new-android-entry',{id:'new-android-entry',text:'Newer recording'}]]);
 const existingBefore=JSON.stringify([...existing]);
 for(const entry of restored.entries)existing.set(entry.id,entry);
 assert.equal(existing.size,3);assert.equal(JSON.stringify([...existing].slice(0,2)),existingBefore);
 // The standalone transfer page works before the old web app is redeployed.
 const helper=fs.readFileSync('transfer-recording.html','utf8').match(/function recordingTransfer[\s\S]*?(?=  const input=)/)[0];
 vm.runInNewContext(helper+';globalThis.makeTransfer=recordingTransfer;',context);
 const full={app:'unscripted',version:1,entries:[original,{id:'other-entry',parts:[]}],audios:clips.map(c=>({id:c.id,content:'data:'+c.mime+';base64,'+Buffer.from(bytes).toString('base64')})),profiles:{'unscripted-personal-profile':'Old profile'}};
 const selected=context.makeTransfer(full,original.id,'voice');
 assert.equal(selected.entries.length,1);assert.equal(selected.audios.length,11);assert(!('profiles' in selected));
 assert.equal(selected.entries[0].parts[0].clips.reduce((sum,c)=>sum+c.duration,0),22*60000);
 assert(selected.audios.every(a=>!oldIds.has(a.id)));
 assert.throws(()=>context.makeTransfer({...full,audios:full.audios.slice(0,10)},original.id,'voice'),/missing/);
 await T.importBackup({text:async()=>JSON.stringify(selected)});assert.equal(fixture.restores.length,2,fixture.toast);
 for(const row of fixture.restores[1].audios)assert.deepEqual(new Uint8Array(await row.blob.arrayBuffer()),bytes);
 fixture.audio.delete('clip-10');assert.equal(await T.exportRecording(original.id,'voice'),false);assert.equal(fixture.saved.length,1,'a missing final clip must never produce an incomplete file');
 T.setBusy(true);assert.equal(await T.exportRecording(original.id,'voice'),false);assert.equal(fixture.saved.length,1);
 console.log('Passed: isolated 22-minute recording transfer, every original audio byte/transcript/date, compatible v1 import, fresh IDs, unchanged newer notes/settings, missing clip rejection and busy guard.');
})().catch(error=>{console.error(error);process.exitCode=1;});
