import { prelude } from './actionRemaining.mjs'
export const categoryApp=prelude+`
import Kontoplan from './src/components/Kontoplan';
function App(){const[scenario,setScenario]=useState('normal');return <><Controls {...{scenario,setScenario}} allowLocked={false} allowMissing={false}/><main className="max-w-6xl mx-auto p-4"><Kontoplan/></main></>}
createRoot(document.getElementById('root')).render(<App/>);
`
export const categoryClient=`
const rows=[{id:'synthetic-existing',name:'Befintlig kategori',debit_account:'5410',credit_account:'1930',default_vat_rate:0,comment:'Sparad syntetisk uppgift',hidden_from_new_booking:false,user_id:'00000000-0153-4000-8000-000000000001'}];
const chain={select(){return this},eq(key,value){if(key==='id')this.target=value;return this},order(){return this},insert(payload){this.payload=payload;return this},update(payload){this.payload=payload;return this},then(resolve,reject){return(this.payload?window.fx.perform('account-save',this.payload).then(()=>{if(Array.isArray(this.payload))rows.push(...this.payload.map(row=>({...row,hidden_from_new_booking:false})));else Object.assign(rows.find(row=>row.id===this.target),this.payload);return{data:[],error:null}}):Promise.resolve({data:rows.map(row=>({...row})),error:null})).then(resolve,reject)}};
export const supabase={auth:{getUser:async()=>({data:{user:{id:'00000000-0153-4000-8000-000000000001'}},error:null})},from(){return Object.create(chain)}};
`
