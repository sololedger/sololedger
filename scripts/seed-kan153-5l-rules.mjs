import fs from 'node:fs';import assert from 'node:assert/strict';import {read,query,evidence,saveNew} from './kan153-5l-db.mjs'
const before=read('SELECT coalesce(jsonb_agg(to_jsonb(t)),\'[]\') FROM tax_rule_parameters t;')[0];assert.deepEqual(before,[])
const sql=fs.readFileSync('supabase/migrations/20261007160000_kan36_fixed_assets.sql','utf8');query(sql.slice(sql.indexOf('INSERT INTO public.tax_rule_parameters'),sql.indexOf('REVOKE ALL ON TABLE public.tax_rule_parameters')))
const dir=evidence('rule-fixture');saveNew(dir+'/rules.json',{before,after:read('SELECT jsonb_agg(to_jsonb(t) ORDER BY tax_year) FROM tax_rule_parameters t;')[0],source:'20261007160000_kan36_fixed_assets.sql',scope:'isolated 5D synthetic environment only; original empty table; exact existing rule rows'})
console.log({rules:dir})

