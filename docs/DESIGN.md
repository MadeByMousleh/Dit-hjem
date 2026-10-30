# Strømblik design system

Updated: 2026-10-29. Applies to Expo web, Android and iOS.

This is Huslyg's design specification. Runtime tokens live in `src/styles/theme.ts`. The dashboard approach (glance cards, no duplicate cards, actionable and friendly copy) is defined in the project skill `.claude/skills/huslyg-design/SKILL.md`; read it before changing the dashboard or adding widgets.

## Colours and surfaces: "Fjordlys"

Calm fjord ink on a pale lichen canvas, white cards and one teal accent. Colour is used for meaning only: the price level (cheap, normal, expensive) and interaction. Cards are not tinted.

| Role | Token | Colour | Use |
| --- | --- | --- | --- |
| Page background | `paper` | `#F1F3EF` | App canvas, scrolling pages, chips and inner tiles |
| Surface | `white` | `#FFFFFF` | Cards, inputs, bottom navigation |
| Main text | `ink` | `#1E2F33` | Headings, body text, values (12.5:1 on canvas) |
| Secondary text | `muted` | `#526367` | Supporting text, units, axis labels (5.6:1 on canvas) |
| Brand accent | `brand` | `#3E8A94` | Decorative accents |
| Action teal | `primary` | `#2D6A73` | Primary buttons, selected tab, progress (white text 6.1:1) |
| Pressed action | `primaryPressed` | `#22545C` | Pressed primary buttons |
| Soft accent | `primarySoft` | `#DCEBEC` | Selected tab tile, secondary button background |
| Border | `line` | `#E2E6E1` | Subtle separators |
| Input border | `inputBorder` | `#7C8A8C` | Visible input boundaries |
| Error | `error` | `#B42318` | Failed operations and invalid fields |
| Error surface | `errorSoft` | `#FFF1F0` | Error message background |

Price levels use the chart palette in `src/styles/chartPalette.ts` for bars and dots. When a price level is written as text, use the darker text versions (`#1F6B45` cheap, `#7A5300` normal, `#A1201A` expensive), which pass 4.5:1 on white and on the canvas.

Users can still choose a soft card background per widget (Dis, Lyng, Mynte, Sol, Skumring, Fjord, Tang). The standard look is white.

## Buttons and interaction states

| Kind | Background | Label / icon | Border |
| --- | --- | --- | --- |
| Primary | Action teal | White | None |
| Primary pressed | Pressed action | White | None |
| Secondary | Soft accent | Action teal | None |
| Secondary pressed | `#C9E0E2` | Action teal | None |
| Quiet / text | Transparent | Action teal | None |
| Destructive | White | Error | Error |

- Minimum touch target: 48 × 48 logical pixels; icon-only controls need an accessible label.
- Standard button: at least 48 high, 20 horizontal padding, 14 corner radius, 16 semibold label.
- Show a progress indicator while saving; prevent duplicate submissions.
- Disabled controls use a neutral surface and muted label, and expose the disabled state to accessibility APIs.
- Web keyboard focus uses a visible 2 px action-teal outline with a 2 px offset.
- Verify normal text contrast of at least 4.5:1 and essential UI boundaries of at least 3:1. Large text may use 3:1.

## Layout, cards and navigation

- Spacing scale: 4, 8, 12, 16, 20, 24, 32 and 48.
- Mobile page padding: 20; card padding: 20; gap between cards: 16.
- Cards use white surfaces, a subtle border and a 24 px radius, with 20 px internal padding. Use spacing to establish hierarchy.
- The UI is completely flat: no shadows, elevation or decorative glow layers; a restrained chart-area fill and gold negative-price markers are deliberate exceptions. Separate content with neutral surfaces and whitespace.
- Inputs use a 12 px radius and a persistent visible label. Place errors below the relevant field.
- Category cards live under **Mit hjem**: El, Varme, Bil, Apparater and Affald. Use one consistent icon treatment.
- Affald opens a dedicated collection page. Notification preferences belong under **Profil → Notifikationer**, using the same row, switch and modal editor as other alerts.
- Bottom navigation uses a white surface, a subtle top divider and a soft-teal selected icon tile. Respect safe-area insets.
- Allow text wrapping and system font scaling. Do not truncate important dates, amounts or error messages.

