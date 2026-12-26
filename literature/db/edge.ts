// Supabase Edge Function iskra-literature. Inject the digest when deploying.
import postgres from "npm:postgres@3.4.7";
const expected = "__TOKEN_SHA256__";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare:false, max:1, idle_timeout:10, connect_timeout:8 });
Deno.serve(async (req:Request) => {
 const reply=(obj:unknown,status=200)=>Response.json(obj,{status,headers:{"Cache-Control":"no-store"}});
 if(req.method!=="POST") return reply({error:"POST only"},405);
 const token=req.headers.get("x-iskra-key");
 if(!token || token.length!==72) return reply({error:"Unauthorized"},401);
 const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
 if(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("")!==expected) return reply({error:"Unauthorized"},401);
 try {
   const {op,items,id,revision,offset=0,limit=100,query="",missing=false}=await req.json();
   if(op==="import"||op==="edit"){
     if(!Array.isArray(items)||!items.length||items.length>50 || (op==="edit" && (!id||!revision||items.length!==1))) return reply({error:"Invalid batch"},400);
     const [row]=await sql`select iskra.import_publications(${sql.json(items)}::jsonb,
       ${op==="edit"?id:null}::uuid, ${op==="edit"?revision:null}::text::timestamptz) as result`;
     return reply(row.result);
   }
   if(op==="list" && Number.isSafeInteger(offset)&&offset>=0&&Number.isInteger(limit)&&limit>0&&limit<=100&&typeof query==="string"&&query.length<=500&&typeof missing==="boolean"){
     const rows=await sql`select p.*,p.updated_at::text as revision from iskra.publications p where
       (not ${missing}::boolean or kind='missing') and
       (${query}='' or strpos(lower(concat_ws(' ',title,authors,journal,year,doi,abstract,array_to_string(tags,' '))),lower(${query}))>0)
       order by created_at desc,id limit ${limit+1} offset ${offset}`;
     return reply({items:rows.slice(0,limit),next:rows.length>limit?offset+limit:null});
   }
   return reply({error:"Invalid request"},400);
 }catch(e){console.error("iskra",e.code??e.name);return reply({error:"Database request failed"},500)}
});
