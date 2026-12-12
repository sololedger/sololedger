REVOKE EXECUTE ON FUNCTION
  public.is_admin(),
  public.enforce_domestic_sales_vat_treatment(),
  public.enforce_manual_equipment_purchase_redirect()
FROM PUBLIC RESTRICT;
