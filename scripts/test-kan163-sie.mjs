import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {loadSieTestApi,fakeDb,economicContent} from './sie-export-test-fixtures.mjs'
import {calculateVatReportFromLoadedRows} from '../src/lib/vatReportService.ts'
import {run,fixture,book,register,rejected,apply,j,q,auth,journal,snapshot,identity,originals,migration} from './kan163-db.mjs'
const api=await loadSieTestApi(),dir='docs/reviews/KAN-163',results=[]
const pass=(name,detail={})=>{results.push({name,...detail});console.log('PASS '+name)}
const header=['#FLAGGA 0','#PROGRAM "KAN163" 1','#FORMAT UTF-8','#SIETYP 4','#VALUTA SEK','#FNAMN "KAN163 syntetisk firma"','#ORGNR 5561234567','#RAR 0 20260101 20261231','#KONTO 1930 "Bank"','#KONTO 2010 "Kapital"','#KONTO 2018 "Insattning"','#KONTO 2611 "Moms"','#KONTO 3010 "Forsaljning"','#KONTO 6110 "Kontorsmaterial"','#KONTO 5420 "Programvara"'].join('\n')
const sale='#VER A 1 20261215 "Kontant"\n{\n#TRANS 1930 {} 125\n#TRANS 3010 {} -100\n#TRANS 2611 {} -25\n}'
const deposit='#VER A 2 20261220 "Insattning"\n{\n#TRANS 1930 {} 50\n#TRANS 2018 {} -50\n}'
const file=(...blocks)=>[header,...blocks,''].join('\n')
const payload=async text=>{const p=api.parseSieFile(text,{strictImport:true});assert.deepEqual(p.errors,[]);return api.buildSieImportPayload(p,'synthetic.se')}
const p1=await payload(file(sale)),p2=await payload(file(deposit)),both=await payload(file(sale,deposit))
const before=snapshot()
{
 const text=file('#IB 0 1930 100.01\n#IB 0 2010 -100.01',deposit).replaceAll('2026','2027'),p=await payload(text),a=fixture()
 const s=run(a.seed+book(a.u,p)+journal).at(-1),ib=s.transactions.find(t=>t.source==='sie_opening_balance')
 assert.equal(ib.date,'2027-01-01');assert.equal(s.journalRows.filter(r=>r.transaction_id===ib.id).reduce((n,r)=>n+Math.round(r.debit*100)-Math.round(r.credit*100),0),0)
 assert(api.parseSieFile(text.replace('100.01','100.005'),{strictImport:true}).errors.length)
 pass('2027 IB exact stored ore; fractional ore rejected')
}
{
 const a=fixture(),ordinary=await payload(file(sale.replace('20261215 "Kontant"','20260101 "Öppningsbalans"')))
 const withIB=await payload(file('#IB 0 1930 1000\n#IB 0 2010 -1000',deposit))
 const s=run(a.seed+book(a.u,ordinary)+book(a.u,withIB)+journal).at(-1)
 assert.equal(s.transactions.length,3);assert.equal(s.transactions.filter(t=>t.source==='sie_opening_balance').length,1)
 const b=fixture(),second={...withIB,file_hash:'d'.repeat(64),verifications:[{...structuredClone(p1.verifications[0]),ver_number:'3'}]}
 const out=run(b.seed+book(b.u,withIB)+register(b.u,second)+rejected('P2001')+journal).at(-1)
 assert.equal(out.transactions.length,2)
 pass('regular January Öppningsbalans does not impersonate IB; genuine duplicate IB remains denied')
}
// Reuse the audit's exact transactions and independently fixed expected amounts.
{
 const a=fixture(),s=run(a.seed+book(a.u,p1)+book(a.u,both)+journal,false).at(-1)
 assert.equal(s.transactions.length,3);assert.equal(s.journalRows.filter(x=>x.account_number==='1930').reduce((n,x)=>n+x.debit-x.credit,0),300)
 const bad=structuredClone(p1);bad.verifications[0].rows=[{account_number:'6110',amount:10.005,date:'2026-12-31'},{account_number:'5420',amount:10.005,date:'2026-12-31'},{account_number:'1930',amount:-20.01,date:'2026-12-31'}]
 const b=fixture(),x=run(b.seed+book(b.u,bad)+journal,false).at(-1)
 assert.equal(x.journalRows.reduce((n,r)=>n+r.debit-r.credit,0).toFixed(2),'0.01')
 pass('audit before: overlapping files give 300 instead of 175; stored journal differs by 0.01')
}
// Source lexemes must be checked before binary Number conversion.
for(const amount of ['10.005','10.000','1.005','0.005','1e2','+100','100,00','Infinity','NaN','9999999999999.995','10000000000000']){
 const source=file(deposit).replace('{} 50','{} '+amount)
 assert(api.parseSieFile(source,{strictImport:true}).errors.length,amount)
}
for(const tag of ['#IB 0 1930 100.005\n#IB 0 2010 -100','#RES -1 8999 0.005','#UB 0 1930 100.005'])assert(api.parseSieFile(file(tag,deposit),{strictImport:true}).errors.length)
for(const n of ['0.01','0.10','1.01','9999999999999.99']){
 const text=file(`#VER A 1 20261231 "Exact"\n{\n#TRANS 1930 {} ${n}\n#TRANS 2018 {} -${n}\n}`),p=await payload(text),a=fixture(),s=run(a.seed+book(a.u,p)+journal).at(-1)
 assert.equal(s.journalRows[0].debit,Number(n));assert.equal(s.journalRows[1].credit,Number(n));assert.equal(s.journalRows.reduce((n,r)=>n+r.debit-r.credit,0),0)
}
pass('source precision, maximum and exact stored cents')
const census=`SELECT jsonb_build_object('tx',(select count(*) from transactions where user_id=auth.uid()),'journal',(select count(*) from journal_entries where user_id=auth.uid()),'batch',(select count(*) from import_batches where user_id=auth.uid()),'seq',(select to_jsonb(s) from ver_nr_sequences s where user_id=auth.uid()));`
async function denial(name,p,code,initial=null,extra=''){
 const a=fixture(),output=run(a.seed+(initial?book(a.u,initial):'')+register(a.u,p)+census+extra+rejected(code)+census+journal)
 assert.deepEqual(output.at(-3),output.at(-2),'atomic rejection including numbering: '+name)
 assert.equal(output.at(-1).transactions.length,initial?initial.verifications.length:0)
 pass(name,{code})
}
for(const [name,mutate] of [
 ['split half cents',p=>p.verifications[0].rows=[{account_number:'6110',amount:10.005},{account_number:'5420',amount:10.005},{account_number:'1930',amount:-20.01}]],
 ['one ore imbalance',p=>p.verifications[0].rows[0].amount=125.01],
 ['IB half cent',p=>p.opening_balances=[{account_number:'1930',amount:100.005},{account_number:'2010',amount:-100}]],
 ['previous result half cent',p=>p.previous_year_result_balances=[{account_number:'8999',amount:0.005}]],
 ['above storage maximum',p=>p.verifications[0].rows[0].amount=10000000000000],
 ['header total over maximum',p=>p.verifications[0].rows=[{account_number:'1930',amount:9999999999999.99},{account_number:'1930',amount:0.01},{account_number:'2018',amount:-9999999999999.99},{account_number:'2018',amount:-0.01}]],
]){const p=structuredClone(p1);mutate(p);await denial(name,p,name==='one ore imbalance'?'22023':'P2163')}
{
 const a=fixture(),s=run(a.seed+book(a.u,p1)+census+rejected('P2075')+census)
 assert.deepEqual(s.at(-1),s.at(-2));pass('same receipt cannot book twice')
}
// Separate receipt / same file is also denied without accounting effects.
await denial('identical file reimport',p1,'23505',p1)
await denial('A1 followed by A1+A2 is rejected atomically',both,'P2164',p1)
for(const [name,mutate] of [
 ['changed description',p=>p.verifications[0].description='Other'],
 ['changed date',p=>p.verifications[0].date='2026-12-16'],
 ['changed row date',p=>p.verifications[0].rows[0].date='2026-12-14'],
 ['changed balanced amounts',p=>{p.verifications[0].rows[0].amount=250;p.verifications[0].rows[1].amount=-200;p.verifications[0].rows[2].amount=-50}],
 ['changed row text',p=>p.verifications[0].rows[0].description='Other row'],
]){const p=structuredClone(both);mutate(p);await denial('identity conflict: '+name,p,'P2165',p1)}
const reordered=structuredClone(both);reordered.verifications[0].rows.reverse();await denial('row order does not hide identical overlap',reordered,'P2164',p1)
const sameHashConflict=structuredClone(p1);sameHashConflict.verifications[0].rows[0].date='2026-12-14';await denial('changed row date is a conflict even when legacy full-file hash is equal',sameHashConflict,'P2165',p1)
const leading=structuredClone(both);leading.verifications[0].ver_number='0001';await denial('leading-zero number cannot bypass identity',leading,'P2164',p1)
for(const [name,mutate] of [
 ['missing number',p=>p.verifications[0].ver_number=''],
 ['missing series',p=>p.verifications[0].series=''],
 ['duplicate identity in one file',p=>p.verifications.push(structuredClone(p.verifications[0]))],
]){const p=structuredClone(p1);mutate(p);await denial(name,p,'P2165')}
{
 const a=fixture(),other=fixture(),sameMoney=structuredClone(p1);sameMoney.verifications[0].ver_number='3';sameMoney.file_hash='b'.repeat(64)
 const differentSeries=structuredClone(p1);differentSeries.verifications[0].series='B';differentSeries.file_hash='c'.repeat(64)
 const s=run(a.seed+book(a.u,p1)+book(a.u,p2)+book(a.u,sameMoney)+book(a.u,differentSeries)+journal+other.seed+book(other.u,p1)+journal)
 assert.equal(s.at(-1).transactions.length,1);const own=s.find(x=>x.journalRows?.length===11);assert(own);assert.equal(own.transactions.length,4)
 assert.equal(own.journalRows.filter(x=>x.account_number==='1930').reduce((n,r)=>n+r.debit-r.credit,0),425)
 pass('new identity with equal amounts is retained; distinct series and different owner remain separate')
}
for(const cur of ['EUR','NOK','','SEK EUR','sek'])assert(api.parseSieFile(file(deposit).replace('#VALUTA SEK','#VALUTA '+cur),{strictImport:true}).errors[0].includes('SEK'))
assert(api.parseSieFile(file(deposit)+'#VALUTA EUR\n',{strictImport:true}).errors[0].includes('SEK'))
assert.equal((await payload(file(deposit).replace('#VALUTA SEK',''))).currency,'SEK')
{
 const a=fixture(),foreign=structuredClone(p1);foreign.currency='EUR'
 const s=run(a.seed+register(a.u,foreign)+'RESET ROLE;'+migration+auth(a.u)+rejected('P2166')+journal,false)
 assert.equal(s.at(-1).transactions.length,0);pass('DB refuses foreign currency on old trusted receipt')
}
pass('explicit unsupported currency rejected; absent currency means SEK')
{
 const a=fixture(),old=structuredClone(p1);delete old.import_contract
 const s=run(a.seed+register(a.u,old)+'RESET ROLE;'+migration+auth(a.u)+rejected('P2075')+journal,false)
 // Original registration may issue old receipts; candidate must reject one.
 assert.equal(s.at(-1).transactions.length,0)
}
// Actual journal -> export -> parse -> actual import for a different synthetic owner.
async function exportJournal(s,u){
 const b={transactions:s.transactions,journal_entries:s.journalRows,accounts:[],profiles:[{id:u,company_name:'KAN163 syntetisk firma',org_nr:'5561234567'}]}
 return api.exportSIEForUserFromDb(fakeDb(b),u,2026,async year=>year===2025?{}:Object.fromEntries([...new Set(s.journalRows.map(r=>r.account_number))].filter(a=>/^[12]/.test(a)).map(a=>[a,s.journalRows.filter(r=>r.account_number===a).reduce((n,r)=>n+r.debit-r.credit,0)])),new Date('2026-12-31T12:00:00Z'))
}
const vat=s=>calculateVatReportFromLoadedRows({userId:s.transactions[0].user_id,startDate:'2026-01-01',endDate:'2026-12-31',rows:{transactions:s.transactions,journalRows:s.journalRows,vatV2Snapshots:[]}})
for(const opening of ['', '#IB 0 1930 1250\n#IB 0 2010 -1000\n#IB 0 2611 -250', '#IB 0 1930 1250\n#IB 0 2010 -1000\n#RES -1 8999 -250']){
 const text=file(opening,sale,deposit.replace('20261220 "Insattning"','20260101 "Öppningsbalans"')),p=await payload(text),a=fixture(),s=run(a.seed+book(a.u,p)+journal).at(-1)
 const exported=await exportJournal(s,a.u),parsed=api.parseSieFile(exported,{strictImport:true});assert.deepEqual(parsed.errors,[]);assert.equal(parsed.verificationCount,2)
 if(opening){const legacy=structuredClone(s),ib=legacy.transactions.find(t=>t.source==='sie_opening_balance');ib.source='sie_import';ib.description='Öppningsbalans';assert.equal(ib.source_ver_series,null);assert.equal(ib.source_ver_number,null);assert.deepEqual(economicContent(api.parseSieFile(await exportJournal(legacy,a.u),{strictImport:true})),economicContent(parsed))}
 const exportedMoney=parsed.verifications.flatMap(v=>v.transactions).filter(r=>r.accountNumber==='1930').reduce((n,r)=>n+r.amount,0);assert.equal(exportedMoney,175)
 if(!opening)assert.equal(parsed.openingBalances.length,0)
 const b=fixture(),re=run(b.seed+book(b.u,await payload(exported))+journal).at(-1)
 assert.deepEqual(economicContent(api.parseSieFile(await exportJournal(re,b.u),{strictImport:true})),economicContent(parsed))
 const report=vat(s);assert.equal(report.status,'ready',JSON.stringify(report));assert.equal(report.report.fields['05'],100);assert.equal(report.report.fields['10'],25);assert.equal(report.report.fields['49'],25)
 const annual={},balance={};for(const r of s.journalRows){annual[r.account_number]=(annual[r.account_number]??0)+r.debit-r.credit;if(/^[12]/.test(r.account_number))balance[r.account_number]=annual[r.account_number]}
 const ne=api.calculateNeReport({annualBalances:annual,cumulativeBalances:annual,balanceSheetBalances:balance,neSalesClassification:api.parseNeSalesSummary(s.neSummary)})
 assert.equal(ne.R11,100)
 pass('journal/export/actual reimport, VAT 100/25/25, result/NE 100: '+(opening.includes('2611')?'IB VAT excluded':opening?'IB result bridge':'no IB; regular Öppningsbalans retained'))
}
assert.deepEqual(snapshot(),before)
fs.writeFileSync(dir+'/economic.json',JSON.stringify({status:'PASS',groups:results.length,identity,originals:originals.map(({definition,...x})=>x),rollbackUnchanged:true,results},null,2)+'\n')
console.log('PASS '+results.length+' groups; all DDL/fixtures rolled back')
