import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../functions/dashboard-model.js';
const M=globalThis.EVLTDashboardModel;
test('Simple exposes exactly the six agreed existing primary routes and safety checks',()=>{
 const c=M.preset('simple');assert.deepEqual(Object.keys(c.modules).filter(k=>c.modules[k]),['dashboard','calendar','volunteers','actions','maintenance','documents']);
 for(const k of ['trackWalk','testRun','upcomingEvents','outstandingTasks'])assert.equal(c.widgets[k],true);
});
test('Full enables every discovered route and widget; malformed config safely falls back',()=>{
 for(const c of [M.preset('full'),M.normal(null),M.normal({version:999})]){assert.ok(Object.values(c.modules).every(Boolean));assert.ok(Object.values(c.widgets).every(Boolean));}
});
test('Custom independently controls widgets and modules, Home is essential, preset tampering rejected',()=>{
 const c=M.preset('simple');c.mode='custom';c.widgets.testRun=false;c.modules.events=true;assert.equal(M.validate(c).widgets.trackWalk,true);assert.equal(M.validate(c).modules.events,true);
 c.modules.dashboard=false;assert.throws(()=>M.validate(c));c.modules.dashboard=true;c.mode='simple';assert.throws(()=>M.validate(c));
});
test('Registry matches all existing pages and widget sections',()=>{
 const source=fs.readFileSync('app.js','utf8');const pages=source.slice(source.indexOf('const ALL_PAGES ='),source.indexOf('const DASHBOARD_WIDGETS ='));
 const keys=[...pages.matchAll(/key: '([^']+)'/g)].map(m=>m[1]);assert.deepEqual(M.modules,[...keys,'help']);
 for(const match of source.matchAll(/data-dashboard-widget="([^"]+)"/g))if(!match[1].includes('$'))assert.ok(M.widgets.includes(match[1]));
});
test('Module flags constrain administrators and regular accounts without granting permission',()=>{
 const source=fs.readFileSync('app.js','utf8');const fn=source.match(/function userHasAccess\(pageKey\) \{[\s\S]*?\n      \}/)[0];
 const context=vm.createContext({EVLTDashboardModel:M,window:{addEventListener(){}},currentUser:{isSystemAdmin:true},document:{}});
 vm.runInContext(fs.readFileSync('dashboard-configuration.js','utf8')+'\n'+fn,context);
 vm.runInContext("evltDashboardState={config:EVLTDashboardModel.preset('simple')}",context);
 assert.equal(vm.runInContext("userHasAccess('events')",context),false);assert.equal(vm.runInContext("userHasAccess('settings')",context),true);
 vm.runInContext("currentUser={grantedPages:{calendar:true},volData:{}}",context);
 assert.equal(vm.runInContext("userHasAccess('calendar')",context),true);assert.equal(vm.runInContext("userHasAccess('documents')",context),false);
});
test('Configuration has no client write grants and history is admin-only',()=>{
 const rules=JSON.parse(fs.readFileSync('database.rules.json','utf8')).rules;
 assert.equal(rules['.write'],false);assert.equal(rules.EVLT_DASHBOARD_CONFIGURATION['.write'],false);
 assert.match(rules.EVLT_DASHBOARD_CONFIGURATION.history['.read'],/EVLT_SYSTEM_ADMIN_UIDS/);
 assert.ok(!rules.EVLT_DASHBOARD_CONFIGURATION.history['.read'].includes('approved'));
});
test('Save handler enforces verified admin, atomic history, and stale draft rejection',async()=>{
 const src=fs.readFileSync('functions/index.js','utf8').split('export const saveDashboardConfiguration=')[1];
 let state=null;
 const context=vm.createContext({globalThis:{EVLTDashboardModel:M},Date,Number,onCall:(_,fn)=>fn,HttpsError:class extends Error{constructor(code,message){super(message);this.code=code;}},getDatabase:()=>({ref:path=>({get:async()=>({val:()=>path.endsWith('/admin')}),child:()=>({push:()=>({key:'history-key'})}),on:()=>{},off:()=>{},once:async()=>({val:()=>state}),transaction:async fn=>{const next=fn(state);if(next===undefined)return {committed:false};state=next;return {committed:true,snapshot:{child:()=>({val:()=>state.current})}};}})})});
 const save=vm.runInContext('('+src.replace(/;\s*$/,'')+')',context);
 await assert.rejects(()=>save({}),e=>e.code==='unauthenticated');
 await assert.rejects(()=>save({auth:{uid:'ordinary',token:{email_verified:true}}}),e=>e.code==='permission-denied');
 const req={auth:{uid:'admin',token:{email_verified:true,email:'admin@example.test'}},data:{expectedRevision:0,config:M.preset('simple')}};
 const result=await save(req);assert.equal(result.current.revision,1);assert.equal(state.history['history-key'].uid,'admin');assert.equal(state.history['history-key'].previous.mode,'full');assert.equal(state.history['history-key'].next.mode,'simple');
 await assert.rejects(()=>save(req),e=>e.code==='aborted');assert.equal(state.current.revision,1);
});
test('Configuration save bypasses messaging, sends verified auth, and keeps drafts on failure',async()=>{
 const calls=[],notices=[];
 const context=vm.createContext({EVLTDashboardModel:M,window:{addEventListener(){}},currentUser:{isSystemAdmin:true},document:{getElementById:()=>null},navigator:{onLine:true},auth:{currentUser:{getIdToken:async()=>'test-id-token'}},firebaseConfig:{projectId:'test-project'},firebase:{app(){throw new Error('Messaging-dependent SDK must not be called');}},structuredClone,confirm:()=>true,evltToast:(m)=>notices.push(m),renderSidebar:()=>{},fetch:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({result:{saved:true,current:{config:M.preset('simple'),revision:1}}})};}});
 vm.runInContext(fs.readFileSync('dashboard-configuration.js','utf8'),context);
 vm.runInContext("evltDashboardDraft=EVLTDashboardModel.preset('simple')",context);
 await vm.runInContext('evltDashboardSave()',context);
 assert.equal(calls.length,1);assert.equal(calls[0].options.headers.Authorization,'Bearer test-id-token');assert.equal(JSON.parse(calls[0].options.body).data.config.mode,'simple');assert.match(calls[0].url,/saveDashboardConfiguration$/);assert.equal(vm.runInContext('evltDashboardDraft',context),null);
 context.fetch=async()=>({ok:false,json:async()=>({error:{message:'Another administrator changed the configuration.'}})});
 vm.runInContext("evltDashboardDraft=EVLTDashboardModel.preset('full')",context);
 await vm.runInContext('evltDashboardSave()',context);assert.equal(vm.runInContext('evltDashboardDraft.mode',context),'full');assert.match(notices.at(-1),/Another administrator/);
 context.navigator.onLine=false;await vm.runInContext('evltDashboardSave()',context);assert.match(notices.at(-1),/offline/);assert.equal(vm.runInContext('evltDashboardDraft.mode',context),'full');
});
