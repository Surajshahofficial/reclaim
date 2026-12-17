/**
 * RECLAIM — BMSCE Lost & Found
 * Home, Browse, Item Detail, Report/Edit, Dashboard & Static Pages (Supabase)
 */
(function () {
  'use strict';

  const {
    CATEGORIES,
    LOCATIONS,
    buildConversationKey,
    getCategoryName,
    getLocationName,
    getLocationGuide,
    getCurrentUser,
    uploadPhoto,
    listItems,
    getItemById,
    createItem,
    updateItem,
    deleteItem,
    syncLocalItemsToSupabase,
    listClaims,
    createClaim,
    sendMessage,
    createAbuseReport,
    addNotification,
    listMyNotifications,
    markAllNotificationsRead,
    addAuditLog,
    getSettings
  } = window.ReclaimDB;

  const {
    el,
    renderHeader,
    renderFooter,
    renderUserSidebar,
    smartParseQuery,
    showToast,
    confirmDialog,
    createCategoryIcon,
    createItemCard,
    createCampusMapWidget,
    formatDate,
    formatDateTime,
    formatRelativeTime,
    formatStatusLabel,
    getStatusBadgeClass
  } = window.ReclaimUI;

  const { requireAuth } = window.ReclaimAuth;

  // Home page: load live counters, search bar, Ask AI box, 8 recent items, and category tiles
  async function initHomePage() {
    renderHeader('home');
    renderFooter();

    const currentUser = await getCurrentUser().catch(() => null);
    if (currentUser) await syncLocalItemsToSupabase(currentUser);

    let allItems = [];
    let settings = {};
    try {
      [allItems, settings] = await Promise.all([listItems(), getSettings()]);
    } catch (err) {
      showToast('Could not load campus listings.', 'error');
    }

    const activeItems = allItems.filter(i => i.status === 'active');
    const openLost = activeItems.filter(i => i.reportType === 'lost').length;
    const foundWaiting = activeItems.filter(i => i.reportType === 'found').length;
    const recoveredCount = allItems.filter(i => i.status === 'recovered').length;

    const statLost = document.getElementById('stat-open-lost');
    const statFound = document.getElementById('stat-found-waiting');
    const statReturned = document.getElementById('stat-returned');
    if (statLost) statLost.textContent = String(openLost);
    if (statFound) statFound.textContent = String(foundWaiting);
    if (statReturned) statReturned.textContent = String(recoveredCount);

    const heroImg = document.getElementById('hero-custom-img');
    const heroDefault = document.getElementById('hero-emblem-default');
    if (heroImg && settings.heroImageUrl) {
      heroImg.src = settings.heroImageUrl;
      heroImg.classList.remove('hidden');
      heroDefault?.classList.add('hidden');
    }

    const heroForm = document.getElementById('hero-search-form');
    const heroInput = document.getElementById('hero-search-input');
    heroForm?.addEventListener('submit', e => {
      e.preventDefault();
      const q = heroInput.value.trim();
      window.location.href = q ? `browse.html?q=${encodeURIComponent(q)}` : 'browse.html';
    });

    document.querySelectorAll('[data-popular-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        window.location.href = `browse.html?q=${encodeURIComponent(btn.dataset.popularQ)}`;
      });
    });

    function runAiRedirect(queryText) {
      const parsed = smartParseQuery(queryText);
      const p = new URLSearchParams();
      if (parsed.type !== 'all') p.set('type', parsed.type);
      if (parsed.category !== 'all') p.set('category', parsed.category);
      if (parsed.location !== 'all') p.set('location', parsed.location);
      if (parsed.q) p.set('q', parsed.q);
      window.location.href = `browse.html?${p.toString()}`;
    }

    const aiForm = document.getElementById('hero-ai-form');
    const aiInput = document.getElementById('hero-ai-input');
    aiForm?.addEventListener('submit', e => {
      e.preventDefault();
      const val = aiInput.value.trim();
      if (!val) {
        showToast('Describe what you are looking for first.', 'info');
        return;
      }
      runAiRedirect(val);
    });

    document.querySelectorAll('[data-ai-try]').forEach(btn => {
      btn.addEventListener('click', () => runAiRedirect(btn.dataset.aiTry));
    });

    const recentGrid = document.getElementById('recent-items-grid');
    if (recentGrid) {
      const recent = [...activeItems].slice(0, 8);
      if (recent.length === 0) {
        recentGrid.replaceChildren(
          el('div', { className: 'card empty-state' }, [
            el('h3', { textContent: 'No listings yet' }),
            el('p', { textContent: 'Be the first to report a lost or found item on campus.' })
          ])
        );
      } else {
        recentGrid.replaceChildren(...recent.map(item => createItemCard(item)));
      }
    }

    const catGrid = document.getElementById('category-tiles-grid');
    if (catGrid) {
      const tiles = CATEGORIES.slice(0, 8).map(cat => {
        const count = activeItems.filter(i => i.categoryId === cat.id).length;
        return el('a', {
          href: `browse.html?category=${encodeURIComponent(cat.id)}`,
          className: 'card category-tile fade-up'
        }, [
          el('div', { className: 'category-tile-icon' }, [createCategoryIcon(cat.id)]),
          el('div', { className: 'category-tile-info' }, [
            el('span', { className: 'category-tile-name', textContent: cat.name }),
            el('span', { className: 'category-tile-count', textContent: `${count} listings` })
          ])
        ]);
      });
      catGrid.replaceChildren(...tiles);
    }
  }

  // Browse page: filter active listings by type, category, location, keyword, and sort order
  async function initBrowsePage() {
    renderHeader('browse');
    renderFooter();

    const currentUser = await getCurrentUser().catch(() => null);
    if (currentUser) await syncLocalItemsToSupabase(currentUser);

    const params = new URLSearchParams(window.location.search);
    let state = {
      type: params.get('type') || 'all',
      category: params.get('category') || 'all',
      location: params.get('location') || 'all',
      q: params.get('q') || '',
      sort: params.get('sort') || 'newest',
      visibleCount: 9
    };

    const searchInput = document.getElementById('filter-search');
    const categorySelect = document.getElementById('filter-category');
    const locationSelect = document.getElementById('filter-location');
    const sortSelect = document.getElementById('filter-sort');
    const typePills = document.querySelectorAll('[data-filter-type]');
    const grid = document.getElementById('browse-grid');
    const countEl = document.getElementById('browse-count');
    const emptyEl = document.getElementById('browse-empty');
    const loadMoreBtn = document.getElementById('load-more-btn');
    const clearBtn = document.getElementById('clear-filters-btn');
    const catStrip = document.getElementById('browse-cat-strip');
    const browseAiForm = document.getElementById('browse-ai-form');
    const browseAiInput = document.getElementById('browse-ai-input');

    let allActiveItems = [];
    try {
      allActiveItems = await listItems({ status: 'active' });
    } catch {
      showToast('Failed to load listings.', 'error');
    }

    function renderCatStrip() {
      if (!catStrip) return;
      const btns = [
        el('button', {
          type: 'button',
          className: `cat-strip-btn${state.category === 'all' ? ' active' : ''}`,
          textContent: 'All categories',
          onClick: () => {
            state.category = 'all';
            if (categorySelect) categorySelect.value = 'all';
            state.visibleCount = 9;
            renderCatStrip();
            render();
          }
        }),
        ...CATEGORIES.map(c =>
          el('button', {
            type: 'button',
            className: `cat-strip-btn${state.category === c.id ? ' active' : ''}`,
            textContent: c.name,
            onClick: () => {
              state.category = c.id;
              if (categorySelect) categorySelect.value = c.id;
              state.visibleCount = 9;
              renderCatStrip();
              render();
            }
          })
        )
      ];
      catStrip.replaceChildren(...btns);
    }

    function applySmartSearch(text) {
      const parsed = smartParseQuery(text);
      state.type = parsed.type;
      state.category = parsed.category;
      state.location = parsed.location;
      state.q = parsed.q;
      state.visibleCount = 9;
      if (searchInput) searchInput.value = state.q;
      if (categorySelect) categorySelect.value = state.category;
      if (locationSelect) locationSelect.value = state.location;
      syncTypePills();
      renderCatStrip();
      render();
      showToast('Smart search filters applied.', 'info');
    }

    browseAiForm?.addEventListener('submit', e => {
      e.preventDefault();
      if (!browseAiInput.value.trim()) return;
      applySmartSearch(browseAiInput.value.trim());
    });

    document.querySelectorAll('[data-ai-try]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (browseAiInput) browseAiInput.value = btn.dataset.aiTry;
        applySmartSearch(btn.dataset.aiTry);
      });
    });

    CATEGORIES.forEach(cat => categorySelect?.appendChild(el('option', { value: cat.id, textContent: cat.name })));
    LOCATIONS.forEach(loc => locationSelect?.appendChild(el('option', { value: loc.id, textContent: loc.name })));

    if (searchInput) searchInput.value = state.q;
    if (categorySelect) categorySelect.value = state.category;
    if (locationSelect) locationSelect.value = state.location;
    if (sortSelect) sortSelect.value = state.sort;
    renderCatStrip();

    // Interactive Campus Map toggle on browse.html
    const mapToggleBtn = document.getElementById('toggle-browse-map-btn');
    const mapPanel = document.getElementById('browse-map-panel');
    const mapMount = document.getElementById('browse-map-mount');

    function renderBrowseMap() {
      if (!mapMount) return;
      const counts = {};
      LOCATIONS.forEach(l => {
        counts[l.id] = allActiveItems.filter(i => i.locationId === l.id).length;
      });
      const widget = createCampusMapWidget({
        activeLocationId: state.location,
        counts,
        onSelect: locId => {
          state.location = locId;
          state.visibleCount = 9;
          if (locationSelect) locationSelect.value = locId;
          render();
        }
      });
      mapMount.replaceChildren(widget);
    }

    mapToggleBtn?.addEventListener('click', () => {
      const isHidden = mapPanel?.classList.toggle('hidden');
      if (mapToggleBtn) mapToggleBtn.textContent = isHidden ? 'Show Campus Map' : 'Hide Campus Map';
      if (!isHidden) renderBrowseMap();
    });

    function syncTypePills() {
      typePills.forEach(btn => btn.classList.toggle('active', btn.dataset.filterType === state.type));
    }

    function render() {
      let list = [...allActiveItems];
      if (state.type !== 'all') list = list.filter(i => i.reportType === state.type);
      if (state.category !== 'all') list = list.filter(i => i.categoryId === state.category);
      if (state.location !== 'all') list = list.filter(i => i.locationId === state.location);
      if (state.q.trim()) {
        const term = state.q.trim().toLowerCase();
        list = list.filter(i =>
          i.title.toLowerCase().includes(term) ||
          i.description.toLowerCase().includes(term) ||
          i.reportCode.toLowerCase().includes(term) ||
          getCategoryName(i.categoryId).toLowerCase().includes(term) ||
          getLocationName(i.locationId).toLowerCase().includes(term)
        );
      }

      list.sort((a, b) => {
        const dateA = new Date(a.occurredAt || a.createdAt).getTime();
        const dateB = new Date(b.occurredAt || b.createdAt).getTime();
        return state.sort === 'oldest' ? dateA - dateB : dateB - dateA;
      });

      if (countEl) countEl.textContent = `${list.length} active ${list.length === 1 ? 'listing' : 'listings'}`;

      if (list.length === 0) {
        grid.replaceChildren();
        emptyEl?.classList.remove('hidden');
        loadMoreBtn?.classList.add('hidden');
        return;
      }

      emptyEl?.classList.add('hidden');
      const slice = list.slice(0, state.visibleCount);
      grid.replaceChildren(...slice.map(item => createItemCard(item)));
      loadMoreBtn?.classList.toggle('hidden', list.length <= state.visibleCount);
    }

    typePills.forEach(btn => {
      btn.addEventListener('click', () => {
        state.type = btn.dataset.filterType;
        state.visibleCount = 9;
        syncTypePills();
        render();
      });
    });

    searchInput?.addEventListener('input', e => { state.q = e.target.value; state.visibleCount = 9; render(); });
    categorySelect?.addEventListener('change', e => { state.category = e.target.value; state.visibleCount = 9; renderCatStrip(); render(); });
    locationSelect?.addEventListener('change', e => { state.location = e.target.value; state.visibleCount = 9; render(); });
    sortSelect?.addEventListener('change', e => { state.sort = e.target.value; render(); });
    loadMoreBtn?.addEventListener('click', () => { state.visibleCount += 9; render(); });
    clearBtn?.addEventListener('click', () => {
      state = { type: 'all', category: 'all', location: 'all', q: '', sort: 'newest', visibleCount: 9 };
      if (searchInput) searchInput.value = '';
      if (browseAiInput) browseAiInput.value = '';
      if (categorySelect) categorySelect.value = 'all';
      if (locationSelect) locationSelect.value = 'all';
      if (sortSelect) sortSelect.value = 'newest';
      syncTypePills();
      renderCatStrip();
      render();
    });

    syncTypePills();
    render();
  }

  // Item detail page: show all item info, status stepper, claim form, chat box, and report flag
  async function initItemDetailPage() {
    renderHeader('browse');
    renderFooter();

    const container = document.getElementById('item-detail-container');
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const itemId = params.get('id');

    let item = null;
    try {
      if (itemId) item = await getItemById(itemId);
    } catch {
      item = null;
    }

    if (!item || item.status === 'removed') {
      container.replaceChildren(
        el('div', { className: 'card empty-state' }, [
          el('h2', { textContent: 'Listing not found' }),
          el('p', { textContent: 'This item may have been removed or the link is invalid.' }),
          el('a', { href: 'browse.html', className: 'btn btn-primary', textContent: 'Back to Browse' })
        ])
      );
      return;
    }

    const user = await getCurrentUser();
    const catName = getCategoryName(item.categoryId);
    const locName = getLocationName(item.locationId);
    const isOwner = user && user.id === item.userId;
    const isAdmin = user && user.role === 'admin';

    const mediaBox = el('div', { className: 'detail-media card' });
    if (item.imageDataUrl) {
      mediaBox.appendChild(el('img', { src: item.imageDataUrl, alt: item.title }));
    } else {
      mediaBox.appendChild(el('div', { className: 'item-placeholder detail-placeholder' }, [
        createCategoryIcon(item.categoryId, 'placeholder-icon-lg'),
        el('span', { className: 'placeholder-label', textContent: catName })
      ]));
    }

    const metaGrid = el('div', { className: 'detail-meta-grid' }, [
      el('div', { className: 'detail-meta-item' }, [
        el('span', { className: 'meta-label', textContent: 'Report Type' }),
        el('strong', { textContent: item.reportType === 'lost' ? 'Lost Item' : 'Found Item' })
      ]),
      el('div', { className: 'detail-meta-item' }, [
        el('span', { className: 'meta-label', textContent: 'Report Code' }),
        el('strong', { textContent: item.reportCode })
      ]),
      el('div', { className: 'detail-meta-item' }, [
        el('span', { className: 'meta-label', textContent: 'Category' }),
        el('strong', { textContent: catName })
      ]),
      el('div', { className: 'detail-meta-item' }, [
        el('span', { className: 'meta-label', textContent: item.reportType === 'lost' ? 'Last Seen At' : 'Found At' }),
        el('strong', { textContent: locName })
      ]),
      el('div', { className: 'detail-meta-item' }, [
        el('span', { className: 'meta-label', textContent: item.reportType === 'lost' ? 'Date & Time Lost' : 'Date & Time Found' }),
        el('strong', { textContent: formatDateTime(item.occurredAt || item.createdAt) })
      ]),
      el('div', { className: 'detail-meta-item' }, [
        el('span', { className: 'meta-label', textContent: 'Listed On' }),
        el('strong', { textContent: formatDateTime(item.createdAt) })
      ]),
      el('div', { className: 'detail-meta-item' }, [
        el('span', { className: 'meta-label', textContent: 'Reported By' }),
        el('strong', { textContent: item.reporterName || 'Campus Member' })
      ]),
      el('div', { className: 'detail-meta-item' }, [
        el('span', { className: 'meta-label', textContent: 'How to Contact' }),
        el('strong', { textContent: item.contactPreference || 'Through RECLAIM only' })
      ])
    ]);

    if (item.exactSpot) {
      metaGrid.appendChild(el('div', { className: 'detail-meta-item' }, [
        el('span', { className: 'meta-label', textContent: 'Exact Spot / Landmark' }),
        el('strong', { textContent: item.exactSpot })
      ]));
    }

    if (item.reportType === 'found') {
      metaGrid.appendChild(el('div', { className: 'detail-meta-item' }, [
        el('span', { className: 'meta-label', textContent: 'Where Item Is Now (Pickup)' }),
        el('strong', { textContent: item.custodyLocation || 'With Finder' })
      ]));
    }

    const locationGuideCard = el('div', { className: 'location-guide-card' }, [
      el('div', { className: 'location-guide-header' }, [
        el('div', {}, [
          el('span', { className: 'meta-label', textContent: 'Campus Location & Pickup Guide' }),
          el('strong', { textContent: `${locName}${item.exactSpot ? ` — ${item.exactSpot}` : ''}` })
        ]),
        el('a', {
          href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`BMS College of Engineering ${locName} Bengaluru`)}`,
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'btn btn-ghost btn-sm',
          textContent: 'Google Maps ↗'
        })
      ]),
      el('p', { className: 'location-guide-text', textContent: getLocationGuide(item.locationId) }),
      createCampusMapWidget({ activeLocationId: item.locationId })
    ]);

    if (item.privateDetails) {
      metaGrid.appendChild(el('div', { className: 'detail-meta-item detail-admin-note' }, [
        el('span', { className: 'meta-label', textContent: isAdmin ? 'Admin-Only Private Detail' : 'Private Verification Detail' }),
        el('strong', {
          textContent: isAdmin
            ? item.privateDetails
            : 'Recorded by finder (hidden — verified by Campus Admin during claim)'
        })
      ]));
    }

    const actionsSection = el('div', { className: 'detail-actions-box' });
    const claimPanel = el('div', { className: 'inline-panel hidden', id: 'claim-panel' });
    const messagePanel = el('div', { className: 'inline-panel hidden', id: 'message-panel' });
    const abusePanel = el('div', { className: 'inline-panel hidden', id: 'abuse-panel' });

    if (!user) {
      const returnUrl = `item.html?id=${encodeURIComponent(item.id)}`;
      actionsSection.appendChild(
        el('a', {
          href: `login.html?next=${encodeURIComponent(returnUrl)}`,
          className: 'btn btn-primary',
          textContent: 'Sign in to claim or message'
        })
      );
    } else if (isOwner) {
      actionsSection.appendChild(
        el('div', { className: 'owner-banner' }, [
          el('span', { textContent: 'This is your listing.' }),
          el('div', { className: 'owner-banner-links' }, [
            el('a', { href: 'my-claims.html?tab=incoming', className: 'btn btn-secondary btn-sm', textContent: 'Manage Claims' }),
            el('a', { href: `report.html?edit=${encodeURIComponent(item.id)}`, className: 'btn btn-ghost btn-sm', textContent: 'Edit listing' }),
            el('a', { href: 'dashboard.html', className: 'btn btn-primary btn-sm', textContent: 'Go to Dashboard' })
          ])
        ])
      );
    } else {
      const myItemClaims = await listClaims({ claimantId: user.id, itemId: item.id });
      const existingClaim = myItemClaims.find(c => c.status === 'pending' || c.status === 'approved' || c.status === 'handed_over');
      const rejectedClaim = myItemClaims.find(c => c.status === 'rejected');

      if (existingClaim) {
        actionsSection.appendChild(
          el('div', { className: 'info-banner' }, [
            el('span', { textContent: `Your claim status: ${formatStatusLabel(existingClaim.status)}. ` }),
            el('a', { href: 'my-claims.html', textContent: 'View in Claim Management' })
          ])
        );
      } else if (rejectedClaim) {
        actionsSection.appendChild(
          el('div', {
            className: 'info-banner security-lock-banner',
            textContent: 'Security Lock: Your previous claim on this item was rejected. Re-claiming is blocked to prevent unauthorized claims.'
          })
        );
      } else if (item.status === 'recovered' || item.status === 'handover_pending') {
        actionsSection.appendChild(
          el('div', { className: 'info-banner', textContent: `This item is currently ${formatStatusLabel(item.status).toLowerCase()}.` })
        );
      } else {
        actionsSection.appendChild(
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            textContent: item.reportType === 'lost' ? 'I found this item' : 'This is mine, claim it',
            onClick: () => {
              messagePanel.classList.add('hidden');
              abusePanel.classList.add('hidden');
              claimPanel.classList.toggle('hidden');
            }
          })
        );
      }

      actionsSection.appendChild(
        el('button', {
          type: 'button',
          className: 'btn btn-secondary',
          textContent: 'Message the reporter',
          onClick: () => {
            claimPanel.classList.add('hidden');
            abusePanel.classList.add('hidden');
            messagePanel.classList.toggle('hidden');
          }
        })
      );

      actionsSection.appendChild(
        el('button', {
          type: 'button',
          className: 'btn btn-ghost',
          textContent: 'Report this listing',
          onClick: () => {
            claimPanel.classList.add('hidden');
            messagePanel.classList.add('hidden');
            abusePanel.classList.toggle('hidden');
          }
        })
      );

      // Claim / Found Match Form with Anti-Fake-Claim Verification
      const isLostItem = item.reportType === 'lost';
      const usnInput = el('input', {
        type: 'text',
        id: 'claim-usn-input',
        value: user.usn || '',
        placeholder: 'e.g., 1BM23CS104 or Staff ID'
      });
      const usnError = el('span', { id: 'claim-usn-error', className: 'field-error' });

      const challengeInput = item.verificationQuestion
        ? el('input', {
            type: 'text',
            id: 'claim-challenge-input',
            placeholder: 'Enter your answer to the verification question…'
          })
        : null;
      const challengeError = item.verificationQuestion
        ? el('span', { id: 'claim-challenge-error', className: 'field-error' })
        : null;

      const claimTextarea = el('textarea', {
        id: 'claim-proof-input',
        rows: '4',
        placeholder: isLostItem
          ? 'Describe where and when you found this item and a unique detail so the owner can verify...'
          : 'Describe unique details only the owner would know (stickers, contents, serial digits, marks)...'
      });
      const claimError = el('span', { id: 'claim-proof-error', className: 'field-error' });

      const formGroups = [
        el('div', { className: 'form-group' }, [
          el('label', { for: 'claim-usn-input', textContent: 'Your BMSCE USN / Employee ID * (identity check)' }),
          usnInput,
          usnError
        ])
      ];

      if (item.verificationQuestion && challengeInput) {
        formGroups.push(
          el('div', { className: 'form-group' }, [
            el('label', { for: 'claim-challenge-input', textContent: `Security Question: ${item.verificationQuestion} *` }),
            challengeInput,
            challengeError
          ])
        );
      }

      formGroups.push(
        el('div', { className: 'form-group' }, [
          el('label', { for: 'claim-proof-input', textContent: isLostItem ? 'Found / Verification Details *' : 'Detailed Ownership Proof * (min 20 chars)' }),
          claimTextarea,
          claimError
        ])
      );

      const claimForm = el('form', { className: 'stack-form' }, [
        el('h3', { textContent: isLostItem ? 'Verified Found Match' : 'Verified Ownership Claim' }),
        el('p', {
          className: 'muted-text',
          textContent: 'Protected against fake claims: you must verify your BMSCE ID and unique item details before receiving a 6-digit pickup OTP.'
        }),
        ...formGroups,
        el('div', { className: 'form-actions' }, [
          el('button', { type: 'submit', className: 'btn btn-primary', textContent: isLostItem ? 'Submit Verified Match' : 'Submit Verified Claim' }),
          el('button', { type: 'button', className: 'btn btn-ghost', textContent: 'Cancel', onClick: () => claimPanel.classList.add('hidden') })
        ])
      ]);

      claimForm.addEventListener('submit', async e => {
        e.preventDefault();
        usnError.textContent = '';
        usnInput.classList.remove('input-error');
        if (challengeError && challengeInput) {
          challengeError.textContent = '';
          challengeInput.classList.remove('input-error');
        }
        claimError.textContent = '';
        claimTextarea.classList.remove('input-error');

        const usnVal = usnInput.value.trim().toUpperCase();
        const challengeVal = challengeInput ? challengeInput.value.trim() : '';
        const details = claimTextarea.value.trim();

        let valid = true;
        if (usnVal.length < 4) {
          usnError.textContent = 'Enter your valid BMSCE USN or Staff ID.';
          usnInput.classList.add('input-error');
          valid = false;
        }
        if (item.verificationQuestion && challengeVal.length < 2) {
          challengeError.textContent = 'Please answer the security verification question.';
          challengeInput.classList.add('input-error');
          valid = false;
        }
        if (details.length < 20) {
          claimError.textContent = 'Please provide at least 20 characters of specific ownership details.';
          claimTextarea.classList.add('input-error');
          valid = false;
        }
        if (!valid) return;

        const combinedProof = [
          `BMSCE ID: ${usnVal}`,
          item.verificationQuestion ? `Q: "${item.verificationQuestion}" → A: ${challengeVal}` : null,
          `Proof: ${details}`
        ].filter(Boolean).join(' | ');

        try {
          await createClaim({
            itemId: item.id,
            itemTitle: item.title,
            claimantId: user.id,
            claimantName: user.fullName,
            claimantEmail: user.email,
            ownershipDetails: combinedProof
          });
          await addNotification(item.userId, `${user.fullName} (${usnVal}) submitted a verified claim on "${item.title}".`);
          await addAuditLog(user.fullName, 'CLAIM_SUBMITTED', `Submitted verified claim on ${item.reportCode} ("${item.title}").`);
          showToast('Verified claim submitted! Track it in Claim Management.', 'success');
          setTimeout(() => window.location.reload(), 450);
        } catch (err) {
          showToast(err.message || 'Could not submit claim.', 'error');
        }
      });
      claimPanel.appendChild(claimForm);

      // Message Form
      const msgTextarea = el('textarea', {
        id: 'quick-msg-input',
        rows: '3',
        placeholder: `Write a message to ${item.reporterName} about "${item.title}"...`
      });
      const msgError = el('span', { id: 'quick-msg-error', className: 'field-error' });
      const msgForm = el('form', { className: 'stack-form' }, [
        el('h3', { textContent: `Message ${item.reporterName}` }),
        el('div', { className: 'form-group' }, [
          el('label', { for: 'quick-msg-input', textContent: 'Message *' }),
          msgTextarea,
          msgError
        ]),
        el('div', { className: 'form-actions' }, [
          el('button', { type: 'submit', className: 'btn btn-primary', textContent: 'Send & Open Chat' }),
          el('a', {
            href: `messages.html?itemId=${encodeURIComponent(item.id)}&userId=${encodeURIComponent(item.userId)}`,
            className: 'btn btn-ghost',
            textContent: 'Open Chat'
          })
        ])
      ]);

      msgForm.addEventListener('submit', async e => {
        e.preventDefault();
        const body = msgTextarea.value.trim();
        if (!body) {
          msgError.textContent = 'Please enter a message.';
          msgTextarea.classList.add('input-error');
          return;
        }
        try {
          const convKey = buildConversationKey(item.id, user.id, item.userId);
          await sendMessage({
            conversationKey: convKey,
            itemId: item.id,
            senderId: user.id,
            senderName: user.fullName,
            recipientId: item.userId,
            recipientName: item.reporterName,
            body
          });
          showToast('Message sent!', 'success');
          window.location.href = `messages.html?itemId=${encodeURIComponent(item.id)}&userId=${encodeURIComponent(item.userId)}`;
        } catch (err) {
          showToast(err.message || 'Failed to send message.', 'error');
        }
      });
      messagePanel.appendChild(msgForm);

      // Abuse Form
      const abuseTextarea = el('textarea', {
        id: 'abuse-reason-input',
        rows: '2',
        placeholder: 'Why are you reporting this listing?...'
      });
      const abuseError = el('span', { id: 'abuse-reason-error', className: 'field-error' });
      const abuseForm = el('form', { className: 'stack-form' }, [
        el('h3', { textContent: 'Report This Listing' }),
        el('div', { className: 'form-group' }, [
          el('label', { for: 'abuse-reason-input', textContent: 'Reason *' }),
          abuseTextarea,
          abuseError
        ]),
        el('div', { className: 'form-actions' }, [
          el('button', { type: 'submit', className: 'btn btn-danger', textContent: 'Submit Report' }),
          el('button', { type: 'button', className: 'btn btn-ghost', textContent: 'Cancel', onClick: () => abusePanel.classList.add('hidden') })
        ])
      ]);

      abuseForm.addEventListener('submit', async e => {
        e.preventDefault();
        const reason = abuseTextarea.value.trim();
        if (reason.length < 5) {
          abuseError.textContent = 'Please provide a brief reason (at least 5 characters).';
          abuseTextarea.classList.add('input-error');
          return;
        }
        abuseError.textContent = '';
        abuseTextarea.classList.remove('input-error');
        try {
          await createAbuseReport({
            itemId: item.id,
            itemTitle: item.title,
            reportCode: item.reportCode,
            reporterId: user.id,
            reporterName: user.fullName,
            reason
          });
          await addAuditLog(user.fullName, 'ABUSE_REPORTED', `Flagged ${item.reportCode}: ${reason}`);
          abusePanel.classList.add('hidden');
          abuseTextarea.value = '';
          showToast('Listing reported to campus admins.', 'success');
        } catch (err) {
          showToast(err.message || 'Could not submit report.', 'error');
        }
      });
      abusePanel.appendChild(abuseForm);
    }

    const steps = [
      { key: 'reported', label: '1. Reported' },
      { key: 'active', label: '2. Active' },
      { key: 'claim', label: '3. Claim / Handover' },
      { key: 'recovered', label: '4. Returned' }
    ];
    let stepIndex = 1;
    if (item.status === 'pending_review' || item.status === 'changes_requested') stepIndex = 0;
    if (item.status === 'claim_pending' || item.status === 'handover_pending') stepIndex = 2;
    if (item.status === 'recovered') stepIndex = 3;

    const stepper = el('div', { className: 'status-stepper' },
      steps.map((st, idx) =>
        el('div', {
          className: `stepper-step${idx < stepIndex ? ' done' : ''}${idx === stepIndex ? ' current' : ''}`,
          textContent: st.label
        })
      )
    );

    const copyCodeBtn = el('button', {
      type: 'button',
      className: 'badge badge-code',
      title: 'Click to copy report code',
      textContent: `${item.reportCode} ⧉`,
      onClick: () => {
        navigator.clipboard?.writeText(item.reportCode);
        showToast(`Copied ${item.reportCode}`, 'success');
      }
    });

    const infoCol = el('div', { className: 'detail-info card' }, [
      el('div', { className: 'detail-badges' }, [
        el('span', {
          className: `badge ${item.reportType === 'lost' ? 'badge-lost' : 'badge-found'}`,
          textContent: item.reportType === 'lost' ? 'Lost Item' : 'Found Item'
        }),
        el('span', { className: getStatusBadgeClass(item.status), textContent: formatStatusLabel(item.status) }),
        copyCodeBtn
      ]),
      el('h1', { className: 'detail-title', textContent: item.title }),
      stepper,
      el('p', { className: 'detail-description', textContent: item.description }),
      metaGrid,
      locationGuideCard,
      actionsSection,
      claimPanel,
      messagePanel,
      abusePanel
    ]);

    container.replaceChildren(el('div', { className: 'detail-layout fade-up' }, [mediaBox, infoCol]));
  }

  // Report / Edit page: validate all fields, require photo upload, and auto-publish as active
  async function initReportPage() {
    renderHeader('report-lost');
    renderFooter();
    const user = await requireAuth();
    if (!user) return;

    const params = new URLSearchParams(window.location.search);
    const editId = params.get('edit');
    const editingItem = editId ? await getItemById(editId) : null;

    if (editId && !editingItem) {
      showToast('Listing not found.', 'error');
      window.location.replace('dashboard.html');
      return;
    }
    if (editingItem && editingItem.userId !== user.id && user.role !== 'admin') {
      showToast('You do not have permission to edit this listing.', 'error');
      window.location.replace('dashboard.html');
      return;
    }

    let reportType = editingItem ? editingItem.reportType : (params.get('type') === 'found' ? 'found' : 'lost');
    await renderUserSidebar(reportType === 'found' ? 'report-found' : 'report-lost');

    const pageTitle = document.getElementById('report-page-title');
    const pageSub = document.getElementById('report-page-subtitle');
    const typeRadios = document.querySelectorAll('input[name="reportType"]');
    const titleInput = document.getElementById('rep-title');
    const catSelect = document.getElementById('rep-category');
    const locSelect = document.getElementById('rep-location');
    const locLabel = document.getElementById('rep-loc-label');
    const dateInput = document.getElementById('rep-date');
    const dateLabel = document.getElementById('rep-date-label');
    const descInput = document.getElementById('rep-description');
    const descCount = document.getElementById('rep-desc-count');
    const contactInput = document.getElementById('rep-contact');
    const photoInput = document.getElementById('rep-photo');
    const photoPreviewWrap = document.getElementById('photo-preview-wrap');
    const photoPreviewImg = document.getElementById('photo-preview-img');
    const removePhotoBtn = document.getElementById('remove-photo-btn');
    const foundCustodyWrap = document.getElementById('found-custody-wrap');
    const foundPrivateWrap = document.getElementById('found-private-wrap');
    const exactSpotInput = document.getElementById('rep-exact-spot');
    const verifyQuestionInput = document.getElementById('rep-verify-question');
    const custodyInput = document.getElementById('rep-custody');
    const privateInput = document.getElementById('rep-private');
    const submitBtn = document.getElementById('rep-submit-btn');

    CATEGORIES.forEach(c => catSelect.appendChild(el('option', { value: c.id, textContent: c.name })));
    LOCATIONS.forEach(l => locSelect.appendChild(el('option', { value: l.id, textContent: l.name })));

    let currentImageUrl = editingItem?.imageDataUrl || '';

    function syncDescCount() {
      if (descCount && descInput) descCount.textContent = `${descInput.value.length}/2000`;
    }
    descInput?.addEventListener('input', syncDescCount);

    function syncTypeUI() {
      typeRadios.forEach(r => { r.checked = r.value === reportType; });
      foundCustodyWrap?.classList.toggle('hidden', reportType !== 'found');
      foundPrivateWrap?.classList.toggle('hidden', reportType !== 'found');
      if (locLabel) locLabel.textContent = reportType === 'found' ? 'Found at *' : 'Last seen at *';
      if (dateLabel) dateLabel.textContent = reportType === 'found' ? 'Date and time found *' : 'Date and time lost *';
      if (pageTitle) {
        pageTitle.textContent = editingItem ? 'Edit listing' : (reportType === 'found' ? 'Report a found item' : 'Report a lost item');
      }
      if (pageSub) {
        pageSub.textContent = reportType === 'found'
          ? 'Thank you for logging this. Keep the item safe until the owner is verified.'
          : 'Tell us what you lost and where. Your listing goes live immediately.';
      }
      if (submitBtn) submitBtn.textContent = editingItem ? 'Save Changes' : 'Publish Listing';
    }

    function syncPhotoPreview() {
      if (currentImageUrl) {
        photoPreviewImg.src = currentImageUrl;
        photoPreviewWrap.classList.remove('hidden');
      } else {
        photoPreviewImg.removeAttribute('src');
        photoPreviewWrap.classList.add('hidden');
      }
    }

    if (editingItem) {
      titleInput.value = editingItem.title;
      catSelect.value = editingItem.categoryId;
      locSelect.value = editingItem.locationId;
      if (editingItem.occurredAt) {
        const dt = new Date(editingItem.occurredAt);
        dateInput.value = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      }
      descInput.value = editingItem.description;
      contactInput.value = editingItem.contactPreference || 'Through RECLAIM only';
      if (exactSpotInput) exactSpotInput.value = editingItem.exactSpot || '';
      if (verifyQuestionInput) verifyQuestionInput.value = editingItem.verificationQuestion || '';
      custodyInput.value = editingItem.custodyLocation || '';
      privateInput.value = editingItem.privateDetails || '';
    } else {
      const now = new Date();
      dateInput.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }

    syncTypeUI();
    syncPhotoPreview();
    syncDescCount();

    typeRadios.forEach(radio => {
      radio.addEventListener('change', () => {
        reportType = radio.value;
        syncTypeUI();
      });
    });

    photoInput.addEventListener('change', async () => {
      const errEl = document.getElementById('rep-photo-error');
      errEl.textContent = '';
      const file = photoInput.files?.[0];
      if (!file) return;
      try {
        showToast('Uploading photo to Supabase Storage…', 'info');
        currentImageUrl = await uploadPhoto(file, user.id, 900);
        syncPhotoPreview();
        showToast('Photo uploaded!', 'success');
      } catch (err) {
        errEl.textContent = err.message;
        photoInput.value = '';
        showToast(err.message, 'error');
      }
    });

    removePhotoBtn.addEventListener('click', () => {
      currentImageUrl = '';
      photoInput.value = '';
      syncPhotoPreview();
    });

    document.getElementById('report-form').addEventListener('submit', async e => {
      e.preventDefault();
      const fields = ['rep-title', 'rep-category', 'rep-location', 'rep-date', 'rep-description', 'rep-contact', 'rep-custody', 'rep-photo'];
      fields.forEach(id => {
        document.getElementById(id)?.classList.remove('input-error');
        const err = document.getElementById(`${id}-error`);
        if (err) err.textContent = '';
      });

      const title = titleInput.value.trim();
      const categoryId = catSelect.value;
      const locationId = locSelect.value;
      const dateVal = dateInput.value;
      const description = descInput.value.trim();
      const contactPreference = contactInput.value.trim();
      const exactSpot = exactSpotInput ? exactSpotInput.value.trim() : '';
      const verificationQuestion = verifyQuestionInput ? verifyQuestionInput.value.trim() : '';
      const custodyLocation = custodyInput.value.trim();
      const privateDetails = privateInput.value.trim();

      let valid = true;
      const setErr = (id, msg) => {
        document.getElementById(id)?.classList.add('input-error');
        const err = document.getElementById(`${id}-error`);
        if (err) err.textContent = msg;
        valid = false;
      };

      if (title.length < 4) setErr('rep-title', 'Enter an item name (at least 4 characters).');
      if (!categoryId) setErr('rep-category', 'Please select a category.');
      if (!locationId) setErr('rep-location', 'Please select a campus place.');
      if (!dateVal) setErr('rep-date', 'Please select the date and time.');
      if (description.length < 12) setErr('rep-description', 'Provide at least 12 characters of description.');
      if (contactPreference.length < 3) setErr('rep-contact', 'Specify how people should contact you.');
      if (reportType === 'found' && custodyLocation.length < 3) {
        setErr('rep-custody', 'Specify where the found item is currently kept.');
      }
      if (!currentImageUrl) {
        setErr('rep-photo', 'Please upload a photo of the item (JPG, PNG, or WebP, max 5 MB).');
      }

      if (!valid) {
        showToast('Please fix the highlighted fields.', 'error');
        return;
      }

      const occurredAt = new Date(dateVal).toISOString();
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = editingItem ? 'Saving…' : 'Publishing…';
      }

      try {
        if (editingItem) {
          await updateItem(editingItem.id, {
            reportType,
            title,
            categoryId,
            locationId,
            occurredAt,
            description,
            contactPreference,
            exactSpot,
            verificationQuestion,
            imageDataUrl: currentImageUrl,
            custodyLocation: reportType === 'found' ? custodyLocation : '',
            privateDetails: reportType === 'found' ? privateDetails : '',
            status: editingItem.status === 'changes_requested' ? 'active' : editingItem.status
          });
          await addAuditLog(user.fullName, 'ITEM_UPDATED', `Updated listing ${editingItem.reportCode} ("${title}").`);
          showToast('Listing saved!', 'success');
        } else {
          const created = await createItem({
            reportType,
            title,
            categoryId,
            locationId,
            description,
            occurredAt,
            imageDataUrl: currentImageUrl,
            contactPreference,
            exactSpot,
            verificationQuestion,
            custodyLocation: reportType === 'found' ? custodyLocation : '',
            privateDetails: reportType === 'found' ? privateDetails : '',
            status: 'active',
            userId: user.id,
            reporterName: user.fullName
          });
          await addNotification(user.id, `Your listing "${title}" (${created.reportCode}) is now live.`);
          await addAuditLog(user.fullName, 'ITEM_PUBLISHED', `Published ${reportType} listing ${created.reportCode} ("${title}").`);
          showToast(`Listing published (${created.reportCode})!`, 'success');
        }

        setTimeout(() => {
          window.location.href = user.role === 'admin' && editingItem ? 'admin.html' : 'dashboard.html';
        }, 350);
      } catch (err) {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = editingItem ? 'Save Changes' : 'Publish Listing';
        }
        showToast(err.message || 'Failed to save listing.', 'error');
      }
    });
  }

  // User dashboard: show 4 stat cards, donut chart, notifications, and filterable reports list
  async function initDashboardPage() {
    renderHeader('dashboard');
    renderFooter();
    const user = await requireAuth();
    if (!user) return;

    await renderUserSidebar('dashboard');

    const greetingEl = document.getElementById('dash-greeting');
    if (greetingEl) greetingEl.textContent = `Hello, ${user.fullName}`;

    let myFilter = 'all';
    const filterBtns = document.querySelectorAll('[data-my-filter]');
    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        myFilter = btn.dataset.myFilter;
        filterBtns.forEach(b => b.classList.toggle('active', b.dataset.myFilter === myFilter));
        render();
      });
    });

    async function render() {
      await syncLocalItemsToSupabase(user);
      const [myRawItems, myNotifs] = await Promise.all([
        listItems({ userId: user.id }),
        listMyNotifications(user.id)
      ]);
      const myItems = myRawItems.filter(i => i.status !== 'removed');
      const myActive = myItems.filter(i => i.status === 'active');
      const myProgress = myItems.filter(i => i.status === 'claim_pending' || i.status === 'handover_pending' || i.status === 'pending_review');
      const myRecovered = myItems.filter(i => i.status === 'recovered');

      document.getElementById('dash-stat-reports').textContent = String(myItems.length);
      document.getElementById('dash-stat-active').textContent = String(myActive.length);
      document.getElementById('dash-stat-progress').textContent = String(myProgress.length);
      document.getElementById('dash-stat-recovered').textContent = String(myRecovered.length);

      const lostCount = myItems.filter(i => i.reportType === 'lost').length;
      const foundCount = myItems.filter(i => i.reportType === 'found').length;
      const totalCount = lostCount + foundCount;
      const donutEl = document.getElementById('dash-donut');
      if (donutEl) {
        const lostDeg = totalCount > 0 ? Math.round((lostCount / totalCount) * 360) : 180;
        donutEl.style.background = totalCount > 0
          ? `conic-gradient(#EF4444 0deg ${lostDeg}deg, #10B981 ${lostDeg}deg 360deg)`
          : '#E2E8F0';
      }
      const donutTotal = document.getElementById('dash-donut-total');
      const lostCountEl = document.getElementById('dash-lost-count');
      const foundCountEl = document.getElementById('dash-found-count');
      if (donutTotal) donutTotal.textContent = String(totalCount);
      if (lostCountEl) lostCountEl.textContent = String(lostCount);
      if (foundCountEl) foundCountEl.textContent = String(foundCount);

      const recentBox = document.getElementById('dash-recent-activity');
      if (recentBox) {
        const recent = myItems.slice(0, 5);
        if (recent.length === 0) {
          recentBox.replaceChildren(el('p', { className: 'muted-text', textContent: 'No activity yet.' }));
        } else {
          recentBox.replaceChildren(...recent.map(item =>
            el('div', { className: 'activity-row' }, [
              el('div', {}, [
                el('a', { href: `item.html?id=${encodeURIComponent(item.id)}`, className: 'table-link', textContent: item.title }),
                el('div', {
                  className: 'table-sub',
                  textContent: `${item.reportType === 'lost' ? 'Lost' : 'Found'} · ${getLocationName(item.locationId)} · ${formatRelativeTime(item.createdAt)}`
                })
              ]),
              el('span', { className: getStatusBadgeClass(item.status), textContent: formatStatusLabel(item.status) })
            ])
          ));
        }
      }

      const ntfBox = document.getElementById('dash-notifications');
      if (ntfBox) {
        if (myNotifs.length === 0) {
          ntfBox.classList.add('hidden');
        } else {
          ntfBox.classList.remove('hidden');
          ntfBox.replaceChildren(
            el('div', { className: 'notif-header' }, [
              el('strong', { textContent: `Notifications (${myNotifs.length})` }),
              el('button', {
                type: 'button',
                className: 'btn btn-ghost btn-sm',
                textContent: 'Mark all read',
                onClick: async () => {
                  await markAllNotificationsRead(user.id);
                  render();
                }
              })
            ]),
            ...myNotifs.map(n => el('div', { className: 'notif-item', textContent: n.text }))
          );
        }
      }

      const listEl = document.getElementById('dash-reports-list');
      const emptyEl = document.getElementById('dash-reports-empty');
      if (!listEl) return;

      let filtered = [...myItems];
      if (myFilter === 'active') filtered = filtered.filter(i => i.status === 'active');
      if (myFilter === 'progress') filtered = filtered.filter(i => i.status === 'claim_pending' || i.status === 'handover_pending' || i.status === 'pending_review');
      if (myFilter === 'recovered') filtered = filtered.filter(i => i.status === 'recovered');

      if (filtered.length === 0) {
        listEl.replaceChildren();
        emptyEl?.classList.remove('hidden');
        return;
      }

      emptyEl?.classList.add('hidden');
      const rows = filtered.map(item => {
        const thumb = item.imageDataUrl
          ? el('img', { src: item.imageDataUrl, alt: item.title, className: 'report-thumb' })
          : el('div', { className: 'report-thumb item-placeholder' }, [createCategoryIcon(item.categoryId, 'icon-svg')]);

        const deleteBtn = el('button', {
          type: 'button',
          className: 'btn btn-ghost btn-sm btn-danger-text',
          textContent: 'Delete',
          onClick: async () => {
            const ok = await confirmDialog({
              title: 'Delete this listing?',
              message: `"${item.title}" (${item.reportCode}) will be permanently removed.`,
              confirmText: 'Delete',
              danger: true
            });
            if (!ok) return;
            try {
              await deleteItem(item.id);
              await addAuditLog(user.fullName, 'ITEM_DELETED', `Deleted listing ${item.reportCode} ("${item.title}").`);
              showToast('Listing deleted.', 'success');
              render();
            } catch (err) {
              showToast(err.message || 'Could not delete listing.', 'error');
            }
          }
        });

        return el('div', { className: 'report-row-card' }, [
          el('div', { className: 'report-row-left' }, [
            thumb,
            el('div', {}, [
              el('a', { href: `item.html?id=${encodeURIComponent(item.id)}`, className: 'table-link', textContent: item.title }),
              el('div', {
                className: 'table-sub',
                textContent: `${item.reportType === 'lost' ? 'Lost' : 'Found'} · ${getLocationName(item.locationId)} · ${formatDate(item.occurredAt || item.createdAt)} · ${item.reportCode}`
              }),
              el('div', { className: 'report-row-actions' }, [
                el('a', { href: `report.html?edit=${encodeURIComponent(item.id)}`, className: 'btn btn-ghost btn-sm', textContent: 'Edit' }),
                deleteBtn
              ])
            ])
          ]),
          el('span', { className: getStatusBadgeClass(item.status), textContent: formatStatusLabel(item.status) })
        ]);
      });

      listEl.replaceChildren(...rows);
    }

    await render();
  }

  // About & Help pages: render header/footer and toggle FAQ accordion items
  function initStaticPage(page) {
    renderHeader(page);
    renderFooter();

    document.querySelectorAll('.faq-question').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq-item');
        const isOpen = item.classList.toggle('open');
        btn.setAttribute('aria-expanded', String(isOpen));
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.dataset.page;
    if (page === 'home') initHomePage();
    if (page === 'browse') initBrowsePage();
    if (page === 'item') initItemDetailPage();
    if (page === 'report') initReportPage();
    if (page === 'dashboard') initDashboardPage();
    if (page === 'about' || page === 'help') initStaticPage(page);
  });
})();
