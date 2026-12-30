// Reuse actual current interfaces, parsers and identity guards. No copied financial rules.
// Test transports must opt into an explicit synthetic response; missing plans fail closed.
export const actualServiceAlias='fixture-current-accounting-service'
export const currentServiceExports=names=>`export {${names.join(',')}} from '${actualServiceAlias}';\n`
export const profileRpcFixture=`
const fixtureOwner=()=>window.fixtureServiceOwner;
const fixtureAuth={getSession:async()=>({data:{session:fixtureOwner()?{access_token:'fixture-only:'+fixtureOwner()}:null},error:null}),getUser:async token=>({data:{user:token?.startsWith('fixture-only:')?{id:token.slice(13)}:null},error:null})};
function fixtureRpc(name,args){let token;return{setHeader(k,v){if(k!=='Authorization')throw Error('Unexpected header');token=v;return this},then(resolve,reject){return Promise.resolve().then(()=>{if(token&&token!=='Bearer fixture-only:'+fixtureOwner())throw Error('Synthetic owner changed');if(typeof window.fixtureServiceRpc!=='function')throw Error('Synthetic review/RPC plan is not configured: '+name);return window.fixtureServiceRpc(name,args,token)}).then(resolve,reject)}}}
Object.assign(supabase,{auth:fixtureAuth,rpc:fixtureRpc});
`
export const noTransportSdk=`export const supabase={from(){throw Error('Unexpected synthetic table read')},storage:{from(){throw Error('Unexpected synthetic storage')}}};\n`+profileRpcFixture
