/** Small stroke icon set (24×24, currentColor). */
const P: Record<string, string> = {
  gravity: '<circle cx="12" cy="7" r="4"/><path d="M12 13v8M8.5 17.5 12 21l3.5-3.5"/>',
  orbit: '<circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-25 12 12)"/><circle cx="20.2" cy="8.2" r="1.3" fill="currentColor"/>',
  earth: '<circle cx="12" cy="12" r="9"/><path d="M3.5 9h6l2 3-2 3H4M14 4l1 4 4 1 1.5 3"/>',
  root: '<path d="M12 3v6M12 9c0 4-4 5-4 9M12 9c0 4 4 5 4 9M12 13v8"/><path d="M9 6c1-1 5-1 6 0"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/>',
  sprout: '<path d="M12 21v-9"/><path d="M12 12C12 7 8.5 5 4 5c0 4.5 3 7 8 7zM12 10c0-4 3-6 8-6 0 4-3 6-8 6z"/>',
  tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  circuit: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 8h4v4h6M7 16h3M14 16h3"/><circle cx="7" cy="8" r="1" fill="currentColor"/><circle cx="17" cy="12" r="1" fill="currentColor"/>',
  dish: '<ellipse cx="12" cy="12" rx="9.5" ry="9.5"/><circle cx="12" cy="12" r="7"/><path d="M9 10c1 2 1 3 0 5M14 9c-1 2 0 4 1 6"/>',
  experiment: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7 15h10"/>',
  station: '<rect x="9" y="9" width="6" height="6" rx="1"/><path d="M2 7h5v10H2zM17 7h5v10h-5zM7 12h2M15 12h2M12 9V5M12 19v-4"/>',
  dna: '<path d="M7 3c0 6 10 6 10 12s-10 3-10 6M17 3c0 6-10 6-10 12M17 21c0-1.5-1-2.5-2.5-3.5"/><path d="M8.5 7h7M8.5 17h7"/>',
  factory: '<path d="M3 21V10l5 3V10l5 3V6h4l1 15zM3 21h18"/><path d="M7 17h2M12 17h2"/>',
  play: '<path d="M7 5v14l12-7z"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  check: '<path d="M5 12.5 10 17l9-10"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8 15.8 6.2M8.2 13.2l7.6 4.6"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3M14 20h7M17 17v3"/>',
  kiosk: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M10 8.5v4l3.5-2z"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  ruler: '<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
};

export function icon(name: string, cls = 'icon'): string {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[name] ?? P.sprout}</svg>`;
}
