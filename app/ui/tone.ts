// Status tones shared by chips, notices and banners (Vizara app/ui/tone.ts pattern).
// Class names are written out in full so Tailwind can find them; colours come from app/theme.css.
export type Tone = "ok" | "warn" | "alert" | "info" | "muted" | "neutral";

export const toneSoft: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  alert: "bg-alert-soft text-alert",
  info: "bg-info-soft text-info",
  muted: "bg-muted-soft text-muted-ink",
  neutral: "bg-chip text-chip-ink",
};
