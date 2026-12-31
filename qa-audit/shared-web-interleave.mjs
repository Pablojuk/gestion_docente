import assert from 'node:assert/strict'
import fs from 'node:fs'
const qa='https://fkogpzvwmvgaidgbwgwq.supabase.co'
const creds=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).doc
const pending=JSON.parse(fs.readFileSync(process.argv[3],'utf8'))
const key=process.env.GESTION_SUPABASE_PUBLISHABLE_KEY
async function request(path, body, token) {
  const r=await fetch(qa+path, {method:body?'POST':'GET',headers:{
    apikey:key,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)})
  const data=await r.json().catch(()=>null)
  if(!r.ok) throw Error(path.split('?')[0]+': HTTP '+r.status+' '+(data?.code??data?.error_code??''))
  return data
}
const signIn=await request('/auth/v1/token?grant_type=password',creds)
const token=signIn.access_token
const started=performance.now()
const receipt=pending.find(op=>op.payload.p_curso==='CUR-005' && op.payload.p_periodo==='PER-2027-2028')
assert.ok(receipt)
const revision=await request('/rest/v1/rpc/'+receipt.rpc,receipt.payload,token)
assert.equal(revision,receipt.payload.p_revision+1)
console.log('QA_RECIBO_SIMULADO revisión='+revision+' ms='+Math.round(performance.now()-started))
const conflicting=pending.find(op=>op.payload.p_asignatura==='ASIG-002' && op.payload.p_curso==='CUR-004')
assert.ok(conflicting)
const payload=conflicting.payload
const web={p_periodo:payload.p_periodo,p_trimestre:payload.p_trimestre,p_curso:payload.p_curso,p_paralelo:payload.p_paralelo,
  p_asignatura:payload.p_asignatura,p_revision:payload.p_revision,
  p_insumos:[{id:'aporte-1',titulo:'Actividad web en paralelo',tipo:'aporte',parcial:1}],
  p_notas:{'sync-audit-m01':{'aporte-1':785}},p_mejoras:{},p_proyecto_individual:{}}
const r=await request('/rest/v1/rpc/'+conflicting.rpc,web,token)
assert.equal(r,web.p_revision+1)
console.log('QA_CONFLICTO_PREPARADO revision_web='+r+' valor_web=785')
