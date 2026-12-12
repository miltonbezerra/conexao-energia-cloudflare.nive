const CORS={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Authorization, Content-Type, Accept","Access-Control-Allow-Methods":"GET, OPTIONS"};
const json=(obj,status=200,extra={})=>new Response(JSON.stringify(obj),{status,headers:{"Content-Type":"application/json; charset=utf-8",...CORS,...extra}});

import { getTarifasVigentes } from "../_lib/aneelTarifas.js";
import { verifySupabaseJwt } from "../_lib/authGuard.js";
export async function onRequestGet({request,env}){
  const auth=await verifySupabaseJwt(request.headers.get("authorization"),env);
  if(!auth.ok) return json({success:false,status:"error",records:[],total:0,error:auth.error||"Acesso não autorizado. Autenticação necessária."},401);
  const sigAgente=new URL(request.url).searchParams.get('sigAgente');
  try{
    const res=await getTarifasVigentes(sigAgente);
    return json(res.data,res.statusHttp,{"Cache-Control":"private, max-age=1800"});
  }catch(err){
    return json({success:false,status:"error",records:[],total:0,error:"Falha ao consultar a ANEEL: "+(err.message||err)},502);
  }
}
export const onRequestOptions=()=>new Response(null,{status:204,headers:CORS});
