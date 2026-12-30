import {adminApp,adminMocks} from './adminPresentation.mjs'

export const safetyApp = adminApp
  .replace('KAN-152 · 7A · Admin', 'KAN-153 · 2A · Admin')
  .replace(/<label>Design<select[\s\S]*?<\/select><\/label>/, '')
  .replace("'missing-counts':'Saknade räknare (undersökning)'", "'missing-counts':'Saknade räknare – radering spärrad'")
  .replace('I flödet Håll kvar pågående radering väntar det simulerade svaret i högst fem sekunder. I befintlig design kan Avbryt stänga visningen utan att anropet upphör.', 'Före radering läses underlaget igen. Förändrade antal kräver ny granskning. Oklart raderingssvar spärrar ett nytt försök i den öppna panelen.')

// Hooks are available only in the synthetic bundle, never in the product.
export const safetyMocks = adminMocks.replace('export async function syntheticFetch', 'async function baseFetch') + `
export async function syntheticFetch(url:unknown,init:any) {
 const body=JSON.parse(init?.body??'{}'),transform=state.transform
 const response=await baseFetch(url,init)
 if(!transform)return response
 const data=await response.json()
 return transform(body,data,response)
}
`
