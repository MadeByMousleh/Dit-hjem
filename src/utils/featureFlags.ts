import type { ElectricityWidgetId } from './electricityWidgets';

type FlaggedUser = { app_metadata?: Record<string, unknown> } | null | undefined;

// Varme is built but hidden. It is turned on per user with app_metadata.heating = true in Supabase,
// which only an admin (service role) can set. Saved heat data and connections are kept while hidden.
export const heatingEnabled = (user: FlaggedUser) => user?.app_metadata?.heating === true;

// Widgets that need a hidden feature; their pins are kept, they are just not shown or offered.
export const hiddenWidgets = (user: FlaggedUser): ElectricityWidgetId[] => heatingEnabled(user) ? [] : ['heatChart'];
