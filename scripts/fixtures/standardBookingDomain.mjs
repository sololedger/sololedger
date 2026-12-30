import {build} from 'esbuild'
// Real pure domain modules compiled in memory; no SDK replacement or product edits.
const compiled=await build({stdin:{contents:"export * from './src/lib/standardBookingAttempt'; export * from './src/lib/ordinaryBookingReview'; export * from './src/lib/periodizedBookingReview'; export {createEconomicAction,economicActionMessages} from './src/lib/economicAction'",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm',target:'es2022'})
export const standardBookingDomain=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'))
