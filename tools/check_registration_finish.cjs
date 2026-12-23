const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{connect,port,delay}=require('./check_ui.cjs');
(async()=>{const folder=path.resolve(process.argv[2]),fixture=path.resolve(process.argv[3]),debug=await port(),child=spawn(path.join(folder,'MobiNote.exe'),[],{cwd:folder,windowsHide:true,stdio:'ignore',env:{...process.env,MOBINOTE_DEBUG_PORT:String(debug)}});let c;
try{c=await connect(debug);for(let i=0;i<100;i++){if(await c.js(`typeof state!=='undefined'&&!!state&&!!db`))break;await delay(100);}const invoke=(cmd,...args)=>c.js(`window.mobi.call(${JSON.stringify(cmd)},...${JSON.stringify(args)})`);
const boot=await invoke('bootstrap');assert.equal(boot.appInfo.version,require('../app-info.json').version);
assert.equal(boot.state.preferences.retryInterrupted,true);assert.equal(boot.catalog.directPurchaseMaterials.length,133);
await c.js(`$('settings-open').click();$('retry-interrupted').click();$('apply-settings').click()`);
for(let i=0;i<30;i++){if(await c.js(`!$('settings').open`))break;await delay(100);}
assert.equal(await c.js(`$('settings').open`),false);
const {state:{preferences:prefs,gatherables}}=await invoke('bootstrap');
assert.equal(prefs.retryInterrupted,false);assert.ok(gatherables.includes('광석'));
const saved=JSON.parse(fs.readFileSync(path.join(folder,'data','settings.json'),'utf8'));assert.equal(saved.retryInterrupted,false);assert.ok(!('manualMaterials' in saved));
await invoke('settings',{...prefs,limit:95,cycleMinutes:120,cliPath:path.join(fixture,'MabinogiMobile_CLI.exe')});await invoke('connect');const recipe=await c.js(`db.materials[0]`);
await invoke('add',{kind:'cycle',planMode:true,facility:recipe.facility,pattern:[recipe.id],repeatCount:2});await invoke('add',{kind:'craft',name:'캠프파이어 키트',count:1});await invoke('run');let state;
for(let i=0;i<600;i++){state=(await invoke('bootstrap')).state;if(!state.running)break;await delay(100);}assert.equal(state.terminal.type,'done',JSON.stringify(state.terminal));assert.equal(state.queue[0].finalRegistration,true);assert.equal(state.queue[0].received,1);assert.equal(state.queue[0].completed,2);assert.equal(state.queue[1].completed,1);
const game=JSON.parse(fs.readFileSync(path.join(fixture,'fake-state.json'),'utf8'));assert.equal(game.works.length,1);assert.equal(game.works[0].DisplayName,recipe.name);
const recipeFix=await c.js(`db.crafts.find(r=>r.name==='상급 뛰어난 자동 붕대').ingredients`);assert.deepEqual(recipeFix,[{name:'상급 뛰어난 붕대',required:5},{name:'분해된 장비 부품',required:100}]);
console.log(JSON.stringify({version:boot.appInfo.version,defaultRetryOn:'PASS',savedOffPreserved:'PASS',searchableManualMaterials:'PASS',settingPersists:'PASS',finalRegistrationThenNextTask:'PASS',lastWorkStillAtFacility:game.works.length,bandageIngredients:'PASS',realGameCommands:0}));await c.js(`setTimeout(()=>window.mobi.call('close-app'),50);true`);await delay(300);
}finally{c?.ws.close();if(child.exitCode===null)child.kill();}})().catch(e=>{console.error(e.stack);process.exitCode=1;});
