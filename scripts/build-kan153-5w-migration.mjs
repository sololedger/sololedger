import assert from'node:assert/strict';import fs from'node:fs';
const file=process.argv[2];assert.match(file??'',/^coverage[\\/]kan153-5W[\\/]prepare-[0-9a-f-]+[\\/]preparation.json$/);const p=JSON.parse(fs.readFileSync(file)),functions=JSON.parse(fs.readFileSync(p.functionsBefore));
const old=n=>functions.find(f=>f.signature===n).definition;
const replace=(s,a,b)=>{assert(s.includes(a),'Missing exact anchor: '+a.slice(0,100));return s.replace(a,b)};
let core=old('book_fixed_asset_depreciation_unchecked_inventory(integer)');
const start=core.indexOf('  INSERT INTO public.journal_entries ('),end=core.indexOf('  v_audit_snapshot :=',start);assert(start>0&&end>start);
core=core.slice(0,start)+`  INSERT INTO public.journal_entries (transaction_id,ver_nr,account_number,debit,credit,description,date,user_id)
  SELECT v_tx_id,v_ver_nr,r.account_number,r.debit,r.credit,r.description,r.date,v_user_id
  FROM jsonb_to_recordset(public.annual_depreciation_journal_v1(p_fiscal_year,v_depreciation_amount)->'rows')
    AS r(account_number text,debit numeric,credit numeric,description text,date date);

`+core.slice(end);
let preview=old('get_fixed_asset_depreciation_preview(integer)');preview=replace(preview,'AS $function$\nBEGIN','AS $function$\nDECLARE s jsonb;\nBEGIN');preview=replace(preview,'BEGIN RETURN public.inventory_depreciation_state(p_fiscal_year);',`BEGIN
    s:=public.inventory_depreciation_state(p_fiscal_year);
    IF s->>'status'='ready' THEN s:=s||jsonb_build_object('review',public.annual_depreciation_review_v1(p_fiscal_year,s)); END IF;
    RETURN s;`);
let checked=old('book_fixed_asset_depreciation_checked(jsonb)');checked=replace(checked,'DECLARE y integer; state jsonb; result jsonb; previous jsonb;','DECLARE y integer; state jsonb; result jsonb; previous jsonb; reviewed boolean; plan jsonb;');
checked=replace(checked,'  PERFORM public.lock_accounting_year_boundary(auth.uid(),false);',`  reviewed:=p_payload ? 'review_version' OR p_payload ? 'expected_review';
  -- Reviewed calls freeze journal/year facts with the already established gate.
  -- Always first; never upgrade a shared gate acquired by an inner call.
  PERFORM public.lock_accounting_year_boundary(auth.uid(),reviewed);`);
checked=replace(checked,'  y:=(p_payload->>\'fiscal_year\')::integer;',`  IF reviewed AND (p_payload->'review_version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(p_payload->'expected_review') IS DISTINCT FROM 'object'
    OR p_payload->'expected_review'->>'contract' IS DISTINCT FROM 'annual-depreciation-review-v1') THEN
    RAISE EXCEPTION 'Ofullständig eller okänd avskrivningsgranskning. Uppdatera och granska igen.' USING ERRCODE='22023'; END IF;
  y:=(p_payload->>'fiscal_year')::integer;`);
checked=replace(checked,'    RETURN public.book_fixed_asset_depreciation_unchecked_inventory(y);',`    result:=public.book_fixed_asset_depreciation_unchecked_inventory(y);
    IF reviewed THEN RETURN result||public.get_fixed_asset_depreciation_receipt(p_payload); END IF;
    RETURN result;`);
checked=replace(checked,'  state:=public.inventory_depreciation_state(y);',`  IF reviewed THEN
    PERFORM 1 FROM public.tax_rule_parameters WHERE tax_year=y FOR SHARE;
    PERFORM 1 FROM public.fixed_assets WHERE user_id=auth.uid() AND acquisition_date<=make_date(y,12,31)
      AND decision_type='capitalized' ORDER BY id FOR SHARE;
    PERFORM 1 FROM public.fixed_asset_depreciation_runs WHERE user_id=auth.uid() AND fiscal_year<=y ORDER BY fiscal_year FOR SHARE;
  END IF;
  state:=public.inventory_depreciation_state(y);`);
checked=replace(checked,'  result:=public.book_fixed_asset_depreciation_unchecked_inventory(y);\n  IF result',`  IF reviewed THEN
    plan:=public.annual_depreciation_review_v1(y,state);
    IF p_payload->'expected_review' IS DISTINCT FROM plan THEN
      RAISE EXCEPTION 'Granskningsunderlaget har ändrats. Uppdatera och granska igen.' USING ERRCODE='23514'; END IF;
  END IF;
  result:=public.book_fixed_asset_depreciation_unchecked_inventory(y);
  IF result`);
