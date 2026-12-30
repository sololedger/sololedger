import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import ts from 'typescript'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import {settingsApp,settingsClient,settingsArchive} from '../tests/fixtures/actionSettings.mjs'

export async function buildSettingsPreview({profileSource} = {}) {
  const source=await readFile('src/app/page.tsx','utf8'),tree=ts.createSourceFile('page.tsx',source,99,true,4)
  const auth={}
  function visit(n){
    if(ts.isIfStatement(n)&&['passwordRecoveryMode','!user'].includes(n.expression.getText(tree))){
      const ret=n.thenStatement.statements?.find(ts.isReturnStatement)
      if(ret)auth[n.expression.getText(tree)]=ret.expression.getText(tree)
    }
    ts.forEachChild(n,visit)
  }
  visit(tree)
  if(!auth['!user']||!auth.passwordRecoveryMode)throw Error('Missing product auth surfaces')
  const hooks=source.slice(source.indexOf("  const authAction = useActionForm('auth'"),source.indexOf('  if (authLoading &&'))
  const contents=settingsApp.replace('__AUTH_HOOKS__',hooks).replace('__AUTH_LOGIN__',auth['!user']).replace('__AUTH_RECOVERY__',auth.passwordRecoveryMode)
  const bundle=await build({stdin:{contents,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'synthetic-settings-boundaries',setup(b){
    if(profileSource) {
      b.onResolve({filter:/ProfileSettings$/},()=>({path:'profile',namespace:'before-profile'}))
      b.onLoad({filter:/.*/,namespace:'before-profile'},()=>({contents:profileSource,loader:'tsx',resolveDir:path.resolve('src/components')}))
    }
    b.onResolve({filter:/supabaseClient$/},()=>({path:'client',namespace:'synthetic'}))
    b.onResolve({filter:/declarationArchiveClient$/},()=>({path:'archive',namespace:'synthetic'}))
    b.onLoad({filter:/.*/,namespace:'synthetic'},a=>({contents:a.path==='client'?settingsClient:settingsArchive,loader:'ts'}))
  }}]})
  const js=bundle.outputFiles[0].text
  if(js.includes('supabase.co')||js.includes('SUPABASE_SERVICE_ROLE'))throw Error('Unexpected real client')
  const css=await postcss([tailwind()]).process(await readFile('src/app/globals.css','utf8'),{from:path.resolve('src/app/globals.css')})
  const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
  return{csp,html:`<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · KAN-153 4C.1 · syntetiskt</title><style>${css.css}</style></head><body style="background:#f8fafc"><div id="root"></div><script>${js.replaceAll('</script','<\\/script')}</script></body></html>`}
}
