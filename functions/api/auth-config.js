const CORS={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Authorization, Content-Type, Accept","Access-Control-Allow-Methods":"GET, OPTIONS"};
const json=(obj,status=200,extra={})=>new Response(JSON.stringify(obj),{status,headers:{"Content-Type":"application/json; charset=utf-8",...CORS,...extra}});

export async function onRequestGet({env}){
  const url=(env.SUPABASE_URL||"").trim(), anonKey=(env.SUPABASE_ANON_KEY||"").trim();
  const configured=url.length>0&&!url.includes("SEU-PROJETO")&&anonKey.length>0&&!anonKey.includes("sua-chave-anon");
  if(!configured) return json({success:false,status:"error",configured:false,error:"Supabase Auth ainda não configurado neste ambiente."},503,{"Cache-Control":"no-store"});
  return json({success:true,status:"success",configured:true,url,anonKey},200,{"Cache-Control":"no-store"});
}
export const onRequestOptions=()=>new Response(null,{status:204,headers:CORS});
