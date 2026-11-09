# Capturas de pantallas con Playwright

Fecha: 2026-11-07T08:31:15.640Z. Viewport: 390 × 844.

Se capturó la versión web de Expo en Chromium. El splash mostrado es el splash React del onboarding; el splash nativo del sistema operativo no está disponible en Playwright.
Los roles usan las cuentas demo incorporadas en la aplicación. Las rutas con datos de servidor ausentes muestran su estado real de carga, vacío o error.
Las fotografías remotas de viviendas pueden aparecer como fondos de reserva porque el entorno de captura no tuvo acceso a sus servidores de imágenes. Las cuatro imágenes locales del carrusel están capturadas por separado.

| Rol | Pantalla | Ruta | URL final | Capturas | Errores |
| --- | --- | --- | --- | --- | --- |
| guest | splash | `/onboarding` | `/onboarding/` | [00-splash.png](./00-splash.png) | 0 |
| guest | onboarding-1 | `/onboarding` | `/onboarding/` | [01-onboarding-1.png](./01-onboarding-1.png) | 0 |
| guest | onboarding-2 | `/onboarding` | `/onboarding/` | [02-onboarding-2.png](./02-onboarding-2.png) | 0 |
| guest | onboarding-3 | `/onboarding` | `/onboarding/` | [03-onboarding-3.png](./03-onboarding-3.png) | 0 |
| guest | explore | `/explore` | `/explore` | [explore.png](./explore.png), [explore-bottom.png](./explore-bottom.png) | 0 |
| guest | map | `/map` | `/map` | [map.png](./map.png) | 0 |
| guest | property | `/property/malabo-modern-1` | `/property/malabo-modern-1` | [property.png](./property.png), [property-bottom.png](./property-bottom.png) | 0 |
| guest | property-valuation | `/property/valuation/malabo-modern-1` | `/property/valuation/malabo-modern-1` | [property-valuation.png](./property-valuation.png) | 0 |
| guest | contact | `/contact` | `/contact` | [contact.png](./contact.png) | 0 |
| guest | legal-help | `/legal/help` | `/legal/help` | [legal-help.png](./legal-help.png), [legal-help-bottom.png](./legal-help-bottom.png) | 0 |
| guest | legal-privacy | `/legal/privacy` | `/legal/privacy` | [legal-privacy.png](./legal-privacy.png), [legal-privacy-bottom.png](./legal-privacy-bottom.png) | 0 |
| guest | legal-terms | `/legal/terms` | `/legal/terms` | [legal-terms.png](./legal-terms.png), [legal-terms-bottom.png](./legal-terms-bottom.png) | 0 |
| guest | login | `/login` | `/login` | [login.png](./login.png), [login-bottom.png](./login-bottom.png) | 0 |
| guest | register | `/register` | `/register` | [register.png](./register.png) | 0 |
| guest | forgot-password | `/forgot-password` | `/forgot-password` | [forgot-password.png](./forgot-password.png) | 0 |
| guest | verify | `/verify` | `/verify` | [verify.png](./verify.png) | 0 |
| guest | reset-password | `/reset-password` | `/reset-password` | [reset-password.png](./reset-password.png) | 0 |
| guest | auth-callback | `/auth/callback` | `/login` | [auth-callback.png](./auth-callback.png), [auth-callback-bottom.png](./auth-callback-bottom.png) | 0 |
| guest | not-found | `/ruta-inexistente` | `/ruta-inexistente` | [not-found.png](./not-found.png) | 0 |
| client | saved | `/saved` | `/saved` | [saved.png](./saved.png) | 0 |
| client | messages | `/messages` | `/messages` | [messages.png](./messages.png) | 0 |
| client | profile | `/profile` | `/profile` | [profile.png](./profile.png), [profile-bottom.png](./profile-bottom.png) | 0 |
| client | profile-activity | `/profile?tab=activity` | `/profile` | [profile-activity.png](./profile-activity.png) | 0 |
| client | profile-contracts | `/profile?tab=contracts` | `/profile` | [profile-contracts.png](./profile-contracts.png) | 0 |
| client | profile-payments | `/profile?tab=payments` | `/profile` | [profile-payments.png](./profile-payments.png), [profile-payments-bottom.png](./profile-payments-bottom.png) | 0 |
| client | profile-settings | `/profile?tab=settings` | `/profile` | [profile-settings.png](./profile-settings.png), [profile-settings-bottom.png](./profile-settings-bottom.png) | 0 |
| client | settings | `/settings` | `/settings` | [settings.png](./settings.png) | 0 |
| client | notifications | `/notifications` | `/notifications` | [notifications.png](./notifications.png) | 0 |
| client | visits | `/visits` | `/visits` | [visits.png](./visits.png) | 0 |
| client | visit-property | `/visit/malabo-modern-1` | `/visit/malabo-modern-1` | [visit-property.png](./visit-property.png) | 0 |
| client | become-owner | `/become-owner` | `/become-owner` | [become-owner.png](./become-owner.png) | 0 |
| client | wallet-link | `/wallet-link` | `/profile` | [wallet-link.png](./wallet-link.png), [wallet-link-bottom.png](./wallet-link-bottom.png) | 0 |
| client | payment-success | `/payment/success` | `/payment/success` | [payment-success.png](./payment-success.png) | 0 |
| client | payment-failed | `/payment/failed` | `/payment/failed` | [payment-failed.png](./payment-failed.png) | 0 |
| client | chat | `/chat/demo-conversation` | `/chat/demo-conversation` | [chat.png](./chat.png) | 0 |
| client | encounters | `/encounters/demo-conversation` | `/encounters/demo-conversation` | [encounters.png](./encounters.png) | 0 |
| client | public-user | `/users/owner-elena` | `/users/owner-elena` | [public-user.png](./public-user.png) | 0 |
| owner | profile-owner | `/profile` | `/profile` | [profile-owner.png](./profile-owner.png), [profile-owner-bottom.png](./profile-owner-bottom.png) | 0 |
| owner | owner-home | `/owner` | `/owner` | [owner-home.png](./owner-home.png), [owner-home-bottom.png](./owner-home-bottom.png) | 0 |
| owner | owner-properties | `/owner/properties` | `/owner/properties` | [owner-properties.png](./owner-properties.png) | 0 |
| owner | owner-property-create | `/owner/property/create` | `/owner/property/create` | [owner-property-create.png](./owner-property-create.png) | 0 |
| owner | owner-property-edit | `/owner/property/malabo-modern-1` | `/owner/property/malabo-modern-1` | [owner-property-edit.png](./owner-property-edit.png), [owner-property-edit-bottom.png](./owner-property-edit-bottom.png) | 0 |
| owner | owner-property-ownership | `/owner/property/ownership/malabo-modern-1` | `/owner/property/ownership/malabo-modern-1` | [owner-property-ownership.png](./owner-property-ownership.png), [owner-property-ownership-bottom.png](./owner-property-ownership-bottom.png) | 0 |
| owner | owner-contract-template | `/owner/contract-template/malabo-modern-1` | `/owner/contract-template/malabo-modern-1` | [owner-contract-template.png](./owner-contract-template.png), [owner-contract-template-bottom.png](./owner-contract-template-bottom.png) | 0 |
| owner | owner-requests | `/owner/requests` | `/owner/requests` | [owner-requests.png](./owner-requests.png) | 0 |
| owner | owner-contracts | `/owner/contracts` | `/owner/contracts` | [owner-contracts.png](./owner-contracts.png) | 0 |
| owner | owner-payments | `/owner/payments` | `/owner/payments` | [owner-payments.png](./owner-payments.png), [owner-payments-bottom.png](./owner-payments-bottom.png) | 0 |
| owner | owner-subscription | `/owner/subscription` | `/owner/subscription` | [owner-subscription.png](./owner-subscription.png) | 0 |
| owner | owner-traveler-report | `/owner/traveler-report/demo-contract` | `/owner/traveler-report/demo-contract` | [owner-traveler-report.png](./owner-traveler-report.png) | 0 |
| admin | profile-admin | `/profile` | `/profile` | [profile-admin.png](./profile-admin.png), [profile-admin-bottom.png](./profile-admin-bottom.png) | 0 |
| admin | admin-home | `/admin` | `/admin` | [admin-home.png](./admin-home.png), [admin-home-bottom.png](./admin-home-bottom.png) | 0 |
| admin | admin-bank-transfers | `/admin/bank-transfers` | `/admin/bank-transfers` | [admin-bank-transfers.png](./admin-bank-transfers.png) | 0 |
| admin | admin-owner-requests | `/admin/owner-requests` | `/admin/owner-requests` | [admin-owner-requests.png](./admin-owner-requests.png) | 0 |
| admin | admin-ownership | `/admin/ownership` | `/admin/ownership` | [admin-ownership.png](./admin-ownership.png) | 0 |
| admin | admin-properties | `/admin/properties` | `/admin/properties` | [admin-properties.png](./admin-properties.png) | 0 |
| admin | admin-users | `/admin/users` | `/admin/users` | [admin-users.png](./admin-users.png) | 0 |

