import {createServer} from 'node:http';
import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {runBatch,validateWeights,defaultWeights} from './engine.ts';
import type {Case} from './engine.ts';
const root=fileURLToPath(new URL('../',import.meta.url));
const cases:Case[]=JSON.parse(readFileSync(join(root,'data/cases.json'),'utf8'));
const store=process.env.EVALSCOPE_STORE || join(root,'data/runs.json');
type Run=ReturnType<typeof runBatch>&{id:string;createdAt:string;mode:string};
let runs:Run[]=existsSync(store)?JSON.parse(readFileSync(store,'utf8')):[];
function save(next:Run[]){writeFileSync(store+'.tmp',JSON.stringify(next,null,2));renameSync(store+'.tmp',store);runs=next;}
const json=(res:any,status:number,data:unknown)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
async function body(req:any){let n=0;const chunks:Buffer[]=[];for await(const chunk of req){n+=chunk.length;if(n>65536)throw new Error('请求过大');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString()||'{}');}
const assets:Record<string,[string,string]>={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url||'/', 'http://localhost').pathname;
 if(req.method==='GET'&&assets[path]){const [file,type]=assets[path];res.writeHead(200,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'"});return res.end(readFileSync(join(root,'public',file)));}
 if(req.method==='GET'&&path==='/api/cases')return json(res,200,cases);
 if(req.method==='GET'&&path==='/api/runs')return json(res,200,runs);
 if(req.method==='POST'&&path==='/api/runs'){
  const b=await body(req);const w=validateWeights(b.weights??defaultWeights);
  if(runs.length>=100)return json(res,409,{error:'本地最多保存 100 个批次'});
  const run:Run={id:randomUUID(),createdAt:new Date().toISOString(),mode:'offline-fixtures',...runBatch(cases,w)};save([run,...runs]);return json(res,201,run);
 }
 const match=path.match(/^\/api\/runs\/([a-f0-9-]+)\/items\/([A-Z0-9]+)$/);
 if(req.method==='PATCH'&&match){const run=runs.find(r=>r.id===match[1]);const item=run?.items.find(i=>i.caseId===match[2]);if(!run||!item)return json(res,404,{error:'记录不存在'});const b=await body(req);if(typeof b.note!=='string'||b.note.length>2000||!['','Good','Same','Bad'].includes(b.manual))return json(res,400,{error:'复核内容无效'});const updated={...run,items:run.items.map(i=>i.caseId===match[2]?{...i,note:b.note,manual:b.manual}:i)};save(runs.map(r=>r.id===run.id?updated:r));return json(res,200,updated);}
 return json(res,404,{error:'Not found'});
}catch(e){return json(res,400,{error:e instanceof Error?e.message:'请求失败'});}});
server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log(`EvalScope: http://127.0.0.1:${(server.address() as {port:number}).port}`));