## Typography

### MobilePay font research

Playtype identifies **Paytype – Mobilepay** as a bespoke typeface commissioned for MobilePay in 2017. MobilePay's established brand guide also names Paytype. This confirms the historical brand typeface, not the exact font in every screen of the latest app redesign.

No publicly licensed Paytype font package or approved font files were found during this research. Do not extract font files from MobilePay's website or app. Using their brand materials as reference does not establish permission to embed their fonts in Strømblik.

**Selected app font: Nunito.** It provides the soft rounded appearance requested by the user and is distributed under the SIL Open Font License. It is our visual alternative, not MobilePay's Paytype. All existing DM Sans body and Fraunces heading references now use Nunito. `src/screens/AppScreen.tsx` loads locally bundled regular (400), medium (500), semibold (600) and bold (700) fonts through `@expo-google-fonts/nunito`.

Use regular for body text, medium for navigation and supporting emphasis, semibold for headings and bold for buttons and important labels. The font licence is included by the package in `LICENSE_FONT`; no runtime Google Fonts request is required.

If the project later chooses licensed Paytype instead:

1. Add the approved fonts and their licence evidence to the repository.
2. Register actual available weights with `expo-font` for both native and web.
3. Centralize font families in the theme and update existing family references; merely loading a font does not change existing screens.
4. Verify Danish characters (`æ`, `ø`, `å`), currency, dates, wrapping and large system text before release.

| Role | Size / line height | Weight |
| --- | --- | --- |
| Page title | 30 / 36 | Semibold |
| Section title | 22 / 28 | Semibold |
| Card title | 18 / 24 | Bold |
| Body | 14 / 20 | Regular |
| Button | 16 / 20 | Semibold |
| Supporting text | 12 / 18 | Regular |
| Eyebrow | 11 / 16 | Bold, restrained letter spacing |

The scale is our specification, not a measurement of MobilePay's app. Use available font weights rather than assuming a custom font includes every weight.

## Icons

Hugeicons **Stroke Rounded** is the intended common icon style. It supports Expo / React Native through `@hugeicons/react-native`, `@hugeicons/core-free-icons` and `react-native-svg` (already installed).

- Normal size: 24; compact controls: 20; stroke width: 1.75–2.
- Use main text colour for neutral icons and action teal for selected controls.
- Use explicit icon imports and a shared app icon component; avoid mixing multiple icon styles on a screen.
- Free Stroke Rounded and paid Pro styles are separate choices. Pro requires its own licence.
- All app icons now render through `src/components/AppIcon.tsx` using Hugeicons Stroke Rounded. Existing semantic icon names map to explicitly imported Hugeicons assets; individual package subpaths avoid importing the full icon catalogue. SVG icons require no icon-font loading. Selected navigation uses the same rounded stroke style with colour/background emphasis.

## References

- [MobilePay button colours](https://www.mobilepay.dk/-/media/mobilepay-global/material-bank-global/brandguidelines/mobilepay-button-guidelines.pdf)
- [Paytype commission, Playtype](https://playtype.com/commission/mobilepay/)
- [Nunito source and licence](https://github.com/google/fonts/tree/main/ofl/nunito)
- [Established MobilePay brand guide](https://mobilepay.fi/-/media/mobilepay-global/material-bank-global/brandguidelines/mobilepay-brandguide.pdf)
- [Current official brand resources](https://brand.vippsmobilepay.com/)
- [Hugeicons React Native documentation](https://hugeicons.com/docs/integrations/react-native/overview)

This guide does not establish authenticated UI verification, native font rendering, or notification delivery. Those require separate checks when implementing the design.
