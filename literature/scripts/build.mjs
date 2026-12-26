import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from "node:fs";
const read=path=>readFileSync(path,"utf8");
const assets=Object.fromEntries(["index.html","style.css","app.js"].map(name=>["/"+name,read("web/"+name)]));
mkdirSync("dist/server",{recursive:true});
mkdirSync("dist/.openai",{recursive:true});
copyFileSync(".openai/hosting.json","dist/.openai/hosting.json");
writeFileSync("dist/server/index.js","const assets="+JSON.stringify(assets)+";\n"+read("worker/index.js"));
