import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { planFor } from '../tests/fixtures/correctionReview.mjs'
import { correctionYearClient } from '../tests/fixtures/correctionYear.mjs'
const bundle = await build({ stdin: { contents: "export * from './src/lib/correctionYearAttempt';export * from './src/lib/correctionYearService';export * from './src/lib/profileContext'", resolveDir: process.cwd() }, bundle: true, write: false, platform: 'node', format: 'esm', plugins: [{ name: 'synthetic-only', setup(b) {
  b.onResolve({ filter: /supabaseClient$/ }, () => ({ path: 'client', namespace: 'synthetic' }))
  b.onLoad({ filter: /.*/, namespace: 'synthetic' }, () => ({ contents: correctionYearClient, loader: 'js' }))
} }] })
const actual = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))
const lib = { ...actual, runCorrectionYearAttempt: o => actual.runCorrectionYearAttempt({ ...o, ...(o.target?.kind === 'correction' && !o.recover ? { review: planFor(o.owner,o.target) } : {}) }) }

const A = '00000000-0153-4000-8000-000000000001', B = '00000000-0153-4000-8000-000000000002', TX = '00000000-0153-4000-8000-000000000003'
const targets = [{ kind: 'correction', transactionId: TX, verNr: 3 }, { kind: 'yearLock', year: 2025 }]
const checks = []
function storage() { const m = new Map(); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) } }
function locks() { let busy = false; return { async request(_name, _options, fn) { if (busy) return fn(null); busy = true; try { return await fn({}) } finally { busy = false } } } }
for (const target of targets) {
  for (const kind of ['succeeded', 'rejected', 'lost']) {
    const s = storage(); let writes = 0
    const o = { owner: A, storage: s, locks: locks(), assertOwner() {}, target,
      changed() {}, onDispatch() {}, inspect: async a => lib.uncertainCorrectionYear(a.target, 'En befintlig rättelse eller ett lås finns.'),
      submit: async a => { writes++; assert.deepEqual(a.target, target); assert.deepEqual(lib.readCorrectionYearAttempt(s, A), a); if (kind === 'lost') throw Error('lost'); return { kind, message: 'Bekräftat direktbesked' } } }
    const result = await lib.runCorrectionYearAttempt(o)
    assert.equal(result.outcome.kind, kind === 'lost' ? 'unknown' : kind)
    const original = JSON.parse(s.getItem(lib.correctionYearKey(A)))
    assert.equal(original.id, result.id)
    if (kind === 'lost') {
      await assert.rejects(lib.runCorrectionYearAttempt({ ...o, target: targets.find(t => t.kind !== target.kind) }), /spärrat/)
      for (const observation of ['En rättelse finns redan.', 'Året är låst.', 'Ingen rad hittades.', 'Samma original, samma belopp och datum.']) {
        const checked = await lib.runCorrectionYearAttempt({ ...o, recover: true, inspect: async a => { assert.equal(a.id, original.id); assert.deepEqual(a.target, target); return lib.uncertainCorrectionYear(a.target, observation) } })
        assert.equal(checked.outcome.kind, 'unknown'); assert(checked.outcome.message.includes(observation))
      }
      const readFailure = await lib.runCorrectionYearAttempt({ ...o, recover: true, inspect: async () => { throw Error('private') } })
      assert.equal(readFailure.outcome.kind, 'unknown'); assert(!readFailure.outcome.message.includes('private'))
    } else assert.equal((await lib.runCorrectionYearAttempt({ ...o, recover: true })).outcome.kind, kind)
    assert.equal(writes, 1)
    checks.push(`${target.kind}:${kind}:durable-result-reload-repeated-read-only`)
  }
  for (const failure of ['write', 'readback', 'corrupt', 'wrongOwner', 'noLocks']) {
    const s = storage(); let writes = 0
    if (failure === 'write') s.setItem = () => { throw Error('denied') }
    if (failure === 'readback') s.setItem = () => {}
    if (failure === 'corrupt') s.m.set(lib.correctionYearKey(A), '{')
    if (failure === 'wrongOwner') s.m.set(lib.correctionYearKey(A), JSON.stringify({ version: 1, userId: B }))
    await assert.rejects(lib.runCorrectionYearAttempt({ owner: A, storage: s, locks: failure === 'noLocks' ? null : locks(), assertOwner() {}, target, changed() {}, onDispatch() {}, submit: async () => { writes++; return {} }, inspect: async () => '' }))
    assert.equal(writes, 0); checks.push(`${target.kind}:${failure}:zero-dispatch`)
  }
  {
    const s = storage(); let release, writes = 0, current = A
    const o = { owner: A, storage: s, locks: locks(), target, assertOwner() { if (current !== A) throw Error('owner changed') }, changed() {}, onDispatch() {}, inspect: async () => '',
      submit: async () => { writes++; await new Promise(r => { release = r }); return { kind: 'succeeded', message: 'A receipt' } } }
    const first = lib.runCorrectionYearAttempt(o)
    for (let i = 0; i < 10 && !release; i++) await Promise.resolve()
    await assert.rejects(lib.runCorrectionYearAttempt(o), /annan flik/)
    current = B; release(); await assert.rejects(first, /owner changed/)
    assert.equal(writes, 1); assert.equal(lib.readCorrectionYearAttempt(s, A).outcome.kind, 'unknown'); assert.equal(lib.readCorrectionYearAttempt(s, B), null)
    checks.push(`${target.kind}:overlap-owner-change-late-result`)
  }
  {
    const s = storage(); let n = 0; const set = s.setItem
    s.setItem = (k, v) => { if (++n > 1) throw Error('denied'); set(k, v) }
    const r = await lib.runCorrectionYearAttempt({ owner: A, storage: s, locks: locks(), target, assertOwner() {}, changed() {}, onDispatch() {}, inspect: async () => '', submit: async () => ({ kind: 'succeeded', message: 'Confirmed' }) })
    assert.equal(r.outcome.kind, 'succeeded'); assert.match(r.outcome.message, /kunde inte sparas/)
    assert.equal(lib.readCorrectionYearAttempt(s, A).outcome.kind, 'unknown')
    checks.push(`${target.kind}:save-failure-preserves-success-blocks-reload`)
  }
}

