# Public website: hourly prices, forecasts and day selection

28 October 2026. Published to huslyg.dk and dit-hjem-five.vercel.app as
`dpl_HdPajrhY74LQFGs7e2LP8ZMMXNJ7`, READY in fra1. Rollback deployment:
`dpl_5YvD3XNz21Rzx9FV52omrmdojjxn`. This supersedes the published-price-only
description in HUSLYG-SERVER-PRICE-PAGE.md.

The website now uses the app's existing public forecast service. Hourly official
bars average four quarter-hour prices; forecast bars use the provider's hourly
estimate directly. Forecasts have diagonal stripes, a Ca. label and, where
applicable, Under indkøring. Published prices always take priority. No forecast
is expanded into invented quarter-hour prices. Forecast days have 23/24/25
hourly table rows; published days retain the detailed quarter-hour table.

Public colors use the app's default total-price limits: green below 1.50 kr/kWh,
orange from 1.50 to below 2.00, red from 2.00; negative prices retain gold.
The legend explains these defaults. The public site does not read account
preferences. Forecast attribution covers Elpriser.dk, Energinet, ECMWF and
CC BY 4.0; the site describes estimates and tariff adjustments.

Seven dated buttons identify published, forecast and unavailable days. Client
day changes use already fetched data. Both data requests run concurrently;
published prices render before a slow forecast completes. Failed, stale or
malformed forecasts do not remove published prices. Supplier changes and
refreshes cancel obsolete requests. The server also renders forecast prices
and the seven GET form buttons, supporting browsing without JavaScript.
ISO day queries are bounded to today through six days ahead. Invalid selections
return 400/no-store. Existing successful HTML caching remains s-maxage=60.

Four runtime files changed: public/elpriser.html, public/landing/prices.mjs,
public/landing/guides.css and src/services/public-price-page.mjs. The existing
forecast handler, database, Auth, API guards, tariff calculations and five cron
definitions were retained. All 402 deployed source hashes were verified.

Validation passed:

- Price calculation, hourly aggregation, SSR and forecast tests, including
  DST days, thresholds, official precedence, incomplete/stale data and fallback.
- Actual component Chrome checks for hover/touch/keyboard, seven dated buttons,
  cached day changes, early published rendering, no-JavaScript forms and
  320/390/768/1440px layouts; existing guide interactions also pass.
- Live DK1/N1 and DK2/Radius forecasts: 24 hourly values on 30 October exactly
  match the public app forecast response, with forecasts available through
  3 November at verification. This is a data-availability snapshot.
- Live desktop and emulated mobile use, initial HTML, sources, both domains,
  production Auth, protected API guards, old assets/download and cron settings.

Evidence is under ignored `.tmp/huslyg-public-forecast-release/`. Physical phone
interaction, forecast accuracy and search ranking were not measured. No native
APK was built. Repository changes remain local; publication is a separate
verified action from Git commit/push.
