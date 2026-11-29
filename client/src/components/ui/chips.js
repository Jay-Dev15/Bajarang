// Shared look for horizontally scrolling tabs/chips (categories, purchase places).

export const chipClass = (active) =>
  `inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border px-3.5 text-[14px] font-medium transition-colors ${
    active ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface text-ink hover:bg-surface-2'
  }`;

/** Use as `ref` on the selected chip: scrolls the chip row sideways (never the page) to show it. */
export function keepInView(el) {
  const row = el?.parentElement;
  if (!row) return;
  const left = el.offsetLeft - row.offsetLeft;
  if (left < row.scrollLeft || left + el.offsetWidth > row.scrollLeft + row.clientWidth) {
    row.scrollLeft = left - 16;
  }
}