globalThis.fx = { owner: A }
function login(owner) { globalThis.fx.owner = owner; lib.acceptProfileContext(lib.beginProfileContext(owner), owner) }
let calls=[],response,protocol=true
const bound=(a,extra={})=>({attempt_protocol:'kan153-correction-year-v2',attempt_user:a.userId,attempt_key:a.id,attempt_action:a.target.kind,attempt_target:a.target,attempt_closed:true,attempt_legacy:a.version===1,...extra})
globalThis.synthetic3fRead=async()=>{throw Error('No unbound status reads allowed')}
globalThis.synthetic3fRpc=async call=>{calls.push(call);assert.equal(call.owner,A);if(call.name==='get_correction_year_protocol_kan153')return{data:protocol?'kan153-correction-year-v2':'old',error:null};return response}
for(const target of targets){
 const a={version:2,userId:A,id:TX,target,outcome:lib.uncertainCorrectionYear(target)}
 const success=target.kind==='correction'?{success:true,outcome:'succeeded',transaction_id:TX,ver_nr:42,corrects_ver_nr:3}:{success:true,outcome:'succeeded',year:2025,closed_at:'2026-01-02T00:00:00Z'}
 for(const mode of ['success','wrongOwner','wrongKey','wrongAction','wrongTarget','wrongLegacy','unclosed','malformed','boundRejection','unboundSql','timeout']){
  login(A);calls=[];protocol=true;let data=bound(a,success)
  if(mode==='wrongOwner')data.attempt_user=B
  if(mode==='wrongKey')data.attempt_key=B
  if(mode==='wrongAction')data.attempt_action='other'
  if(mode==='wrongTarget')data.attempt_target={...target,unexpected:true}
  if(mode==='wrongLegacy')data.attempt_legacy=true
  if(mode==='unclosed')data.attempt_closed=false
  if(mode==='malformed')data=null
  if(mode==='boundRejection')data=bound(a,{success:false,outcome:'rejected',message:'Syntetisk verifierad spärr',details:'KAN124_TARGET_REVIEW'})
  response=mode==='unboundSql'||mode==='timeout'?{data:null,error:{code:'23514',message:'Unbound error'},status:mode==='timeout'?0:400}:{data,error:null,status:200}
  const r=await lib.submitCorrectionYearAttempt(a)
  assert.equal(r.kind,mode==='success'?'succeeded':mode==='boundRejection'?'rejected':'unknown')
  assert.deepEqual(calls.map(c=>c.name),['get_correction_year_protocol_kan153','perform_correction_year_attempt_kan153'])
  assert.deepEqual(calls[1].args,{p_key:a.id,p_action:target.kind,p_target:target})
  checks.push(target.kind+':bound-service:'+mode)
 }
 login(A);calls=[];response={data:bound(a,success),error:null};assert.equal((await lib.inspectCorrectionYearAttempt(a)).kind,'succeeded')
 assert.deepEqual(calls[1].args,{p_key:a.id,p_action:target.kind,p_target:target,p_legacy:false});assert.equal(calls[1].name,'resolve_correction_year_attempt_kan153')
 checks.push(target.kind+':recovery-never-performs-economic-action')
 for(const state of ['effect_present','effect_absent','review_required']){
  const legacy={...a,version:1};login(A);calls=[]
  response={data:bound(legacy,{success:false,outcome:'legacy_closed',legacy_state:state,message:'Äldre försök avslutat utan tillskriven framgång.'}),error:null}
  assert.equal((await lib.inspectCorrectionYearAttempt(legacy)).kind,'resolved');assert.equal(calls[1].args.p_legacy,true)
  const store=storage();store.setItem(lib.correctionYearKey(A),JSON.stringify(legacy))
  const r=await lib.runCorrectionYearAttempt({owner:A,storage:store,locks:locks(),recover:true,assertOwner(){},changed(){},onDispatch(){},inspect:lib.inspectCorrectionYearAttempt,submit:async()=>{throw Error('Forbidden legacy resend')}})
  assert.equal(r.outcome.kind,'resolved');assert.equal(r.id,legacy.id);assert.equal(r.version,1)
  checks.push(target.kind+':legacy:'+state+':bound-close-only')
 }
 login(A);calls=[];await assert.rejects(lib.submitCorrectionYearAttempt({...a,version:1}),/Äldre/);assert.equal(calls.length,0)
 protocol=false;await assert.rejects(lib.submitCorrectionYearAttempt(a),/saknar stöd/);assert.equal(calls.length,1);protocol=true
 checks.push(target.kind+':legacy-submit-and-old-server-denied')
 login(A);calls=[];globalThis.fx.pauseAuth=true
 const flight=lib.submitCorrectionYearAttempt(a)
 for(let i=0;i<20&&!globalThis.releaseAuth;i++)await Promise.resolve()
 assert(globalThis.releaseAuth);login(B);globalThis.fx.pauseAuth=false;globalThis.releaseAuth();globalThis.releaseAuth=null
 await assert.rejects(flight);assert.equal(calls.length,0)
 checks.push(target.kind+':owner-switch-before-token-pinned-dispatch')
}
const dir='coverage/kan153-3F1/model-'+new Date().toISOString().replaceAll(':','-')
await mkdir(dir,{recursive:true});await writeFile(dir+'/result.json',JSON.stringify({checks,count:checks.length,syntheticOnly:true},null,2))
console.log('PASS '+checks.length+' correction/year model and bound service groups; '+dir)
