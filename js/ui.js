/**
 * RECLAIM — BMSCE Lost & Found
 * Shared UI Components, Helpers, Toasts, Header, Sidebar & Footer
 */
(function (global) {
  'use strict';

  const {
    LOCATIONS,
    getCurrentUser,
    getUnreadCount,
    signOut,
    getSettings,
    getCategoryName,
    getLocationName,
    getLocationGuide
  } = global.ReclaimDB;

  // Safe helper to create HTML elements without XSS (uses textContent)
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [key, val] of Object.entries(attrs)) {
        if (val === null || val === undefined || val === false) continue;
        if (key === 'className') {
          node.className = val;
        } else if (key === 'textContent') {
          node.textContent = val;
        } else if (key === 'dataset' && typeof val === 'object') {
          for (const [dKey, dVal] of Object.entries(val)) {
            node.dataset[dKey] = dVal;
          }
        } else if (key.startsWith('on') && typeof val === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else {
          node.setAttribute(key, String(val));
        }
      }
    }
    if (children !== undefined && children !== null) {
      const list = Array.isArray(children) ? children : [children];
      for (const child of list) {
        if (child === null || child === undefined) continue;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      }
    }
    return node;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function formatRelativeTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const diffMs = Date.now() - d.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return 'Yesterday';
    if (days < 14) return `${days}d ago`;
    return formatDate(iso);
  }

  function formatStatusLabel(status) {
    const map = {
      pending_review: 'Pending Review',
      changes_requested: 'Changes Requested',
      active: 'Active',
      rejected: 'Rejected',
      claim_pending: 'Claim Pending',
      handover_pending: 'Handover Pending',
      recovered: 'Recovered',
      removed: 'Removed',
      pending: 'Pending',
      approved: 'Approved',
      cancelled: 'Cancelled',
      handed_over: 'Handed Over'
    };
    return map[status] || status;
  }

  function getStatusBadgeClass(status) {
    const map = {
      pending_review: 'badge-status-pending',
      changes_requested: 'badge-status-warning',
      active: 'badge-status-active',
      rejected: 'badge-status-rejected',
      claim_pending: 'badge-status-pending',
      handover_pending: 'badge-status-approved',
      recovered: 'badge-status-recovered',
      removed: 'badge-neutral',
      pending: 'badge-status-pending',
      approved: 'badge-status-approved',
      cancelled: 'badge-neutral',
      handed_over: 'badge-status-recovered'
    };
    return `badge ${map[status] || 'badge-neutral'}`;
  }

  // Show a small popup toast message at the bottom-right of the screen
  function showToast(message, type) {
    const t = type || 'info';
    let container = document.getElementById('toast-container');
    if (!container) {
      container = el('div', { id: 'toast-container', className: 'toast-container', 'aria-live': 'polite' });
      document.body.appendChild(container);
    }
    const toast = el('div', { className: `toast toast-${t}` }, [
      el('span', { className: 'toast-dot', 'aria-hidden': 'true' }),
      el('span', { className: 'toast-msg', textContent: message }),
      el('button', {
        type: 'button',
        className: 'toast-close',
        'aria-label': 'Dismiss notification',
        textContent: '×',
        onClick: () => toast.remove()
      })
    ]);
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 220);
    }, 3600);
  }

  // Show a confirmation modal before deleting or cancelling
  function confirmDialog(opts) {
    const title = opts.title || 'Are you sure?';
    const message = opts.message || '';
    const confirmText = opts.confirmText || 'Confirm';
    const danger = Boolean(opts.danger);

    return new Promise(resolve => {
      const backdrop = el('div', { className: 'modal-backdrop', role: 'dialog', 'aria-modal': 'true' });
      const close = result => {
        backdrop.remove();
        resolve(result);
      };

      const modal = el('div', { className: 'modal-card' }, [
        el('h3', { className: 'modal-title', textContent: title }),
        el('p', { className: 'modal-text', textContent: message }),
        el('div', { className: 'modal-actions' }, [
          el('button', { type: 'button', className: 'btn btn-ghost', textContent: 'Cancel', onClick: () => close(false) }),
          el('button', {
            type: 'button',
            className: danger ? 'btn btn-danger' : 'btn btn-primary',
            textContent: confirmText,
            onClick: () => close(true)
          })
        ])
      ]);

      backdrop.addEventListener('click', e => {
        if (e.target === backdrop) close(false);
      });
      backdrop.appendChild(modal);
      document.body.appendChild(backdrop);
    });
  }

  const ICON_PATHS = {
    cat_phones: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm5 17h.01',
    cat_bags: 'M6 7V6a6 6 0 0 1 12 0v1h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1zm3 0h6V6a3 3 0 0 0-6 0v1z',
    cat_ids: 'M3 5h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm4 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0h4m-4 4h4',
    cat_books: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5V5a2.5 2.5 0 0 1 2.5-2.5H20v17H6.5A2.5 2.5 0 0 0 4 19.5z',
    cat_keys: 'M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4',
    cat_clothing: 'M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z',
    cat_watches: 'M12 7v5l3 2m4-2a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM9 2h6m-6 20h6',
    cat_sports: 'M6 9H4.5a2.5 2.5 0 0 1 0-5H6m12 5h1.5a2.5 2.5 0 0 0 0-5H18M6 4h12v6a6 6 0 0 1-12 0V4zm6 12v4m-4 2h8',
    cat_lab: 'M9 3v2m6-2v2M9 19v2m6-2v2M3 9h2m-2 6h2m14-6h2m-2 6h2M7 7h10v10H7V7z',
    cat_other: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z'
  };

  function createCategoryIcon(categoryId, className) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', className || 'icon-svg');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', ICON_PATHS[categoryId] || ICON_PATHS.cat_other);
    svg.appendChild(path);
    return svg;
  }

  // Build one clickable item card for the Home and Browse grids
  function createItemCard(item) {
    const catName = getCategoryName(item.categoryId);
    const locName = getLocationName(item.locationId);

    const media = el('div', { className: 'item-card-media' });
    if (item.imageDataUrl) {
      media.appendChild(el('img', { src: item.imageDataUrl, alt: item.title, loading: 'lazy' }));
    } else {
      media.appendChild(el('div', { className: 'item-placeholder' }, [
        createCategoryIcon(item.categoryId, 'placeholder-icon'),
        el('span', { className: 'placeholder-label', textContent: catName })
      ]));
    }

    const typeBadge = el('span', {
      className: `badge ${item.reportType === 'lost' ? 'badge-lost' : 'badge-found'}`,
      textContent: item.reportType === 'lost' ? 'Lost' : 'Found'
    });

    const statusBadge = item.status !== 'active'
      ? el('span', { className: getStatusBadgeClass(item.status), textContent: formatStatusLabel(item.status) })
      : null;

    media.appendChild(el('div', { className: 'item-card-badges' }, [typeBadge, statusBadge]));

    return el('a', {
      href: `item.html?id=${encodeURIComponent(item.id)}`,
      className: 'card item-card fade-up'
    }, [
      media,
      el('div', { className: 'item-card-body' }, [
        el('div', { className: 'item-card-meta-top' }, [
          el('span', { className: 'item-category-tag', textContent: catName }),
          el('span', { className: 'item-time', textContent: formatRelativeTime(item.occurredAt || item.createdAt) })
        ]),
        el('h3', { className: 'item-card-title', textContent: item.title }),
        el('p', { className: 'item-card-desc', textContent: item.description }),
        el('div', { className: 'item-card-footer' }, [
          el('span', { className: 'item-location', textContent: locName }),
          el('span', { className: 'item-code', textContent: item.reportCode })
        ])
      ])
    ]);
  }

  // Render the sticky top navigation bar immediately, then load user session & unread count
  async function renderHeader(activePage) {
    const target = document.getElementById('site-header');
    if (!target) return;

    const navLinks = [
      { href: 'index.html', label: 'Home', id: 'home' },
      { href: 'browse.html', label: 'Browse items', id: 'browse' },
      { href: 'about.html', label: 'About', id: 'about' },
      { href: 'index.html#how-it-works', label: 'How it works', id: 'how' },
      { href: 'help.html', label: 'Help', id: 'help' }
    ];

    const navList = el('nav', { className: 'nav-links', id: 'primary-nav', 'aria-label': 'Main navigation' });
    for (const item of navLinks) {
      navList.appendChild(
        el('a', {
          href: item.href,
          className: `nav-link${activePage === item.id ? ' active' : ''}`,
          textContent: item.label
        })
      );
    }

    const authArea = el('div', { className: 'nav-auth', id: 'nav-auth-area' }, [
      el('a', { href: 'login.html', className: 'btn btn-ghost btn-sm', textContent: 'Sign in' }),
      el('a', { href: 'register.html', className: 'btn btn-primary btn-sm', textContent: 'Register' })
    ]);

    const menuBtn = el('button', {
      type: 'button',
      className: 'hamburger-btn',
      'aria-label': 'Toggle navigation menu',
      'aria-expanded': 'false',
      onClick: () => {
        const open = headerInner.classList.toggle('nav-open');
        menuBtn.setAttribute('aria-expanded', String(open));
      }
    }, [
      el('span', { className: 'hamburger-line' }),
      el('span', { className: 'hamburger-line' }),
      el('span', { className: 'hamburger-line' })
    ]);

    const brand = el('a', { href: 'index.html', className: 'brand-logo' }, [
      el('img', { src: 'assets/favicon.webp', alt: '', className: 'brand-logo-img' }),
      el('span', { className: 'brand-text' }, [
        el('strong', { textContent: 'RECLAIM' }),
        el('small', { textContent: 'BMSCE Lost & Found' })
      ])
    ]);

    const navDrawer = el('div', { className: 'nav-drawer' }, [navList, authArea]);
    const headerInner = el('div', { className: 'container header-inner' }, [brand, menuBtn, navDrawer]);

    target.className = 'site-header';
    target.replaceChildren(headerInner);

    try {
      const user = await getCurrentUser();
      if (!user) return;
      const unread = await getUnreadCount(user.id);
      const nextNodes = [];
      if (user.role === 'admin') {
        nextNodes.push(el('a', { href: 'admin.html', className: 'btn btn-ghost btn-sm', textContent: 'Admin panel' }));
      }
      const dashBtn = el('a', { href: 'dashboard.html', className: 'btn btn-primary btn-sm' }, ['Go to dashboard']);
      if (unread > 0) {
        dashBtn.appendChild(el('span', { className: 'nav-badge', textContent: String(unread) }));
      }
      nextNodes.push(dashBtn);
      authArea.replaceChildren(...nextNodes);
    } catch {
      // Keep default Sign in / Register buttons if session lookup fails
    }
  }

  // Render the footer and update contact details from Supabase site settings
  async function renderFooter() {
    const target = document.getElementById('site-footer');
    if (!target) return;

    const year = new Date().getFullYear();
    const contactEl = el('p', {
      className: 'footer-contact',
      textContent: 'lostandfound@bmsce.ac.in · +91 80 2662 2130'
    });

    const footer = el('div', { className: 'container footer-inner' }, [
      el('div', { className: 'footer-brand' }, [
        el('div', { className: 'brand-logo' }, [
          el('img', { src: 'assets/favicon.webp', alt: '', className: 'brand-logo-img' }),
          el('span', { className: 'brand-text' }, [
            el('strong', { textContent: 'RECLAIM' }),
            el('small', { textContent: 'BMS College of Engineering' })
          ])
        ]),
        el('p', {
          className: 'footer-desc',
          textContent: 'Official campus Lost & Found portal helping BMSCE students, faculty, and staff reunite with lost belongings safely.'
        }),
        contactEl
      ]),
      el('div', { className: 'footer-links-group' }, [
        el('div', { className: 'footer-col' }, [
          el('h4', { textContent: 'Platform' }),
          el('a', { href: 'browse.html', textContent: 'Browse Listings' }),
          el('a', { href: 'report.html?type=lost', textContent: 'Report Lost Item' }),
          el('a', { href: 'report.html?type=found', textContent: 'Report Found Item' })
        ]),
        el('div', { className: 'footer-col' }, [
          el('h4', { textContent: 'Account' }),
          el('a', { href: 'dashboard.html', textContent: 'My Dashboard' }),
          el('a', { href: 'my-claims.html', textContent: 'My Claims' }),
          el('a', { href: 'profile.html', textContent: 'Profile' })
        ]),
        el('div', { className: 'footer-col' }, [
          el('h4', { textContent: 'Support' }),
          el('a', { href: 'about.html', textContent: 'About RECLAIM' }),
          el('a', { href: 'help.html', textContent: 'Help & FAQ' }),
          el('a', { href: 'messages.html', textContent: 'Messages' })
        ])
      ])
    ]);

    const bottom = el('div', { className: 'container footer-bottom' }, [
      el('span', { textContent: `© ${year} RECLAIM — BMSCE Campus Lost & Found` }),
      el('span', { textContent: 'Bull Temple Road, Basavanagudi, Bengaluru' })
    ]);

    target.className = 'site-footer';
    target.replaceChildren(footer, bottom);

    try {
      const settings = await getSettings();
      if (settings && (settings.contactEmail || settings.contactPhone)) {
        contactEl.textContent = `${settings.contactEmail} · ${settings.contactPhone}`;
      }
    } catch {
      // Keep default footer contact info
    }
  }

  // Render the left workspace sidebar for logged-in student pages
  async function renderUserSidebar(activeKey) {
    renderHeader(activeKey);
    renderFooter();
    const target = document.getElementById('app-sidebar');
    if (!target) return;

    const user = await getCurrentUser();
    if (!user) return;
    const unread = await getUnreadCount(user.id);

    const initials = user.fullName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(s => s[0].toUpperCase())
      .join('');

    const links = [
      { href: 'dashboard.html', label: 'Overview', id: 'dashboard' },
      { href: 'browse.html', label: 'Browse items', id: 'browse' },
      { href: 'report.html?type=lost', label: 'Report lost', id: 'report-lost' },
      { href: 'report.html?type=found', label: 'Report found', id: 'report-found' },
      { href: 'my-claims.html', label: 'Claim management', id: 'claims' },
      { href: 'messages.html', label: 'Messages', id: 'messages', badge: unread },
      { href: 'profile.html', label: 'My profile', id: 'profile' }
    ];

    if (user.role === 'admin') {
      links.push({ href: 'admin.html', label: 'Admin panel', id: 'admin' });
    }

    const sidebarTitle = el('div', { className: 'sidebar-section-label', textContent: 'Workspace' });

    const nav = el('nav', { className: 'sidebar-nav', 'aria-label': 'User sidebar' },
      links.map(item => {
        const a = el('a', {
          href: item.href,
          className: `sidebar-link${activeKey === item.id ? ' active' : ''}`
        }, [el('span', { textContent: item.label })]);
        if (item.badge && item.badge > 0) {
          a.appendChild(el('span', { className: 'nav-badge', textContent: String(item.badge) }));
        }
        return a;
      })
    );

    const userBox = el('div', { className: 'sidebar-user-box' }, [
      el('div', { className: 'sidebar-user-row' }, [
        el('div', { className: 'avatar-circle', textContent: initials || 'U' }),
        el('div', { className: 'sidebar-user-meta' }, [
          el('strong', { textContent: user.fullName }),
          el('small', { textContent: user.email })
        ])
      ]),
      el('button', {
        type: 'button',
        className: 'btn btn-ghost btn-sm btn-block',
        textContent: 'Sign out',
        onClick: async () => {
          await signOut();
          window.location.href = 'index.html';
        }
      })
    ]);

    target.className = 'app-sidebar';
    target.replaceChildren(sidebarTitle, nav, userBox);
  }

  // Simple natural-language parser for the "Ask AI" search box
  function smartParseQuery(rawText) {
    const text = (rawText || '').toLowerCase();
    let type = 'all';
    if (/\blost\b/.test(text)) type = 'lost';
    else if (/\bfound\b/.test(text)) type = 'found';

    const catRules = [
      ['cat_phones', /(earbud|airpod|headphone|charger|adapter|phone|laptop|speaker|usb|pendrive|mouse)/],
      ['cat_bags', /(bag|backpack|tote|pouch)/],
      ['cat_ids', /(id card|wallet|card|lanyard|metro)/],
      ['cat_books', /(book|notebook|notes|textbook|algorithm|compass|stationery)/],
      ['cat_keys', /(key|keychain)/],
      ['cat_clothing', /(hoodie|jacket|coat|glasses|spectacles)/],
      ['cat_watches', /(watch|ring|bracelet)/],
      ['cat_sports', /(racket|badminton|cricket|bat|football)/],
      ['cat_lab', /(calculator|arduino|lab|casio)/]
    ];
    let category = 'all';
    for (const [id, rx] of catRules) {
      if (rx.test(text)) { category = id; break; }
    }

    const locRules = [
      ['loc_library', /(library|reading)/],
      ['loc_canteen', /(canteen|food court|juice)/],
      ['loc_gate', /(main gate|gate)/],
      ['loc_auditorium', /(auditorium|seminar)/],
      ['loc_classrooms', /(classroom|corridor|cs block|pj block|room)/],
      ['loc_labs', /(lab|innovation)/],
      ['loc_sports', /(sports|ground|court|bleacher)/],
      ['loc_parking', /(parking|shed)/],
      ['loc_bus', /(bus bay|bmtc)/],
      ['loc_hostel', /(hostel)/],
      ['loc_admin', /(admin block)/]
    ];
    let location = 'all';
    for (const [id, rx] of locRules) {
      if (rx.test(text)) { location = id; break; }
    }

    const stopWords = new Set(['i', 'my', 'a', 'an', 'the', 'in', 'at', 'on', 'near', 'by', 'with', 'lost', 'found', 'is', 'was', 'and', 'or', 'for', 'of', 'college', 'block']);
    const keywords = text
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 2 && !stopWords.has(w))
      .slice(0, 3)
      .join(' ');

    return { type, category, location, q: keywords };
  }

  // Interactive visual BMSCE Campus Map widget with clickable building pins & pulsing active marker
  const MAP_COORDS = {
    loc_gate:       { x: 14, y: 78, short: 'Main Gate' },
    loc_bus:        { x: 6,  y: 86, short: 'Bus Bay' },
    loc_parking:    { x: 26, y: 82, short: 'Parking' },
    loc_admin:      { x: 32, y: 58, short: 'Admin Block' },
    loc_auditorium: { x: 48, y: 66, short: 'Auditorium' },
    loc_library:    { x: 52, y: 40, short: 'Library' },
    loc_classrooms: { x: 70, y: 48, short: 'Classrooms' },
    loc_labs:       { x: 78, y: 26, short: 'Labs' },
    loc_canteen:    { x: 40, y: 24, short: 'Canteen' },
    loc_sports:     { x: 20, y: 26, short: 'Sports' },
    loc_hostel:     { x: 86, y: 76, short: 'Hostel' },
    loc_other:      { x: 56, y: 82, short: 'Other' }
  };

  function createCampusMapWidget(opts) {
    const activeId = opts.activeLocationId || 'all';
    const counts = opts.counts || {};
    const onSelect = typeof opts.onSelect === 'function' ? opts.onSelect : null;

    const wrap = el('div', { className: 'campus-map-widget' });
    const canvas = el('div', { className: 'campus-map-canvas' });

    // Road & campus green zones background grid
    canvas.appendChild(el('div', { className: 'map-road-bottom', textContent: 'Bull Temple Road (Main Entrance)' }));
    canvas.appendChild(el('div', { className: 'map-zone-quad', textContent: 'BMSCE Campus Quadrangle' }));

    Object.entries(MAP_COORDS).forEach(([locId, pos]) => {
      const isActive = activeId === locId;
      const count = counts[locId];
      const label = count !== undefined ? `${pos.short} (${count})` : pos.short;

      const pin = el('button', {
        type: 'button',
        className: `map-pin${isActive ? ' active' : ''}`,
        dataset: { mapX: String(pos.x), mapY: String(pos.y), locId },
        title: `${getLocationName(locId)} — ${getLocationGuide(locId)}`,
        onClick: () => {
          canvas.querySelectorAll('.map-pin').forEach(p => p.classList.remove('active'));
          pin.classList.add('active');
          infoName.textContent = getLocationName(locId);
          infoGuide.textContent = getLocationGuide(locId);
          if (onSelect) onSelect(locId);
        }
      }, [
        el('span', { className: 'map-pin-dot' }),
        el('span', { className: 'map-pin-label', textContent: label })
      ]);
      pin.style.left = `${pos.x}%`;
      pin.style.top = `${pos.y}%`;
      canvas.appendChild(pin);
    });

    const activeLoc = activeId !== 'all' ? activeId : 'loc_admin';
    const infoName = el('strong', { textContent: activeId !== 'all' ? getLocationName(activeId) : 'Select any campus pin to filter or view directions' });
    const infoGuide = el('span', { className: 'muted-text', textContent: activeId !== 'all' ? getLocationGuide(activeLoc) : 'Click a building marker on the BMSCE map above.' });

    const infoBar = el('div', { className: 'campus-map-infobar' }, [infoName, infoGuide]);
    wrap.append(canvas, infoBar);
    return wrap;
  }

  global.ReclaimUI = {
    el,
    formatDate,
    formatDateTime,
    formatRelativeTime,
    formatStatusLabel,
    getStatusBadgeClass,
    showToast,
    confirmDialog,
    createCategoryIcon,
    createItemCard,
    createCampusMapWidget,
    renderHeader,
    renderFooter,
    renderUserSidebar,
    smartParseQuery
  };
})(window);
