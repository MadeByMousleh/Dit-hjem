---
name: huslyg-design
description: Huslyg's own design approach for the app's dashboard (Overblik) and its widget cards. Use whenever you design, add, change or review a dashboard card, widget, overview screen, greeting or summary message in the Huslyg / Strømblik app (this repository), or when the user asks to make an app screen cleaner, calmer, more actionable or more like the redesigned dashboard. Use it together with the general app-design skill; this skill wins where they differ. Not for the public landing page or other web pages.
metadata:
  version: "1.0.0"
  scope: Huslyg app dashboard and glance widgets
---

# Huslyg design: calm, clear, useful

The Huslyg dashboard should feel like a calm planner app (Tiimo is the reference the owner chose), not like a meter readout. A person should glance at it for two seconds and know: how is it going, and is there anything I should do?

Read `docs/DESIGN.md` for tokens and typography. This skill defines how cards behave and what they say.

## 1. The five rules

1. **One card answers one question.** If two cards answer the same question, keep the better one. Never show the same number twice on the dashboard.
2. **The card explains itself.** Title in plain words, one big value, one picture. No footnotes, source lines or "inkl. moms" text on the dashboard. Details live on the detail page that the card opens.
3. **Tell the user what to do.** Prefer "Vent til kl. 02, så er den 57 % billigere" over "Billigste time 02:00–03:00".
4. **Be friendly and personal.** Greet by first name, compare with the user's own normal, translate numbers into something tangible.
5. **Calm colour.** White cards on the pale canvas. Colour only for meaning: price level and the one teal accent. No tinted cards by default, no gradients, no shadows.

## 2. Questions the dashboard answers

Each card owns one question. Before adding a card, name its question and check that no other card owns it.

| Question | Card | Title | Value | Picture |
|---|---|---|---|---|
| Is power cheap or expensive now, and how do today and the next days look? | `priceChart` | Elpris | Selected price + "Lige nu" or "Kl. 18" + level pill | The interactive `PriceChart` in `glance` mode: tap or hold-and-drag a bar to choose an hour, arrows to the next day with forecast ("Prognose" pill). Now is one small ink dot (6 px) just above the current bar; past hours are faded. No badges, outlines or source text on the card |
| When should I run the dishwasher, wash or charge? | `cheapest` | Bedste tid | "02–05", "Nu", "Vent" | "I nat" + saving chip on one line; a quiet line with small appliance icons only when it is a good time. Never button-like tiles for things that can not be tapped |
| How did yesterday go? | `latest` | I går | kWh | Chip versus a normal day, kettle comparison |
| How is the month going? | `budget` (or `month` without budget) | Month name | kWh used | Ring with % of budget, days left, where it ends |

Duplicates are hidden on the dashboard, not unpinned: `price` is covered by `priceChart`, and `month` is covered by `budget`. Keep the user's pins and order intact; when reordering, add hidden ids back at the end (see `PinnedElectricityWidgets`).

## 3. Card anatomy

```
+------------------------------------------+
| [icon]  Title in plain words             |   icon chip 32 px on canvas colour
|                                          |
| 2,09 kr/kWh nu               ( • Dyr )   |   value 34 px bold + unit + one chip
|                                          |
| ▁▂▂▃▅▃▂▂▁▂▃▅▇█▆▄▃▂                       |   one picture: bars, ring, meter, timeline
| 00     06     12     18     24           |
+------------------------------------------+
```

- White card, radius 28, padding 20, gap about 10. Height follows the content on the dashboard.
- Title: 1 to 3 words, a time or a name, never a description. Good: "I går", "Oktober", "Bedste tid", "Elpris i dag". Bad: "Seneste dags forbrug", "Billigste kommende time".
- Value: one number, Nunito bold 34 (28 in small cards), tabular figures, unit in muted semibold 14.
- At most one chip and one short line of supporting text. A chip states a verdict ("Dyr", "9 % over normalt", "Holder: ender på 353 kWh"), not an explanation.
- One picture that makes the value obvious without reading: bars for a day, a ring for a budget, a meter for a level, a timeline for a time window, a bar for month progress.
- The settings icon is hidden at rest on the dashboard. The pencil button in the header opens edit mode (`DashboardEditor`): one list with remove, move up/down and "Tilføj kort"; tapping a row opens a sheet with only that card's choices (size as "Hel bredde / Halv bredde", price as "Det du betaler / Kun spotpris", price limits drawn as a cheap/normal/expensive scale, colour). No text-colour or grid-span choices in the sheet.
- Nothing may look tappable unless it is.
- Small (half-width) cards pair two by two. A small card without a small neighbour takes the full width.

