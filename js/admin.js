/**
 * RECLAIM — BMSCE Lost & Found
 * Admin Control Panel (Supabase)
 */
(function () {
  'use strict';

  const {
    CATEGORIES,
    LOCATIONS,
    getCategoryName,
    getLocationName,
    listItems,
    createItem,
    updateItem,
    deleteItem,
    listClaims,
    updateClaim,
    listHandovers,
    createHandover,
    listUsers,
    uploadPhoto,
    listAbuseReports,
    resolveAbuseReport,
    addNotification,
    addAuditLog,
    listAuditLogs,
    getSettings,
    saveSettings
  } = window.ReclaimDB;

  const {
    el,
    renderHeader,
    renderFooter,
    showToast,
    confirmDialog,
    formatDate,
    formatDateTime,
    formatRelativeTime,
    formatStatusLabel,
    getStatusBadgeClass
  } = window.ReclaimUI;

  const { requireAdmin } = window.ReclaimAuth;

  const ALL_STATUSES = [
    'pending_review',
    'changes_requested',
    'active',
    'rejected',
    'claim_pending',
    'handover_pending',
    'recovered',
    'removed'
  ];

  // Admin panel: verify admin role first, then initialize all 7 admin tabs
  async function initAdminPage() {
    renderHeader('admin');
    renderFooter();
    const admin = await requireAdmin();
    if (!admin) return;
    document.body.classList.add('admin-verified');

    const admName = document.getElementById('adm-user-name');
    const admEmail = document.getElementById('adm-user-email');
    const admAvatar = document.getElementById('adm-avatar');
    if (admName) admName.textContent = admin.fullName;
    if (admEmail) admEmail.textContent = admin.email;
    if (admAvatar) {
      admAvatar.textContent = admin.fullName.split(' ').filter(Boolean).slice(0, 2).map(s => s[0].toUpperCase()).join('') || 'AD';
    }

    let activeTab = 'review';
    let listingSearch = '';
    let claimFilter = 'pending';

    const tabBtns = document.querySelectorAll('[data-admin-tab]');
    const tabPanels = document.querySelectorAll('[data-admin-panel]');
    const claimFilterBtns = document.querySelectorAll('[data-claim-filter]');

    claimFilterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        claimFilter = btn.dataset.claimFilter;
        claimFilterBtns.forEach(b => b.classList.toggle('active', b.dataset.claimFilter === claimFilter));
        renderClaims();
      });
    });

    function switchTab(tab) {
      activeTab = tab;
      tabBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.adminTab === tab));
      tabPanels.forEach(panel => panel.classList.toggle('hidden', panel.dataset.adminPanel !== tab));
      renderActiveTab();
    }

    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.adminTab));
    });

    document.getElementById('admin-listings-search')?.addEventListener('input', e => {
      listingSearch = e.target.value;
      if (activeTab === 'listings') renderListings();
    });

    // 1. Report Review
    // Tab 1: Review pending or flagged reports (Approve, Ask Changes, or Reject)
    async function renderReview() {
      const tbody = document.getElementById('adm-review-tbody');
      const abuseTbody = document.getElementById('adm-abuse-tbody');
      if (!tbody) return;

      const [allItems, abuseList] = await Promise.all([
        listItems().catch(() => []),
        listAbuseReports().catch(() => [])
      ]);
      const queue = allItems.filter(i => i.status === 'pending_review' || i.status === 'changes_requested');

      if (abuseTbody) {
        if (abuseList.length === 0) {
          abuseTbody.replaceChildren(
            el('tr', {}, [el('td', { colspan: '5', className: 'table-empty', textContent: 'No open abuse reports.' })])
          );
        } else {
          abuseTbody.replaceChildren(...abuseList.map(ab =>
            el('tr', {}, [
              el('td', {}, [
                el('a', { href: `item.html?id=${encodeURIComponent(ab.itemId)}`, className: 'table-link', textContent: ab.itemTitle }),
                el('div', { className: 'table-sub', textContent: ab.reportCode })
              ]),
              el('td', { textContent: ab.reporterName }),
              el('td', { textContent: ab.reason }),
              el('td', { textContent: formatDate(ab.createdAt) }),
              el('td', { className: 'table-actions' }, [
                el('button', {
                  type: 'button',
                  className: 'btn btn-ghost btn-sm',
                  textContent: 'Dismiss',
                  onClick: async () => {
                    try {
                      await resolveAbuseReport(ab.id);
                      await addAuditLog(admin.fullName, 'ABUSE_DISMISSED', `Dismissed flag on ${ab.reportCode}.`);
                      showToast('Flag dismissed.', 'info');
                      renderReview();
                    } catch (err) {
                      showToast(err.message || 'Could not dismiss flag.', 'error');
                    }
                  }
                }),
                el('button', {
                  type: 'button',
                  className: 'btn btn-danger btn-sm',
                  textContent: 'Remove Listing',
                  onClick: async () => {
                    try {
                      if (!ab.itemId.startsWith('feat_')) {
                        await updateItem(ab.itemId, { status: 'removed' });
                      }
                      await resolveAbuseReport(ab.id);
                      await addAuditLog(admin.fullName, 'ABUSE_REMOVED_ITEM', `Removed flagged listing ${ab.reportCode}.`);
                      showToast('Listing removed.', 'success');
                      renderReview();
                    } catch (err) {
                      showToast(err.message || 'Could not remove listing.', 'error');
                    }
                  }
                })
              ])
            ])
          ));
        }
      }

      if (queue.length === 0) {
        tbody.replaceChildren(
          el('tr', {}, [el('td', { colspan: '5', className: 'table-empty', textContent: 'Nothing waiting for review.' })])
        );
        return;
      }

      const rows = queue.map(item => {
        const noteInput = el('input', {
          type: 'text',
          className: 'input-sm',
          placeholder: 'Review note (required for reject / changes)…',
          value: item.adminNote || ''
        });

        const approveBtn = el('button', {
          type: 'button',
          className: 'btn btn-success btn-sm',
          textContent: 'Approve',
          onClick: async () => {
            await updateItem(item.id, { status: 'active', adminNote: noteInput.value.trim() });
            await addNotification(item.userId, `Your report "${item.title}" (${item.reportCode}) is active.`);
            await addAuditLog(admin.fullName, 'REPORT_APPROVED', `Approved report ${item.reportCode} ("${item.title}").`);
            showToast('Report approved!', 'success');
            renderReview();
          }
        });

        const changesBtn = el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          textContent: 'Ask Changes',
          onClick: async () => {
            const note = noteInput.value.trim();
            if (!note) {
              showToast('Enter a note explaining what needs to be changed.', 'error');
              noteInput.focus();
              return;
            }
            await updateItem(item.id, { status: 'changes_requested', adminNote: note });
            await addNotification(item.userId, `Changes requested on "${item.title}" (${item.reportCode}): ${note}`);
            await addAuditLog(admin.fullName, 'REPORT_CHANGES_REQUESTED', `Requested changes on ${item.reportCode}: ${note}`);
            showToast('Requested changes from reporter.', 'info');
            renderReview();
          }
        });

        const rejectBtn = el('button', {
          type: 'button',
          className: 'btn btn-danger btn-sm',
          textContent: 'Reject',
          onClick: async () => {
            const note = noteInput.value.trim();
            if (!note) {
              showToast('Enter a reason for rejecting this report.', 'error');
              noteInput.focus();
              return;
            }
            await updateItem(item.id, { status: 'rejected', adminNote: note });
            await addNotification(item.userId, `Your report "${item.title}" (${item.reportCode}) was rejected: ${note}`);
            await addAuditLog(admin.fullName, 'REPORT_REJECTED', `Rejected report ${item.reportCode}: ${note}`);
            showToast('Report rejected.', 'info');
            renderReview();
          }
        });

        return el('tr', {}, [
          el('td', {}, [
            el('a', { href: `item.html?id=${encodeURIComponent(item.id)}`, className: 'table-link', textContent: item.title }),
            el('div', { className: 'table-sub', textContent: `${item.reportCode} · ${getCategoryName(item.categoryId)} · ${getLocationName(item.locationId)}` }),
            el('div', { className: 'table-sub', textContent: item.description })
          ]),
          el('td', {}, [
            el('span', { className: `badge ${item.reportType === 'lost' ? 'badge-lost' : 'badge-found'}`, textContent: item.reportType === 'lost' ? 'Lost' : 'Found' })
          ]),
          el('td', { textContent: item.reporterName }),
          el('td', {}, [el('span', { className: getStatusBadgeClass(item.status), textContent: formatStatusLabel(item.status) })]),
          el('td', { className: 'claim-admin-actions' }, [
            noteInput,
            el('div', { className: 'action-btn-row' }, [approveBtn, changesBtn, rejectBtn])
          ])
        ]);
      });

      tbody.replaceChildren(...rows);
    }

    // 2. All Listings + Add for someone
    const addPanel = document.getElementById('adm-add-listing-panel');
    const toggleAddBtn = document.getElementById('adm-toggle-add-btn');
    const addForm = document.getElementById('adm-add-listing-form');
    const addUserSelect = document.getElementById('adm-add-user');
    const addCatSelect = document.getElementById('adm-add-category');
    const addLocSelect = document.getElementById('adm-add-location');

    async function populateAddFormSelects() {
      const users = await listUsers().catch(() => [admin]);
      if (addUserSelect) {
        addUserSelect.replaceChildren(...users.map(u => el('option', { value: u.id, textContent: `${u.fullName} (${u.email})` })));
      }
      if (addCatSelect) {
        addCatSelect.replaceChildren(...CATEGORIES.map(c => el('option', { value: c.id, textContent: c.name })));
      }
      if (addLocSelect) {
        addLocSelect.replaceChildren(...LOCATIONS.map(l => el('option', { value: l.id, textContent: l.name })));
      }
    }

    toggleAddBtn?.addEventListener('click', async () => {
      await populateAddFormSelects();
      addPanel?.classList.toggle('hidden');
    });

    addForm?.addEventListener('submit', async e => {
      e.preventDefault();
      const users = await listUsers().catch(() => [admin]);
      const userId = addUserSelect.value;
      const targetUser = users.find(u => u.id === userId) || admin;
      const reportType = document.getElementById('adm-add-type').value;
      const title = document.getElementById('adm-add-title').value.trim();
      const categoryId = addCatSelect.value;
      const locationId = addLocSelect.value;
      const description = document.getElementById('adm-add-desc').value.trim();
      const custodyLocation = document.getElementById('adm-add-custody').value.trim();
      const photoFile = document.getElementById('adm-add-photo').files?.[0];

      if (title.length < 4 || description.length < 8) {
        showToast('Please enter a valid title and description.', 'error');
        return;
      }

      let imageDataUrl = '';
      if (photoFile) {
        try {
          imageDataUrl = await uploadPhoto(photoFile, admin.id, 900);
        } catch (err) {
          showToast(err.message, 'error');
          return;
        }
      }

      try {
        const created = await createItem({
          reportType,
          title,
          categoryId,
          locationId,
          description,
          occurredAt: new Date().toISOString(),
          imageDataUrl,
          contactPreference: targetUser.phone || 'Through RECLAIM only',
          custodyLocation: reportType === 'found' ? custodyLocation : '',
          status: 'active',
          userId: targetUser.id,
          reporterName: targetUser.fullName
        });
        await addAuditLog(admin.fullName, 'ADMIN_ADD_LISTING', `Created listing ${created.reportCode} ("${title}") on behalf of ${targetUser.fullName}.`);
        addForm.reset();
        addPanel?.classList.add('hidden');
        showToast(`Listing ${created.reportCode} added!`, 'success');
        renderListings();
      } catch (err) {
        showToast(err.message || 'Could not add listing.', 'error');
      }
    });

    // Tab 2: Manage all listings (search, add on behalf of a user, change status, edit, delete)
    async function renderListings() {
      const tbody = document.getElementById('adm-listings-tbody');
      if (!tbody) return;

      let items = await listItems();
      if (listingSearch.trim()) {
        const q = listingSearch.trim().toLowerCase();
        items = items.filter(i =>
          i.title.toLowerCase().includes(q) ||
          i.reportCode.toLowerCase().includes(q) ||
          i.reporterName.toLowerCase().includes(q)
        );
      }

      if (items.length === 0) {
        tbody.replaceChildren(
          el('tr', {}, [el('td', { colspan: '6', className: 'table-empty', textContent: 'No matching listings found.' })])
        );
        return;
      }

      const rows = items.map(item => {
        const statusSelect = el('select', { className: 'input-sm', 'aria-label': `Change status for ${item.title}` },
          ALL_STATUSES.map(st => el('option', { value: st, textContent: formatStatusLabel(st), selected: item.status === st }))
        );
        statusSelect.addEventListener('change', async () => {
          try {
            await updateItem(item.id, { status: statusSelect.value });
            await addAuditLog(admin.fullName, 'STATUS_CHANGED', `Changed ${item.reportCode} status to ${formatStatusLabel(statusSelect.value)}.`);
            showToast(`Status updated to ${formatStatusLabel(statusSelect.value)}.`, 'success');
          } catch (err) {
            showToast(err.message || 'Could not update status.', 'error');
          }
        });

        return el('tr', {}, [
          el('td', {}, [
            el('a', { href: `item.html?id=${encodeURIComponent(item.id)}`, className: 'table-link', textContent: item.title }),
            el('div', { className: 'table-sub', textContent: `${item.reportCode} · ${getLocationName(item.locationId)}` })
          ]),
          el('td', {}, [
            el('span', { className: `badge ${item.reportType === 'lost' ? 'badge-lost' : 'badge-found'}`, textContent: item.reportType === 'lost' ? 'Lost' : 'Found' })
          ]),
          el('td', { textContent: item.reporterName }),
          el('td', {}, [statusSelect]),
          el('td', { textContent: formatDate(item.createdAt) }),
          el('td', { className: 'table-actions' }, [
            el('a', { href: `report.html?edit=${encodeURIComponent(item.id)}`, className: 'btn btn-ghost btn-sm', textContent: 'Edit' }),
            el('button', {
              type: 'button',
              className: 'btn btn-ghost btn-sm btn-danger-text',
              textContent: 'Delete',
              onClick: async () => {
                const ok = await confirmDialog({
                  title: 'Delete listing?',
                  message: `Remove "${item.title}" (${item.reportCode})?`,
                  confirmText: 'Delete',
                  danger: true
                });
                if (!ok) return;
                await deleteItem(item.id);
                await addAuditLog(admin.fullName, 'ADMIN_DELETE_ITEM', `Deleted listing ${item.reportCode} ("${item.title}").`);
                showToast('Listing deleted.', 'success');
                renderListings();
              }
            })
          ])
        ]);
      });

      tbody.replaceChildren(...rows);
    }

    // 3. Claims & 6-Digit Handover Codes
    // Tab 3: Compare claimant evidence vs finder private detail; approve to issue 6-digit code
    async function renderClaims() {
      const container = document.getElementById('adm-claims-cards');
      if (!container) return;

      const [claims, items, handovers] = await Promise.all([
        listClaims({ status: claimFilter }),
        listItems(),
        listHandovers()
      ]);

      if (claims.length === 0) {
        container.replaceChildren(
          el('div', { className: 'card empty-state' }, [
            el('h3', { textContent: `No ${formatStatusLabel(claimFilter).toLowerCase()} claims` }),
            el('p', { textContent: 'Switch status tabs above to view other claims.' })
          ])
        );
        return;
      }

      const cards = claims.map(claim => {
        const item = items.find(i => i.id === claim.itemId);
        const handover = handovers.find(h => h.claimId === claim.id);

        const evidenceGrid = el('div', { className: 'evidence-grid' }, [
          el('div', { className: 'evidence-box' }, [
            el('span', { className: 'meta-label', textContent: "Claimant's Evidence" }),
            el('p', { textContent: claim.ownershipDetails })
          ]),
          el('div', { className: 'private-detail-box' }, [
            el('span', { className: 'meta-label', textContent: "Finder's Private Detail" }),
            el('p', { textContent: (item && item.privateDetails) ? item.privateDetails : 'No private detail recorded.' })
          ])
        ]);

        const footerActions = el('div', { className: 'action-btn-row' });
        if (claim.status === 'pending') {
          const feedbackInput = el('input', {
            type: 'text',
            className: 'input-sm',
            placeholder: 'Optional note (required when rejecting)…'
          });

          const approveBtn = el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            textContent: 'Approve and issue code',
            onClick: async () => {
              try {
                approveBtn.disabled = true;
                const handoverRec = await createHandover(claim.id, claim.itemId);
                await updateClaim(claim.id, {
                  status: 'approved',
                  adminFeedback: feedbackInput.value.trim() || `Approved. Handover code: ${handoverRec.code}`,
                  reviewedAt: new Date().toISOString()
                });
                if (!claim.itemId.startsWith('feat_')) {
                  await updateItem(claim.itemId, { status: 'handover_pending' });
                }
                await addNotification(claim.claimantId, `Claim approved for "${claim.itemTitle}"! Handover code: ${handoverRec.code} (expires in 30 mins).`);
                await addAuditLog(admin.fullName, 'CLAIM_ACCEPTED', `Accepted claim by ${claim.claimantName} for "${claim.itemTitle}". Code: ${handoverRec.code}`);
                showToast(`Claim approved! Handover code: ${handoverRec.code}`, 'success');
                renderClaims();
              } catch (err) {
                approveBtn.disabled = false;
                showToast(err.message || 'Could not approve claim.', 'error');
              }
            }
          });

          const rejectBtn = el('button', {
            type: 'button',
            className: 'btn btn-ghost btn-sm btn-danger-text',
            textContent: 'Reject',
            onClick: async () => {
              const note = feedbackInput.value.trim();
              if (!note) {
                showToast('Please enter a reason for rejecting this claim.', 'error');
                feedbackInput.focus();
                return;
              }
              await updateClaim(claim.id, {
                status: 'rejected',
                adminFeedback: note,
                reviewedAt: new Date().toISOString()
              });
              await addNotification(claim.claimantId, `Claim rejected for "${claim.itemTitle}": ${note}`);
              await addAuditLog(admin.fullName, 'CLAIM_REJECTED', `Rejected claim by ${claim.claimantName} for "${claim.itemTitle}": ${note}`);
              showToast('Claim rejected.', 'info');
              renderClaims();
            }
          });

          footerActions.append(feedbackInput, approveBtn, rejectBtn);
        } else if (claim.status === 'approved') {
          if (handover) {
            footerActions.appendChild(
              el('div', { className: 'admin-handover-pill' }, [
                el('strong', { textContent: `Code: ${handover.code}` }),
                el('span', { textContent: ` · exp ${formatDateTime(handover.expiresAt)}` })
              ])
            );
          }
          footerActions.appendChild(
            el('button', {
              type: 'button',
              className: 'btn btn-success btn-sm',
              textContent: 'Mark handed over',
              onClick: async () => {
                await updateClaim(claim.id, { status: 'handed_over', reviewedAt: new Date().toISOString() });
                await updateItem(claim.itemId, { status: 'recovered' });
                await addNotification(claim.claimantId, `"${claim.itemTitle}" has been marked handed over. Thank you!`);
                await addAuditLog(admin.fullName, 'CLAIM_HANDED_OVER', `Handed over "${claim.itemTitle}" to ${claim.claimantName}.`);
                showToast('Item marked as recovered!', 'success');
                renderClaims();
              }
            })
          );
        } else if (claim.adminFeedback) {
          footerActions.appendChild(el('span', { className: 'muted-text', textContent: `Note: ${claim.adminFeedback}` }));
        }

        return el('div', { className: 'card claim-card' }, [
          el('div', { className: 'claim-card-header' }, [
            el('div', {}, [
              el('a', { href: `item.html?id=${encodeURIComponent(claim.itemId)}`, className: 'claim-item-title', textContent: claim.itemTitle }),
              el('div', { className: 'claim-meta', textContent: `Claimed by ${claim.claimantName} (${claim.claimantEmail}) · ${formatRelativeTime(claim.createdAt)}` })
            ]),
            el('span', { className: getStatusBadgeClass(claim.status), textContent: formatStatusLabel(claim.status) })
          ]),
          evidenceGrid,
          footerActions
        ]);
      });

      container.replaceChildren(...cards);
    }

    // 4. Insights
    function renderBarChart(containerId, entries) {
      const container = document.getElementById(containerId);
      if (!container) return;
      const maxVal = Math.max(1, ...entries.map(e => e.count));

      const rows = entries.map(entry => {
        const pct = Math.round((entry.count / maxVal) * 100);
        const fill = el('div', { className: `chart-bar-fill ${entry.tone || ''}` });
        fill.style.width = `${pct}%`;
        return el('div', { className: 'chart-row' }, [
          el('div', { className: 'chart-label-row' }, [
            el('span', { textContent: entry.label }),
            el('strong', { textContent: String(entry.count) })
          ]),
          el('div', { className: 'chart-track' }, [fill])
        ]);
      });
      container.replaceChildren(...rows);
    }

    // Tab 4: Insights counters and bar charts (items per category and per status)
    async function renderInsights() {
      const items = await listItems();
      document.getElementById('adm-stat-total').textContent = String(items.length);
      document.getElementById('adm-stat-pending').textContent = String(
        items.filter(i => i.status === 'pending_review' || i.status === 'changes_requested').length
      );
      document.getElementById('adm-stat-active').textContent = String(items.filter(i => i.status === 'active').length);
      document.getElementById('adm-stat-recovered').textContent = String(items.filter(i => i.status === 'recovered').length);

      renderBarChart('chart-categories', CATEGORIES.map(c => ({
        label: c.name,
        count: items.filter(i => i.categoryId === c.id).length
      })));

      renderBarChart('chart-statuses', ALL_STATUSES.map(st => ({
        label: formatStatusLabel(st),
        count: items.filter(i => i.status === st).length,
        tone: st === 'recovered' ? 'tone-success' : (st === 'rejected' ? 'tone-danger' : '')
      })));
    }

    // 5. Audit Log
    // Tab 5: Chronological audit log of all admin actions
    async function renderAudit() {
      const logList = document.getElementById('adm-audit-list');
      if (!logList) return;
      const logs = await listAuditLogs();
      if (logs.length === 0) {
        logList.replaceChildren(el('p', { className: 'muted-text', textContent: 'No activity recorded yet.' }));
        return;
      }
      logList.replaceChildren(...logs.map(log =>
        el('div', { className: 'audit-row' }, [
          el('div', { className: 'audit-main' }, [
            el('span', { className: 'badge badge-neutral', textContent: log.action }),
            el('span', { className: 'audit-summary', textContent: log.summary })
          ]),
          el('div', { className: 'audit-meta', textContent: `${log.actorName} · ${formatDateTime(log.createdAt)}` })
        ])
      ));
    }

    // 6. Users
    // Tab 6: List all registered campus users and their roles
    async function renderUsers() {
      const tbody = document.getElementById('adm-users-tbody');
      if (!tbody) return;
      const users = await listUsers();
      tbody.replaceChildren(...users.map(u =>
        el('tr', {}, [
          el('td', {}, [
            el('strong', { textContent: u.fullName }),
            el('div', { className: 'table-sub', textContent: `${u.memberType || 'Student'}${u.department ? ` · ${u.department}` : ''}` })
          ]),
          el('td', { textContent: u.email }),
          el('td', { textContent: u.usn || '—' }),
          el('td', {}, [
            el('span', {
              className: `badge ${u.role === 'admin' ? 'badge-primary' : 'badge-neutral'}`,
              textContent: u.role === 'admin' ? 'Admin' : 'User'
            })
          ]),
          el('td', { textContent: formatDate(u.createdAt) })
        ])
      ));
    }

    // 7. Settings
    const settingsForm = document.getElementById('adm-settings-form');
    const heroUrlInput = document.getElementById('set-hero-url');
    const heroFileInput = document.getElementById('set-hero-file');
    const contactEmailInput = document.getElementById('set-contact-email');
    const contactPhoneInput = document.getElementById('set-contact-phone');

    // Tab 7: Update site hero image and contact email/phone
    async function renderSettings() {
      const s = await getSettings();
      if (heroUrlInput) heroUrlInput.value = s.heroImageUrl || '';
      if (contactEmailInput) contactEmailInput.value = s.contactEmail || '';
      if (contactPhoneInput) contactPhoneInput.value = s.contactPhone || '';
    }

    heroFileInput?.addEventListener('change', async () => {
      const file = heroFileInput.files?.[0];
      if (!file) return;
      try {
        showToast('Uploading hero image…', 'info');
        heroUrlInput.value = await uploadPhoto(file, admin.id, 1200);
        showToast('Hero image uploaded! Click Save Settings to apply.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    settingsForm?.addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await saveSettings({
          heroImageUrl: heroUrlInput.value.trim(),
          contactEmail: contactEmailInput.value.trim(),
          contactPhone: contactPhoneInput.value.trim()
        });
        await addAuditLog(admin.fullName, 'SETTINGS_UPDATED', 'Updated site hero image and contact settings.');
        renderFooter();
        showToast('Settings saved!', 'success');
      } catch (err) {
        showToast(err.message || 'Could not save settings.', 'error');
      }
    });

    function renderActiveTab() {
      if (activeTab === 'review') renderReview();
      if (activeTab === 'listings') renderListings();
      if (activeTab === 'claims') renderClaims();
      if (activeTab === 'insights') renderInsights();
      if (activeTab === 'audit') renderAudit();
      if (activeTab === 'users') renderUsers();
      if (activeTab === 'settings') renderSettings();
    }

    switchTab('review');
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (document.body.dataset.page === 'admin') {
      initAdminPage();
    }
  });
})();
