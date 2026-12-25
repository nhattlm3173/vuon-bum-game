const shapes = {
  bomb: '<circle cx="10" cy="14" r="8" fill="currentColor"/><path d="M11 6l2-3 5 3-2 3m1-5 2-2m1 3h2"/><path d="M5.5 13q.5-3 3.5-3.5" stroke="white"/>',
  compass:
    '<circle cx="12" cy="12" r="10"/><path fill="currentColor" d="m17.5 6.5-3 8-8 3 3-8z"/><circle cx="12" cy="12" r="1.5" stroke="none" fill="white"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v1"/>',
  coat: '<path d="M8 4 2 8l2 5 3-1v9h10v-9l3 1 2-5-6-4q-4 6-8 0z"/>',
  coin: '<circle cx="12" cy="12" r="10" fill="#ffb321" stroke="#8c4314"/><circle cx="12" cy="12" r="8" stroke="#ffec7c"/><path d="m12 5 2 4 4.5 1-3 3 .5 5-4-2.3-4 2.3 .5-5-3-3L10 9z" fill="#fff6a4" stroke="#db7910" stroke-width="1"/>',
  play: '<path fill="currentColor" d="M6 4.4C6 2.9 7.5 2.2 9 3l12 7.5a1.8 1.8 0 0 1 0 3L9 21c-1.5.9-3 .1-3-1.4Z"/>',
  help: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5.5 9l3 .4m-3 3.1 3 .4m10-3.9-3 .4m3 3.1-3 .4"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  exit: '<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  pause: '<path stroke-width="5" d="M7 6v12m10-12v12"/>',
  back: '<path d="M21 12H4m7-7-7 7 7 7"/>',
  again: '<path d="M4 11a8.3 8.3 0 1 1 1.7 6M4 4v7h7"/>',
  home: '<path d="m2 11 10-8 10 8m-17-2v11h5v-6h4v6h5V9"/>',
  check: '<path d="m4 12 5 5L20 6" stroke-width="3.5"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M10 2h4m-2 7v4l3 2"/>',
  foes: '<path d="M7 8V3m10 5V3M3 11q0-3 3-3h12q3 0 3 3v6q0 3-3 3H6q-3 0-3-3zM9 13v2m6-2v2"/>',
  keys: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 10h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8"/>',
  cloud: '<path d="M7 18a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8M9 14l3 3 5-6"/>',
}
export type Icon = keyof typeof shapes
export const icon = (name: Icon) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`
export const button = (action: string, name: Icon, label: string, cls = '') =>
  `<button data-do="${action}" class="btn ${cls}">${icon(name)}${label}</button>`
export const circle = (action: string, name: Icon, label: string) =>
  `<button data-do="${action}" class="circle" title="${label}" aria-label="${label}">${icon(name)}</button>`