## 4. Writing the words

- Danish, du-form, sentence case, short sentences. No jargon: "strøm", not "elektricitet"; "billig", "normal", "dyr".
- Times as "kl. 02" or "02–05", Copenhagen time. Prices as "2,09 kr/kWh" with two decimals. Energy with one decimal at most. A non-breaking space between number and unit.
- Relative time beats dates: "I går", "i nat", "i aften", "i morgen".
- Verdict first, then the action: "Strømmen er dyr lige nu. Vent til kl. 02 i nat, så er den 57 % billigere."
- When there is nothing to do, say so kindly: "Et godt tidspunkt til vask og opladning." or "Billigere bliver det ikke de næste timer."
- No emoji, no exclamation marks, no guilt. "9 % over normalt" is information, not a warning.

## 5. Friendly and fun, but honest

Friendly content must be true and traceable to data the app already has.

- **Greeting:** "God morgen / formiddag / eftermiddag / aften / nat, <first name>" from the Copenhagen hour, with the date above it.
- **Header message and "Bedste tid":** both come from `priceAdvice` in `src/utils/priceAdvice.ts`, so they can never disagree. It uses the cheapest 3-hour block in the next 24 hours of official prices (never forecasts) and has four outcomes: wait (at least 10 % cheaper later), now (cheap and nothing cheaper ahead), expensive (say so and suggest waiting; mention that tomorrow's prices come around 13:00 when they are not out yet) and normal. Never call an expensive hour a good time. `node scripts/test-price-advice.mjs` covers these cases.
- **Compare with the user's own normal:** "normal" is this month's average day up to the last complete day. Within ±5 % say "Som en normal dag".
- **Tangible equivalents:** one per card at most, with a documented constant in code. Current constant: one kettle of water (1 litre to the boil) is about 0.1 kWh. Add new equivalents only with a sourced, conservative constant and approximate wording ("det samme som", "ca.").
- **Never:** advice based on forecast prices, invented savings in kroner without real consumption, rankings against other households, streaks or badges that pressure the user.
- Missing data shows as a gap or "Afventer målinger", never as zero.
- Keep interaction that users rely on. A calmer look must not remove day navigation, forecasts or choosing a bar in the price chart.
- Show "now" as discreetly as possible: one small ink dot (6 px) just above the current bar or point, and fade what has passed (opacity about 0.35). No "NU" badges, vertical lines, outlined bars or arrows. The owner rejected both the badge and the line.
- No small print on dashboard cards: no source lines, VAT notes or grid company text, even at 11 px. Credits (Energinet, Elpriser.dk, CC BY 4.0) and price conditions live on the full price chart on the El page.

## 6. Loading

- Never block the screen on the network. Show what is saved at once, then refresh quietly.
- Prices: saved on the phone and valid until new prices can exist (they cover the rest of today, and before 13:00 also without tomorrow). After 13:00 without tomorrow, check at most every 15 minutes. Old saved prices that still cover the current hour are shown while newer ones load (`peekSavedPrices`, `pricesAreFresh` in `src/prices.ts`).
- Grid supplier: remembered in the account profile (`home_profile.resolvedGridSupplier`, also on the phone) and shown at once; looked up again in the background at most once a day, and at once when the address changes.
- While a card waits, show a grey skeleton in the card's own shape with a soft pulse (`LoadingState`, chart variant for the price card), and grey lines in place of the header sentence. No spinners, no "ikke klar endnu" text, no notice banners while loading. A notice only appears for a real failure.

## 7. Colour use

- Canvas `paper` `#F1F3EF`, cards `white`, text `ink` `#1E2F33` and `muted` `#526367`, accent `primary` `#2D6A73`. All tokens are in `src/styles/theme.ts`.
- Price level: bars and dots use `chartPalette` (cheap, normal, expensive). Text uses the darker versions `#1F6B45`, `#7A5300`, `#A1201A` so it passes 4.5:1.
- Chips and inner tiles use the canvas colour on white cards.
- Red is for "over" or "expensive" only; green for "under", "cheap" or "holder". Never colour alone: the chip always has a word or an arrow.
- New colours need a contrast check (4.5:1 text, 3:1 graphics) against white and the canvas.

## 8. Where the code lives

| File | Role |
|---|---|
| `src/components/DashboardOverview.tsx` | Dashboard header (date, greeting, settings button), header message, widget list, empty state |
| `src/components/WidgetGlance.tsx` | Glance content per card, titles, icons, constants |
| `src/utils/priceAdvice.ts` | `bestWindow`, `priceAdvice`, `dashboardMessage`: pure, tested advice logic |
| `src/components/DashboardEditor.tsx` | Edit mode list and per-card settings sheet |
| `src/components/PriceChart.tsx` | Interactive price chart; `glance` prop gives the dashboard look |
| `src/components/ElectricityWidgets.tsx` | Card shell; `glance` mode is used on the dashboard grid; duplicate hiding and content-driven heights in `PinnedElectricityWidgets` |
| `src/utils/widgetAppearance.ts` | Optional user backgrounds; standard is white |
| `src/styles/theme.ts`, `src/styles/chartPalette.ts` | Tokens |

| `src/components/HeatingPage.tsx` | Varme page under Mit hjem: title, header message, cards I år, I går, Afkøling, then Temperatur chart and connection |
| `src/components/WasteCollectionCard.tsx`, `src/utils/wasteAdvice.ts` | Affald page: sentence, Næste tømning, Senere, Påmindelse; clean container names from raw provider names; tested by `scripts/test-waste-advice.mjs` |
| `src/utils/heatAdvice.ts` | Pure heat numbers and words (`heatOverview`, `heatMessage`, verdicts, kWh/MWh); tested by `scripts/test-heat-advice.mjs` |
| `src/components/PageCard.tsx`, `HeatingUsageCard.tsx`, `HeatingConnection.tsx` | Shared heat card shell, Forbrug chart, login and customer details |

The heat page follows this skill: it compares with the supplier's expected use for the same measured days, and cooling with the user's own last 30 days, never a fixed target. Preview: `node scripts/preview-heating-browser.mjs <installed-playwright-index.mjs> .tmp/heating-preview`.

The El page (`ElectricityPage.tsx`, words in `src/utils/electricityAdvice.ts`) follows this style. The widget catalogue still uses the older detailed card style.

## 9. Adding or changing a card

1. Name the question the card answers. Check the table in section 2; if another card owns it, improve that card instead.
2. Decide the title (1 to 3 words), the value, the one picture and at most one chip.
3. Use only data the app already has. If the card needs new data, add a typed field to the widget data in `useElectricityWidgetData` and handle missing values.
4. Build the content in `WidgetGlance.tsx`, wire the title in `glanceTitle`, and give it an icon in `glanceIcon`.
5. Write an accessibility label that says the picture in words (for example "80 procent af budgettet brugt").
6. Check the states: loading, no data, partial month, budget not set, prices not published, very long numbers, the largest font size.
7. Verify (section 10) and compare with the previous screenshot.

## 10. Verify

- `npx tsc --noEmit --allowJs false`
- `node scripts/test-price-advice.mjs`
- Screenshot the dashboard with synthetic data at phone width:
  `node scripts/preview-dashboard-browser.mjs <installed-playwright-index.mjs> .tmp/dashboard-preview`
  It renders the real components through React Native Web, blocks all external requests, taps a price bar and the next-day arrow, opens edit mode and the price sheet, renders the loading state, and writes `after-390.png`, `after-390-full.png`, `after-price-card.png`, `after-edit.png`, `after-edit-sheet.png` and `after-loading.png`. Look at the images before reporting.
- Browser screenshots are not phone proof. Native fonts, gestures, safe areas and real data need an APK on a device. Say which checks actually ran.

## 11. Before and after examples

| Before | After | Why |
|---|---|---|
| "Elpris nu" card and "Elpriser" chart card | One "Elpris i dag" card with the price now on top | Same question, one card |
| "Billigste time 04:00–05:00, 30. oktober, Ca. 0,87 kr./kWh" | "Bedste tid: 02–05 i nat, 57 % billigere" + Vask, Opvask, Elbil | Tells what to do and why |
| "Seneste forbrug 12,4 kWh, 28. oktober, Ca. 24,50 kr." | "I går 12,4 kWh, 9 % over normalt, det samme som at koge 124 kander vand" | Personal and tangible |
| "Denne måned" card and "Månedsbudget" card | One month card with a ring, days left and "Holder: ender på 353 kWh" | Same question, one verdict |
| Four footnote lines about source, VAT and grid company | Nothing on the dashboard; shown on the price detail page | The card explains itself |