checked=replace(checked,'  RETURN result;\nEND',`  IF reviewed THEN RETURN result||public.get_fixed_asset_depreciation_receipt(p_payload); END IF;
  RETURN result;
END`);
const helpers=`
CREATE FUNCTION public.annual_depreciation_journal_v1(y integer,amount numeric) RETURNS jsonb
LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
 SELECT jsonb_build_object('date',make_date(y,12,31),'description','Årets avskrivning inventarier '||y,
 'debit',amount,'credit',amount,'rows',jsonb_build_array(
 jsonb_build_object('account_number','7830','account_name','Avskrivningar på maskiner och inventarier','debit',amount,'credit',0,'date',make_date(y,12,31),'description','Årets avskrivning inventarier '||y),
 jsonb_build_object('account_number','1220','account_name','Inventarier','debit',0,'credit',amount,'date',make_date(y,12,31),'description','Årets avskrivning inventarier '||y)))
$f$;
REVOKE ALL ON FUNCTION public.annual_depreciation_journal_v1(integer,numeric) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.annual_depreciation_review_v1(y integer,s jsonb) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
 SELECT jsonb_build_object('contract','annual-depreciation-review-v1','version',1,'user_id',auth.uid(),'fiscal_year',y,
 'date',make_date(y,12,31),'signature',s->'signature','basis_amount',s->'basis_amount','depreciation_amount',s->'depreciation_amount',
 'remaining_book_value',(s->>'basis_amount')::numeric-(s->>'depreciation_amount')::numeric,
 'acquisition_total',s->'acquisition_total','prior_depreciation',s->'depreciation_total','method',s->'method',
 'rules',public.get_tax_rule_parameters_for_year(y),'closed_through_year',(SELECT max(year) FROM public.closed_years WHERE user_id=auth.uid()),
 'assets',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'description',name,'acquisition_date',acquisition_date,
 'capitalized_amount',capitalized_amount,'status',status) ORDER BY id),'[]') FROM public.fixed_assets
 WHERE user_id=auth.uid() AND acquisition_date<=make_date(y,12,31) AND decision_type='capitalized'),
 'journal',public.annual_depreciation_journal_v1(y,(s->>'depreciation_amount')::numeric))
$f$;
REVOKE ALL ON FUNCTION public.annual_depreciation_review_v1(integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.get_fixed_asset_depreciation_receipt(p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid(); y integer; r public.fixed_asset_depreciation_runs%ROWTYPE; t public.transactions%ROWTYPE; rows jsonb; v integer; n integer;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR coalesce(p_payload->>'fiscal_year','') !~ '^20[0-9]{2}$' THEN RAISE EXCEPTION 'Ogiltigt kvittounderlag.' USING ERRCODE='22023'; END IF;
 y:=(p_payload->>'fiscal_year')::integer;
 SELECT * INTO r FROM public.fixed_asset_depreciation_runs WHERE user_id=u AND fiscal_year=y;
 IF NOT FOUND THEN RETURN jsonb_build_object('found',false,'matched',false); END IF;
 IF r.audit_snapshot->'confirmedRequest' IS DISTINCT FROM p_payload THEN RETURN jsonb_build_object('found',true,'matched',false); END IF;
 SELECT * INTO t FROM public.transactions WHERE id=r.transaction_id AND user_id=u;
 SELECT jsonb_agg(jsonb_build_object('account_number',account_number,'debit',debit,'credit',credit,'date',date,'description',description) ORDER BY account_number DESC),min(ver_nr),count(DISTINCT ver_nr)
 INTO rows,v,n FROM public.journal_entries WHERE transaction_id=r.transaction_id AND user_id=u;
 IF t.id IS NULL OR t.date IS DISTINCT FROM make_date(y,12,31) OR t.source IS DISTINCT FROM 'fixed_asset_depreciation'
 OR t.amount IS DISTINCT FROM r.depreciation_amount OR NOT coalesce(t.booked,false) OR n<>1 OR v IS NULL OR v<=0
 OR rows IS DISTINCT FROM (SELECT jsonb_agg(value-'account_name' ORDER BY value->>'account_number' DESC) FROM jsonb_array_elements(public.annual_depreciation_journal_v1(y,r.depreciation_amount)->'rows')) THEN
  RETURN jsonb_build_object('found',true,'matched',false); END IF;
 RETURN jsonb_build_object('found',true,'matched',true,'receipt_contract','annual-depreciation-receipt-v1','user_id',u,'request',p_payload,
 'success',true,'depreciation_run_id',r.id,'transaction_id',t.id,'ver_nr',v,'fiscal_year',y,'date',t.date,'basis_amount',r.basis_amount,
 'depreciation_amount',r.depreciation_amount,'method',r.method,'journal',rows);
END $f$;
REVOKE ALL ON FUNCTION public.get_fixed_asset_depreciation_receipt(jsonb) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.get_fixed_asset_depreciation_receipt(jsonb) TO authenticated;
`;
const preflight=functions.filter(f=>['book_fixed_asset_depreciation_checked(jsonb)','get_fixed_asset_depreciation_preview(integer)','book_fixed_asset_depreciation_unchecked_inventory(integer)','inventory_depreciation_state(integer)','lock_inventory_boundary()','lock_accounting_year_boundary(uuid,boolean)'].includes(f.signature)).map(f=>`IF pg_get_functiondef(${"'"+f.signature+"'"}::regprocedure) IS DISTINCT FROM $before$${f.definition}$before$ THEN RAISE EXCEPTION '5W unexpected deployed definition: ${f.signature}'; END IF;`).join('\n');
const sql=`-- KAN-153 5W.2: add exact annual review/receipt; retain native economics and old replay.\nBEGIN;\nDO $pre$ BEGIN\n${preflight}\nEND $pre$;\n${helpers}\n${core};\n${preview};\n${checked};\nCOMMIT;\n`;
const migration='supabase/migrations/20261228110000_kan153_annual_depreciation_review.sql';if(fs.existsSync(migration))fs.copyFileSync(migration,file.replace('preparation.json','migration-draft-'+Date.now()+'.sql'));fs.writeFileSync(migration,sql);fs.writeFileSync(file,JSON.stringify({...p,migration},null,2)+'\n');console.log(JSON.stringify({migration}));
