BEGIN;
DO $pre$ BEGIN IF md5(pg_get_functiondef('public.supplier_year_end_review_plan_v1(jsonb)'::regprocedure))<>'90fddc366aded94c608297ff9bd3febd' THEN RAISE EXCEPTION 'Stale supplier plan preimage'; END IF; END $pre$;
-- Full event payload remains immutable in the audit table. SHA256 binds its complete JSONB value.
-- Readable business fields stay in the plan; prior expected_review trees are not embedded again.
CREATE OR REPLACE FUNCTION public.supplier_year_end_review_plan_v1(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE u uuid:=auth.uid();f jsonb;dt date;i uuid;ctx jsonb;rows jsonb;
BEGIN
 f:=public.supplier_year_end_facts_v1(p_payload);dt:=(f->>'date')::date;i:=(f->>'invoice_id')::uuid;
 SELECT jsonb_build_object('user_id',u,
 'profile',(SELECT jsonb_build_object('vat_status',vat_status,'default_deduction_entitlement',default_deduction_entitlement,'vat_period_type',vat_period_type,'vat_management_from',vat_management_from,'domestic_sales_vat_treatment',domestic_sales_vat_treatment) FROM profiles WHERE id=u),
 'closed_years',(SELECT coalesce(jsonb_agg(year ORDER BY year),'[]') FROM closed_years WHERE user_id=u),
 'payment_account',(SELECT to_jsonb(r) FROM company_payment_account_roles r WHERE user_id=u AND role='business_payment_account'),
 'events',(SELECT coalesce(jsonb_agg((to_jsonb(e)-'request_payload')||jsonb_build_object('request_payload',e.request_payload-'expected_review','request_payload_sha256',encode(sha256(convert_to(e.request_payload::text,'UTF8')),'hex')) ORDER BY e.id),'[]') FROM supplier_year_end_events e WHERE user_id=u AND invoice_id=i),
 'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id),'[]') FROM transactions t WHERE t.user_id=u AND t.id IN(SELECT transaction_id FROM supplier_year_end_events WHERE user_id=u AND invoice_id=i)),
 'journal',(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id),'[]') FROM journal_entries e WHERE e.user_id=u AND e.transaction_id IN(SELECT transaction_id FROM supplier_year_end_events WHERE user_id=u AND invoice_id=i)),
 'attachment_history',(SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h.id),'[]') FROM accounting_attachment_history h WHERE h.user_id=u AND h.supplier_invoice_id=i),
 'vat_periods',CASE WHEN f->>'event_kind' IN ('year_end','year_end_reversal') THEN (SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.id),'[]') FROM vat_periods p WHERE user_id=u AND source='sololedger' AND dt BETWEEN period_start AND period_end) ELSE '[]'::jsonb END) INTO ctx;
 SELECT jsonb_agg(x||jsonb_build_object('account_name',CASE x->>'account_number' WHEN '2440' THEN 'Leverantörsskulder' WHEN '2641' THEN 'Debiterad ingående moms' WHEN '1930' THEN 'Företagskonto' WHEN '6110' THEN 'Kontorsmaterial' WHEN '6212' THEN 'Mobiltelefon' WHEN '6310' THEN 'Företagsförsäkring' WHEN '6540' THEN 'IT-tjänster' WHEN '5910' THEN 'Annonsering' WHEN '5420' THEN 'Programvara' ELSE 'Originalets konto' END) ORDER BY ord) INTO rows FROM jsonb_array_elements(f->'rows') WITH ORDINALITY a(x,ord);
 RETURN jsonb_build_object('contract','supplier-year-end-review-v1','version',1,'action',p_payload->>'action','input',p_payload,'context',ctx,'invoice',f->'invoice','date',dt,'original_ver_nr',f->'original_ver_nr','journal_rows',rows,'total_debit',(SELECT sum((x->>'debit')::numeric) FROM jsonb_array_elements(rows)x),'total_credit',(SELECT sum((x->>'credit')::numeric) FROM jsonb_array_elements(rows)x));
END $function$
;
COMMIT;
