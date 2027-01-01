BEGIN;

-- KAN-158 / audit 157-15: add only the verified 2027 rule. No historical updates
-- or fallback. A conflicting existing year must fail rather than be overwritten.
-- Verified 2027-01-01:
-- https://www.regeringen.se/pressmeddelanden/2026/09/prisbasbeloppfor-2027-faststallt/
-- https://www.skatteverket.se/foretagochorganisationer/foretagare/enskildnaringsverksamhet/avdragforvardeminskning.4.361dc8c15312eff6fd32110.html
-- https://www.bfn.se/wp-content/uploads/vl06-1-k1enskilda-kons2026.pdf
-- BFNAR 2006:1, 6.30/6.31/6.38: small value < half PBB (non-deductible
-- supplier VAT is added to the threshold), short life <= 3 years, collective
-- book value <= half PBB permits full writeoff. Ordinary main rule: 30%.
INSERT INTO public.tax_rule_parameters (
  tax_year, price_base_amount, rule_version, source_name, source_url,
  source_verified_on, rules
) VALUES (
  2027,
  59600,
  'k1-fixed-assets-pbb-v1-2027',
  'Regeringen prisbasbelopp 2027 / Skatteverket värdeminskning / BFN K1 2026',
  'https://www.regeringen.se/pressmeddelanden/2026/09/prisbasbeloppfor-2027-faststallt/',
  DATE '2027-01-01',
  jsonb_build_object('k1_fixed_assets', jsonb_build_object(
    'small_value_threshold_basis', 'half_price_base_amount',
    'small_value_comparison', 'lt',
    'collective_full_writeoff_threshold_basis', 'half_price_base_amount',
    'collective_full_writeoff_comparison', 'lte',
    'ordinary_declining_balance_percent', 30
  ))
);

COMMIT;
