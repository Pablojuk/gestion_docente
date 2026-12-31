import assert from 'node:assert/strict'
import fs from 'node:fs'
const [request,fixture,output]=process.argv.slice(2)
const entry=new URL(fs.readFileSync(request,'utf8').trim())
assert.equal(entry.origin,'https://gestion-docente-qa.pinkredwood32.chatgpt.site')
assert.equal(entry.pathname,'/start')
const first=await fetch(entry,{redirect:'manual',signal:AbortSignal.timeout(15000)})
assert.equal(first.status,303)
assert.equal(first.headers.get('location'),'/consent')
const candidates=first.headers.getSetCookie()
const cookie=candidates.find(x=>x.startsWith('__Host-gd_consent='))?.split(';',1)[0]
assert.ok(cookie,'Falta la cookie institucional de consentimiento')
const {doc}=JSON.parse(fs.readFileSync(fixture,'utf8'))
const consent=await fetch(new URL('/consent',entry),{method:'POST',redirect:'manual',
  headers:{Origin:entry.origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(doc),signal:AbortSignal.timeout(15000)})
if(!consent.ok) {
  const body=await consent.json().catch(()=>null)
  const category=body?.message?.startsWith('Vuelve a iniciar')?'contexto':body?.message?.startsWith('Android requiere')?'perfil':'otro'
  throw Error('Consentimiento QA: '+consent.status+' '+category)
}
const uri=new URL((await consent.json()).redirect)
assert.equal(uri.protocol,'ec.edu.ueeh.gestiondocente.pruebas:')
assert.equal(uri.hostname,'auth')
assert.equal(uri.pathname,'/callback')
assert.ok(uri.searchParams.get('code'))
assert.ok(uri.searchParams.get('state')===entry.searchParams.get('state'))
fs.writeFileSync(output,uri.href,{mode:0o600})
console.log('Portal de consentimiento QA: HTTP 200 y retorno validado')
