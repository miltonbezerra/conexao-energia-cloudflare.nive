const CORS={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Authorization, Content-Type, Accept","Access-Control-Allow-Methods":"GET, OPTIONS"};
const json=(obj,status=200,extra={})=>new Response(JSON.stringify(obj),{status,headers:{"Content-Type":"application/json; charset=utf-8",...CORS,...extra}});

import { getTarifasVigentes } from "../_lib/aneelTarifas.js";
export async function onRequestGet({request,env}){
  // Consulta aberta (decisao do Milton em 2026-12-12). Para fechar, restaurar verifySupabaseJwt.
  const sigAgente=new URL(request.url).searchParams.get('sigAgente');
  try{
    const res=await getTarifasVigentes(sigAgente);
    return json(res.data,res.statusHttp,{"Cache-Control":"private, max-age=1800"});
  }catch(err){
    return json({success:false,status:"error",records:[],total:0,error:"Falha ao consultar a ANEEL: "+(err.message||err)},502);
  }
}
export const onRequestOptions=()=>new Response(null,{status:204,headers:CORS});
