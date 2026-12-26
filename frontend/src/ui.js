// Shared Tailwind utilities for controls used on several pages.
export const container = "w-full px-5 sm:px-6 lg:px-[2.5vw]";
export const panel = "min-w-0 rounded-2xl border border-white/10 bg-slate-800/50 p-5 sm:p-6";
export const eyebrow = "flex items-center gap-3 text-xs font-bold uppercase tracking-[0.16em] text-green-400 before:h-0.5 before:w-7 before:bg-current";
export const title = "mt-3 mb-6 text-3xl font-bold tracking-tight sm:text-4xl";
export const heading = "text-xl font-semibold tracking-tight text-white sm:text-2xl";
export const description = "mt-2 leading-relaxed text-slate-300";
export const textLink = "inline-flex items-center gap-2 font-semibold text-green-400 transition-colors hover:text-green-200 hover:underline";
export const field = "block w-full min-w-0 rounded-xl border border-slate-700 bg-gray-950/60 px-4 py-3 text-base text-white outline-none transition placeholder:text-slate-400 focus:border-green-400 focus:ring-4 focus:ring-green-400/10";
export const row = "flex flex-wrap items-center gap-3";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50";
export const primary = button + " bg-green-400 text-green-950 enabled:hover:bg-green-300 hover:brightness-105";
export const secondary = button + " border border-white/15 bg-slate-900/70 text-slate-100 hover:border-green-400/60 hover:text-green-300";
