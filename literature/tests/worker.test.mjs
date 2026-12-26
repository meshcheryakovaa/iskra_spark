import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const request=(path,body,headers={})=>worker.fetch(new Request('https://example.test'+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)}),{ISKRA_TOKEN:'test-only'});
const rpc=async(method,params={})=>(await request('/mcp',{jsonrpc:'2.0',id:1,method,params})).json();
test('MCP discovery and capabilities',async()=>{
 assert.ok((await rpc('server/discover')).result.supportedVersions.includes('2026-07-28'));
 assert.equal((await rpc('initialize',{protocolVersion:'2025-11-25'})).result.protocolVersion,'2025-11-25');
 assert.deepEqual((await rpc('tools/list')).result.tools.map(t=>t.name),['import_publications','search_publications']);
});
test('Reject cross-origin requests, unsupported actions and invalid batches',async()=>{
 assert.equal((await request('/api',{op:'list'})).status,403);
 assert.equal((await request('/mcp',{},{Origin:'https://example.org'})).status,403);
 assert.equal((await request('/api',{op:'delete'},{'x-iskra-app':'1'})).status,400);
 for(const args of [[],Array(51).fill({title:'test'})])assert.equal((await rpc('tools/call',{name:'import_publications',arguments:{items:args}})).error.code,-32602);
});
test('Calls send only expected fields and preserve publication text',async t=>{
 const sent=[];
 t.mock.method(globalThis,'fetch',async(url,init)=>{
   assert.equal(init.headers['x-iskra-key'],'test-only');
   sent.push(JSON.parse(init.body));return Response.json({added:1,issues:[]});
 });
 const items=[{title:'Контроль',abstract:'Резюме',kind:'summary'}];
 const result=await rpc('tools/call',{name:'import_publications',arguments:{items,op:'edit'}});
 assert.equal(JSON.parse(result.result.content[0].text).added,1);
 await rpc('tools/call',{name:'search_publications',arguments:{missing:true,op:'edit'}});
 assert.deepEqual(sent,[{op:'import',items},{op:'list',limit:10,missing:true}]);
});
test('Pages handoff is a separate authenticated action',async t=>{
 const challenge='a'.repeat(64), headers={'X-Iskra-App':'1'};
 assert.equal((await request('/authorize',{challenge})).status,403);
 assert.equal((await request('/authorize',{challenge:'short'},headers)).status,400);
 assert.equal((await request('/api',{op:'authorize',challenge},headers)).status,400);
 t.mock.method(globalThis,'fetch',async(url,init)=>{
   assert.deepEqual(JSON.parse(init.body),{op:'authorize',challenge});
   return Response.json({code:'test'});
 });
 assert.deepEqual(await (await request('/authorize',{challenge},headers)).json(),{code:'test'});
});
