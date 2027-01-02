import assert from 'node:assert/strict'
import { buildProfilePatch, profileSaveBase } from '../src/lib/profileSettingsPatch.ts'
import { changeProfileDraft, clearSavedDraftFields } from '../src/lib/profileSettingsDraft.ts'

const base = profileSaveBase({ company_name: 'Initial', org_nr: null, vat_number: null,
  vat_status: 'registered', vat_period_type: 'quarter', vat_management_from: '2026-01-01',
  domestic_sales_vat_treatment: 'taxable', foreign_purchase_reporting: 'required', default_deduction_entitlement: 'full' })
const name = buildProfilePatch({ companyName: 'New', newPassword: 'never-persist', owner_private_payment: '2018' }, base, { ...base, company_name: 'New' })
assert.deepEqual(name, { patch: { company_name: 'New' }, expected: { company_name: 'Initial' } })
const nil = buildProfilePatch({ orgNr: '123' }, base, { ...base, org_nr: '123' })
assert.deepEqual(nil.expected, { org_nr: null })
assert.deepEqual(buildProfilePatch({ companyName: 'Initial' }, base, base).patch, {})
const vat = buildProfilePatch({ defaultDeductionEntitlement: 'none' }, base, { ...base, default_deduction_entitlement: 'none' })
assert.deepEqual(vat.patch, { default_deduction_entitlement: 'none' })
assert.equal(vat.expected.vat_status, 'registered')
assert.equal(vat.expected.foreign_purchase_reporting, 'required')
assert.equal(vat.expected.vat_period_type, 'quarter')
assert.equal(vat.expected.vat_management_from, '2026-01-01')
assert.equal(vat.expected.vat_number, null)
const stop = buildProfilePatch({ vatStatus: 'not_registered', foreignPurchaseReporting: 'not_required' }, base,
  { ...base, vat_status: 'not_registered', foreign_purchase_reporting: 'not_required', vat_period_type: null, vat_management_from: null })
assert.deepEqual(stop.patch, { vat_status: 'not_registered', foreign_purchase_reporting: 'not_required', vat_period_type: null, vat_management_from: null })
// First-edit facts survive same-owner refresh, edits during save and navigation.
const first = changeProfileDraft(null, 'A', 'companyName', 'New', base)
const newer = changeProfileDraft(first, 'A', 'companyName', 'Newest', { ...base, company_name: 'Changed elsewhere' })
assert.deepEqual(newer.profileBase, base)
assert.deepEqual(clearSavedDraftFields(newer, 'A', first.fields), newer)
assert.equal(changeProfileDraft(newer, 'B', 'newPassword', 'unused').profileBase, undefined)
const roles = changeProfileDraft(first, 'A', 'owner_private_payment', '2018', base)
assert.equal(clearSavedDraftFields(roles, 'A', first.fields)?.profileBase, undefined)
assert.equal(clearSavedDraftFields(first, 'A', first.fields), null)
console.log('PASS intended fields, nullable comparisons, VAT consistency group, reset pair, original facts and draft/owner races')
