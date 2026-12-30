// Shared public-site pieces (Vizara app/ui/site.tsx pattern): eyebrow labels
// and pill buttons. Each variant is a complete string so utilities never compete.
export const eyebrowBase = "mb-4 text-[.75rem] font-extrabold uppercase tracking-[.15em]";
export const eyebrow = `${eyebrowBase} text-teal-dark`;

const buttonBase =
  "inline-flex cursor-pointer items-center justify-center gap-[.7rem] rounded-[999px] border-0 font-bold transition-[transform,background-color] duration-200 hover:-translate-y-0.5";
const dark = "bg-ink text-white hover:bg-teal-dark";
export const buttonClass = `${buttonBase} ${dark} px-5 py-[.9rem]`;
export const buttonSmall = `${buttonBase} ${dark} px-4 py-[.7rem] text-[.86rem]`;
export const buttonBright = `${buttonBase} px-5 py-[.9rem] whitespace-nowrap bg-saffron text-ink hover:bg-white max-[600px]:w-full max-[600px]:whitespace-normal`;
export const textLink = "text-[.92rem] font-semibold text-ink no-underline hover:text-teal-dark";
