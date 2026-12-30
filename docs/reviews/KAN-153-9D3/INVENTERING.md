# Riktad fixtureinventering före stoppet

14 kompileringsvarianter från 13 skript, inte genomförda produkt-/browserassertions. Inventeringen kördes före de tre rättningarna. Källornas ursprungliga säkerhetskontroller ändrades inte. Kompileringskopiorna bygger endast ursprunglig entry/plugins och deklarationsberoenden; de är inte alternativa regressionsverktyg.

| Ursprunglig fil | Variant | Resultat före rättning | Saknade exporter |
|---|---|---|---|
| `scripts/test-help-center-browser.mjs` | 0 | FAIL_OR_UNSUPPORTED | `previewForeignBooking`, `previewPeriodizedBooking`, `bookPurchaseBookingAttempt`, `closePurchaseBookingAttempt`, `previewOrdinaryBooking`, `buildForeignPurchasePayload` |
| `scripts/test-vat-presentation.mjs` | 0 | PASS_COMPILE_ONLY |  |
| `scripts/test-annual-tax.mjs` | 0 | PASS_COMPILE_ONLY |  |
| `scripts/test-auth-focus.mjs` | 0 | FAIL_OR_UNSUPPORTED | `previewForeignBooking`, `previewPeriodizedBooking`, `bookPurchaseBookingAttempt`, `closePurchaseBookingAttempt`, `previewOrdinaryBooking`, `buildForeignPurchasePayload` |
| `scripts/test-ne-account-coverage.mjs` | 0 | PASS_COMPILE_ONLY |  |
| `scripts/test-ne-account-coverage.mjs` | 1 | PASS_COMPILE_ONLY |  |
| `scripts/test-fixed-asset-panel.mjs` | 0 | FAIL_OR_UNSUPPORTED | `previewFixedAssetAcquisition`, `bookPurchaseBookingAttempt`, `closePurchaseBookingAttempt`, `buildFixedAssetAcquisitionPayload` |
| `scripts/test-fixed-asset-presentation.mjs` | 0 | FAIL_OR_UNSUPPORTED | `previewFixedAssetAcquisition`, `bookPurchaseBookingAttempt`, `closePurchaseBookingAttempt`, `buildFixedAssetAcquisitionPayload` |
| `scripts/test-year-end-guide.mjs` | 0 | FAIL_OR_UNSUPPORTED | `previewForeignBooking`, `previewPeriodizedBooking`, `bookPurchaseBookingAttempt`, `closePurchaseBookingAttempt`, `previewOrdinaryBooking`, `buildForeignPurchasePayload` |
| `scripts/test-ui-round.mjs` | 0 | FAIL_OR_UNSUPPORTED | `previewCustomerInvoiceReview`, `previewCustomerInvoiceReceivables`, `submitInvoiceBookingAttempt`, `buildCustomerInvoicePayload`, `getCustomerInvoiceReviewReceipt` |
| `scripts/test-standard-booking-browser.mjs` | 0 | FAIL_OR_UNSUPPORTED | `previewForeignBooking`, `previewPeriodizedBooking`, `bookPurchaseBookingAttempt`, `closePurchaseBookingAttempt`, `previewOrdinaryBooking`, `previewSupplierYearEndReview`, `buildForeignPurchasePayload` |
| `scripts/test-economic-action-invoice-browser.mjs` | 0 | PASS_COMPILE_ONLY |  |
| `scripts/test-purchase-booking-browser.mjs` | 0 | FAIL_OR_UNSUPPORTED | `previewFixedAssetAcquisition` |
| `scripts/test-invoice-booking-browser.mjs` | 0 | FAIL_OR_UNSUPPORTED | `previewCustomerInvoiceReview`, `previewCustomerInvoiceReceivables`, `getCustomerInvoiceReviewReceipt` |

Fem kompileringsvarianter utan motsvarande exportfel är inte bevis för godkända produktassertions. Help/auth/year har därefter fått isolerade fullständiga prov enligt README. Sex övriga bekräftade interfacefel kvarstår orättade när stoppregeln utlöstes. Dessa ska återupptas först efter projektledarens beslut.

Separata avgränsningar:

- `scripts/test-accounting-load-ui.mjs`: No top-level build variable; source reviewed separately, no fabricated compile PASS
- `scripts/test-kan141-client.mjs`: Original candidate gate preserved; static interface inspection only, no derived bundle execution

KAN-141 är endast läsande inventerat. Ingen kandidataktivering, gateändring eller körning av en gatefri motsvarighet. Äldre bokningsfixturer behöver matcha verklig granskning/bekräftelse och aktuell profilkontext; att lägga generella lyckade svar skulle kunna dölja produktfel. Inga sådana svar infördes.