El detalle de respuestas, desbordes horizontales y errores de JavaScript está en [manifest.json](./manifest.json).

## Estados adicionales

| Rol | Estado | Captura | Resultado |
| --- | --- | --- | --- |
| owner | wizard-step-01-basic | [wizard-step-01-basic.png](./wizard-step-01-basic.png) | OK |
| owner | wizard-step-02-location | [wizard-step-02-location.png](./wizard-step-02-location.png) | OK |
| owner | wizard-step-03-price | [wizard-step-03-price.png](./wizard-step-03-price.png) | OK |
| owner | wizard-step-04-features | [wizard-step-04-features.png](./wizard-step-04-features.png) | OK |
| owner | wizard-step-05-amenities | [wizard-step-05-amenities.png](./wizard-step-05-amenities.png) | OK |
| owner | wizard-step-06-photos | [wizard-step-06-photos.png](./wizard-step-06-photos.png) | OK |
| owner | wizard-step-07-preview | [wizard-step-07-preview.png](./wizard-step-07-preview.png) | OK |
| owner | wizard-step-08-publication | [wizard-step-08-publication.png](./wizard-step-08-publication.png) | OK |
| client | profile-edit | [profile-edit.png](./profile-edit.png) | OK |
| guest | promo-publish | [promo-publish.png](./promo-publish.png) | OK |
| owner | promo-feature | [promo-feature.png](./promo-feature.png) | OK |
| guest | promo-map | [promo-map.png](./promo-map.png) | OK |
| guest | promo-help | [promo-help.png](./promo-help.png) | OK |
