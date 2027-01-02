import type { ProfileDraftFields } from './profileSettingsDraft'

export const profileDraftColumns = {
  companyName: 'company_name', orgNr: 'org_nr', vatNumber: 'vat_number',
  vatStatus: 'vat_status', vatPeriodType: 'vat_period_type', vatManagementFrom: 'vat_management_from',
  domesticSalesVatTreatment: 'domestic_sales_vat_treatment', foreignPurchaseReporting: 'foreign_purchase_reporting',
  defaultDeductionEntitlement: 'default_deduction_entitlement',
} as const
export type ProfileColumn = typeof profileDraftColumns[keyof typeof profileDraftColumns]
export type ProfileSaveBase = Record<ProfileColumn, string | null>
const vatColumns = Object.values(profileDraftColumns).filter(column => !['company_name', 'org_nr'].includes(column))

export function profileSaveBase(profile: ProfileSaveBase): ProfileSaveBase {
  return Object.fromEntries(Object.values(profileDraftColumns).map(column => [column, profile[column]])) as ProfileSaveBase
}

// The UPDATE predicate is a compare-and-set, not a read followed by a blind write.
// VAT facts form one consistency group; a name edit need not overwrite/reject them.
export function buildProfilePatch(fields: Partial<ProfileDraftFields>, base: ProfileSaveBase, values: ProfileSaveBase) {
  const patch: Partial<ProfileSaveBase> = {}
  for (const [field, column] of Object.entries(profileDraftColumns)) {
    if (Object.hasOwn(fields, field) && values[column] !== base[column]) patch[column] = values[column]
  }
  if ('vat_status' in patch && values.vat_status !== 'registered') {
    patch.vat_period_type = null
    patch.vat_management_from = null
  }
  const expected: Partial<ProfileSaveBase> = {}
  const columns = Object.keys(patch) as ProfileColumn[]
  for (const column of columns) expected[column] = base[column]
  if (columns.some(column => vatColumns.includes(column))) {
    for (const column of vatColumns) expected[column] = base[column]
  }
  return { patch, expected }
}
