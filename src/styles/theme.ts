export const colors = {
  // "Fjordlys": calm fjord ink on a pale lichen canvas, white cards and one teal accent; see docs/DESIGN.md.
  ink: "#1E2F33",
  muted: "#526367",
  paper: "#F1F3EF",
  white: "#FFFFFF",
  mint: "#DCEBEC",
  coral: "#B42318",
  yellow: "#8A79D6",
  line: "#E2E6E1",
  navy: "#1E2F33",
  brand: "#3E8A94",
  primary: "#2D6A73",
  primaryPressed: "#22545C",
  primarySoft: "#DCEBEC",
  inputBorder: "#7C8A8C",
  error: "#B42318",
  errorSoft: "#FFF1F0",
  violet: "#8A79D6",
  dustyViolet: "#526367",
  lightBlue: "#32E6FF",
  turquoise: "#00FFD7",
  surfaceMuted: "#F1F3EF",
} as const;


export const dkTime = new Intl.DateTimeFormat("da-DK", {
  timeZone: "Europe/Copenhagen",
  hour: "2-digit",
  minute: "2-digit",
});

export const dkDay = new Intl.DateTimeFormat("da-DK", {
  timeZone: "Europe/Copenhagen",
  weekday: "long",
  day: "numeric",
  month: "short",
});
