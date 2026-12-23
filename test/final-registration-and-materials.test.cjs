const {test}=require('node:test'),assert=require('node:assert/strict'),{Engine}=require('../lib/engine.cjs'),{FakeCli,fixtureDb}=require('./fake-cli.cjs'),M=require('../lib/model.cjs');
async function fixture(preferences={}){const db=fixtureDb(),cli=new FakeCli({db,stock:{광석:100,천:100},autoComplete:false}),e=new Engine(cli,preferences,{db,delay:async()=>{await new Promise(r=>setImmediate(r));}});await e.connect();return {e,cli,db};}
const plan=n=>({kind:'cycle',planMode:true,facility:'시설',pattern:['A'],repeatCount:n});
test('one plan round ends on registration with unfinished goods and no collection',async()=>{const {e,cli}=await fixture();e.delay=async ms=>{assert.notEqual(ms,5000);await Promise.resolve();};await e.runImmediate(plan(1));assert.equal(e.terminal.type,'done');assert.equal(cli.works.length,1);assert.equal(cli.works[0].IsCompleted,false);assert.equal(cli.calls.some(c=>c.command==='complete_altering_work'),false);assert.equal(e.ledger.시설[0].owner,null);assert.deepEqual(e.terminal.results,[{name:'A',kind:'가공 등록',count:1}]);});
test('two plan rounds collect the first and stop after registering the second',async()=>{const {e,cli}=await fixture();e.delay=async ms=>{if(ms===5000)for(const w of cli.works)Object.assign(w,{State:'Completed',IsCompleted:true});await new Promise(r=>setImmediate(r));};await e.runImmediate(plan(2));const actions=cli.calls.filter(c=>['execute_altering','complete_altering_work'].includes(c.command));assert.deepEqual(actions.map(c=>c.command),['execute_altering','complete_altering_work','execute_altering']);assert.equal(cli.works.length,1);assert.equal(cli.works[0].IsCompleted,false);assert.equal(e.terminal.type,'done');});
test('resource processing leaves final registrations and proceeds to ordinary crafting',async()=>{const {e,cli}=await fixture();e.add({kind:'materials',name:'A',count:2});e.add({kind:'craft',name:'키트',count:1});await e.run();assert.equal(e.terminal.type,'done');assert.equal(cli.works.length,2);assert.equal(cli.calls.some(c=>c.command==='complete_altering_work'),false);assert.equal(cli.calls.filter(c=>c.command==='execute_crafting').length,1);});
test('built-in purchase materials and old selections do not block game-listed gathering',async()=>{
 const name='고기';
 const db=fixtureDb();
 assert.ok(require('../data/default-manual-materials.json').includes(name));
 db.crafts[0].ingredients[0]={name,required:2};
 db.gather.push({id:'gather:'+name,name,kind:'gather',path:['일상 채집']});
 const cli=new FakeCli({db,stock:{광석:100}});
 const e=new Engine(cli,{manualMaterialsEnabled:true,manualMaterials:[name,'광석']},{db});
 await e.connect();
 assert.equal(e.gatherables.has(name),true);
 assert.equal(e.gatherables.has('광석'),true);
 await e.runImmediate({kind:'craft',name:'키트',count:1});
 assert.ok(cli.calls.some(c=>c.command==='execute_gathering'&&c.body.displayName===name));
 assert.ok(cli.calls.some(c=>c.command==='execute_crafting'));
 assert.equal(e.persistent().manualMaterials,undefined);
 assert.equal(e.persistent().manualMaterialsEnabled,undefined);
});
test('a missing purchase material that cannot be gathered still prevents production',async()=>{
 const {e,cli,db}=await fixture();
 db.crafts[0].ingredients[0]={name:'고기',required:2};
 await e.runImmediate({kind:'craft',name:'키트',count:1});
 assert.equal(cli.calls.some(c=>c.command==='execute_gathering'),false);
 assert.equal(cli.calls.some(c=>c.command==='execute_crafting'),false);
});
test('automatic bandage recipe contains the supplied two ingredients',()=>{const r=M.catalog.crafts.find(r=>r.name==='상급 뛰어난 자동 붕대');assert.deepEqual(r.ingredients,[{name:'상급 뛰어난 붕대',required:5},{name:'분해된 장비 부품',required:100}]);});
