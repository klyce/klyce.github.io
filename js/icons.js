/* Klyce icon set: simple line icons drawn for this app (24x24, stroke = currentColor). */
(function () {
  const P = {
    sidebar: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    chats: '<path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H10l-4 3v-3H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5Z"/>',
    compose: '<path d="M12 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V12"/><path d="m17.5 4 2.5 2.5-7.5 7.5-3.2.7.7-3.2Z"/>',
    chevronDown: '<path d="m7 10 5 5 5-5"/>',
    chevronUpDown: '<path d="m8 9 4-4 4 4M8 15l4 4 4-4"/>',
    chevronRight: '<path d="m10 7 5 5-5 5"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    retry: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
    edit: '<path d="m15 5 4 4L9 19H5v-4Z"/><path d="m13 7 4 4"/>',
    thumbUp: '<path d="M8 10.5V19H5.5a1 1 0 0 1-1-1v-6.5a1 1 0 0 1 1-1Z"/><path d="M8 10.5 11.5 4a2 2 0 0 1 2.2 2.3L13 10h5a1.8 1.8 0 0 1 1.8 2.1l-1.1 5.4A2 2 0 0 1 16.7 19H8"/>',
    thumbDown: '<path d="M8 13.5V5H5.5a1 1 0 0 0-1 1v6.5a1 1 0 0 0 1 1Z"/><path d="M8 13.5 11.5 20a2 2 0 0 0 2.2-2.3L13 14h5a1.8 1.8 0 0 0 1.8-2.1l-1.1-5.4A2 2 0 0 0 16.7 5H8"/>',
    star: '<path d="m12 4 2.4 5 5.4.7-4 3.8 1 5.4L12 16.3 7.2 19l1-5.4-4-3.8 5.4-.7Z"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
    dots: '<circle cx="6" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="18" cy="12" r="1.2" fill="currentColor"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6"/>',
    sliders: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
    download: '<path d="M12 4.5v10M7.5 10.5l4.5 4.5 4.5-4.5M5 19.5h14"/>',
    upload: '<path d="M12 15V5M7.5 9.5 12 5l4.5 4.5M5 19.5h14"/>',
    file: '<path d="M7 3.5h7l4.5 4.5v11a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5Z"/><path d="M14 3.5V8h4.5"/>',
    image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4.5 17 4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5"/>',
    sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    moon: '<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.5a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1.1.9-1.1 1.7v.3"/><circle cx="12" cy="16.6" r=".9" fill="currentColor"/>',
    logout: '<path d="M14 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7M10 12h10M16.5 8.5 20 12l-3.5 3.5"/>',
    code: '<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16Z"/>',
    book: '<path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v14H6.5A1.5 1.5 0 0 0 5 19.5Z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
    bulb: '<path d="M9 17.5h6M10 20.5h4"/><path d="M12 3.5a5.5 5.5 0 0 0-3.3 9.9c.5.4.8 1 .8 1.6v.5h5v-.5c0-.6.3-1.2.8-1.6A5.5 5.5 0 0 0 12 3.5Z"/>',
    cup: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2M11 3.5v2"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5Z"/>',
    plug: '<path d="M9 3.5V8M15 3.5V8M6.5 8h11v3a5.5 5.5 0 0 1-11 0Z"/><path d="M12 16.5v4"/>',
    wrap: '<path d="M4 7h16M4 12h12a3 3 0 0 1 0 6h-4M14 16l-2 2 2 2M4 17h5"/>',
  };

  function svg(name, size) {
    const body = P[name] || '';
    const s = size || 20;
    return `<svg class="ico ico-${name}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  // The Klyce mark: a disc cut by a diagonal slice, halves pulled apart.
  function logo(size) {
    const s = size || 24;
    return `<svg class="klyce-logo" width="${s}" height="${s}" viewBox="0 0 32 32" aria-hidden="true">
      <path fill="currentColor" d="M6.01 22.99A12 12 0 0 1 22.99 6.01Z"/>
      <path fill="currentColor" d="M25.99 9.01A12 12 0 0 1 9.01 25.99Z"/>
    </svg>`;
  }

  function hydrate(root) {
    (root || document).querySelectorAll('[data-icon]').forEach((el) => {
      if (el.dataset.iconDone) return;
      el.insertAdjacentHTML('afterbegin', svg(el.dataset.icon, el.dataset.iconSize ? +el.dataset.iconSize : undefined));
      el.dataset.iconDone = '1';
    });
    (root || document).querySelectorAll('[data-logo]').forEach((el) => {
      if (el.dataset.logoDone) return;
      el.innerHTML = logo();
      el.dataset.logoDone = '1';
    });
  }

  window.Icons = { svg, logo, hydrate, names: Object.keys(P) };
})();
