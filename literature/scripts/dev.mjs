// Local UI preview never connects to the live database.
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
const rows=[];
createServer(async(req,res)=>{
 const path=req.url.split("?")[0];
 if(path==='/api'){
  let data=""; for await(const chunk of req)data+=chunk;
  const {op,items,id}=JSON.parse(data);
  if(op==="import") for(const item of items)rows.unshift({...item,id:crypto.randomUUID()});
  if(op==="edit")Object.assign(rows.find(r=>r.id===id),items[0]);
  res.setHeader("Content-Type","application/json");
  return res.end(JSON.stringify({items:rows,next:null,added:items?.length||0,skipped:0,enriched:0,issues:[]}));
 }
 const type={"/":"text/html","/app.js":"application/javascript","/style.css":"text/css"}[path];
 if(!type){res.statusCode=404;return res.end()}
 res.setHeader("Content-Type",type+"; charset=utf-8");res.end(readFileSync("web"+(path==="/"?"/index.html":path)));
}).listen(Number(process.argv[process.argv.indexOf('--port')+1])||Number(process.env.PORT)||5173,'127.0.0.1');
