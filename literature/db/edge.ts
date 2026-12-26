// Supabase Edge Function iskra-literature. Inject the digest when deploying.
import postgres from "npm:postgres@3.4.7";
const expected = "__TOKEN_SHA256__";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare:false, max:1, idle_timeout:10, connect_timeout:8 });
const gh="https://meshcheryakovaa.github.io";
const hex=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),v=>v.toString(16).padStart(2,"0")).join("");
const random=()=>crypto.randomUUID()+crypto.randomUUID();
Deno.serve(async (req:Request) => {
 const headers:Record<string,string>={"Cache-Control":"no-store",Vary:"Origin"};
 const origin=req.headers.get("origin");
 const pages=origin===gh;
 if(pages)Object.assign(headers,{"Access-Control-Allow-Origin":gh,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type,x-iskra-session","Access-Control-Max-Age":"600"});
 const reply=(obj:unknown,status=200)=>Response.json(obj,{status,headers});
 if(req.method==="OPTIONS"&&pages)return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"POST only"},405);
 const key=req.headers.get("x-iskra-key");
 const server=key?.length===72 && await hex(key)===expected;
 const session=req.headers.get("x-iskra-session");
 const deny=()=>reply({error:"Unauthorized"},401);
 if(!server&&!pages)return deny();
 try {
   if(!req.headers.get("content-type")?.startsWith("application/json")||Number(req.headers.get("content-length"))>6400000)return reply({error:"Invalid request"},400);
   const payload=await req.json();
   if(server&&payload.op==="authorize"){
     if(!/^[a-f0-9]{64}$/.test(payload.challenge))return reply({error:"Challenge required"},400);
     const code=random();
     await sql`delete from iskra.pages_access where expires_at <= now()`;
     await sql`insert into iskra.pages_access(digest,challenge,expires_at) values(${await hex(code)},${payload.challenge},now()+interval '90 seconds')`;
     return reply({code});
   }
   if(!server){
     if(payload.op==="exchange"){
       if(typeof payload.code!=="string"||payload.code.length!==72||typeof payload.verifier!=="string"||payload.verifier.length!==72)return deny();
       const secret=random();
       const accepted=await sql`with used as (
        delete from iskra.pages_access where digest=${await hex(payload.code)} and challenge=${await hex(payload.verifier)} and expires_at>now() returning digest
       ) insert into iskra.pages_access(digest,expires_at)
       select ${await hex(secret)}, now()+interval '1 hour' from used returning expires_at`;
       return accepted.length?reply({secret,expires:accepted[0].expires_at}):deny();
     }
     if(session?.length!==72)return deny();
     const fingerprint=await hex(session);
     if(payload.op==="logout"){
       await sql`delete from iskra.pages_access where digest=${fingerprint} and challenge is null`;
       return reply({ok:true});
     }
     const allowed=await sql`select 1 from iskra.pages_access where digest=${fingerprint} and challenge is null and expires_at>now()`;
     if(!allowed.length)return deny();
   }
   const {op,items,id,revision,offset=0,limit=100,query="",missing=false}=payload;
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
