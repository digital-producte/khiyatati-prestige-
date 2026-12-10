/* Local lightweight Lucide-compatible renderer for offline use. */
(() => {
  const icons = {
    archive:'<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M9 13h6"/>',
    'badge-percent':'<circle cx="12" cy="12" r="9"/><path d="m8 16 8-8M8.5 8.5h.01M15.5 15.5h.01"/>',
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    'bell-ring':'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4M2 3l3 3M22 3l-3 3"/>',
    calculator:'<rect x="4" y="2" width="16" height="20" rx="2"/><rect x="7" y="5" width="10" height="4"/><path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    'clipboard-list':'<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h3"/>',
    crown:'<path d="m2 8 5 4 5-8 5 8 5-4-2 12H4L2 8Z"/>',
    'download-cloud':'<path d="M20 16.5A4.5 4.5 0 0 0 18 8h-1a6 6 0 0 0-11 2 4 4 0 0 0 0 8h4M12 12v9m-4-4 4 4 4-4"/>',
    'folder-open':'<path d="M3 5h7l2 2h9v12H3zM3 10h18l-2 9H5z"/>',
    'layout-dashboard':'<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
    'lock-keyhole':'<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v4"/>',
    'log-out':'<path d="M10 17l5-5-5-5M15 12H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
    mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    moon:'<path d="M20.9 13A8.5 8.5 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>',
    package:'<path d="m12 3 9 5-9 5-9-5 9-5Z M3 8v9l9 5 9-5V8M12 13v9M7.5 5.5l9 5"/>',
    'plus-circle':'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    scissors:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8.2 8.2 12 12M8.2 15.8 20 4M14 10l-3 3"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.8-.6a8 8 0 0 1-1.8 1l-.3 1.9h-2.8l-.3-1.9a8 8 0 0 1-1.8-1l-1.8.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.8.6a8 8 0 0 1 1.8-1l.3-1.9h2.8l.3 1.9a8 8 0 0 1 1.8 1l1.8-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z"/>',
    'shield-check':'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z M8 12l3 3 5-6"/>',
    'shopping-basket':'<path d="m3 9 2 12h14l2-12H3ZM8 9l4-6 4 6M8 13v4M12 13v4M16 13v4"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    'trending-up':'<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>',
    'upload-cloud':'<path d="M20 16.5A4.5 4.5 0 0 0 18 8h-1a6 6 0 0 0-11 2 4 4 0 0 0 0 8h4M12 21v-9m-4 4 4-4 4 4"/>',
    'user-check':'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M16 11l2 2 4-4"/>',
    'user-plus':'<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M19 8v6M16 11h6"/>',
    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    warehouse:'<path d="M3 10 12 3l9 7v11H3V10ZM7 21v-7h10v7M7 10h.01M12 10h.01M17 10h.01"/>',
    x:'<path d="m18 6-12 12M6 6l12 12"/>'
  };
  function createIcons() {
    document.querySelectorAll('[data-lucide]').forEach(el => {
      const name = el.getAttribute('data-lucide') || '';
      const content = icons[name] || '<circle cx="12" cy="12" r="8"/><path d="M8 12h8"/>';
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
      svg.setAttribute('width',el.getAttribute('width') || '24');
      svg.setAttribute('height',el.getAttribute('height') || '24');
      svg.setAttribute('viewBox','0 0 24 24');
      svg.setAttribute('fill','none'); svg.setAttribute('stroke','currentColor');
      svg.setAttribute('stroke-width','2'); svg.setAttribute('stroke-linecap','round'); svg.setAttribute('stroke-linejoin','round');
      svg.setAttribute('aria-hidden','true'); svg.innerHTML=content;
      el.replaceWith(svg);
    });
  }
  window.lucide = { createIcons };
})();
