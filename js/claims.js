/**
 * RECLAIM — BMSCE Lost & Found
 * User Claims & Listing-Owner Claim Management (Supabase)
 */
(function () {
  'use strict';

  const {
    getLocationName,
    getLocationGuide,
    listItems,
    updateItem,
    listClaims,
    updateClaim,
    listHandovers,
    createHandover,
    addNotification,
    addAuditLog
  } = window.ReclaimDB;
  const {
    el,
    renderHeader,
    renderFooter,
    renderUserSidebar,
    formatDateTime,
    formatRelativeTime,
    formatStatusLabel,
    getStatusBadgeClass,
    showToast,
    confirmDialog
  } = window.ReclaimUI;
  const { requireAuth } = window.ReclaimAuth;

  // My Claims & Handovers page: manage both submitted claims and incoming claims on user's own listings
  async function initClaimsPage() {
    renderHeader('claims');
    renderFooter();
    const user = await requireAuth();
    if (!user) return;

    await renderUserSidebar('claims');

    const listEl = document.getElementById('claims-list');
    const emptyEl = document.getElementById('claims-empty');
    const emptyTitle = document.getElementById('claims-empty-title');
    const emptyDesc = document.getElementById('claims-empty-desc');
    const incomingBadge = document.getElementById('incoming-pending-badge');
    const tabBtns = document.querySelectorAll('[data-claims-tab]');
    if (!listEl) return;

    const params = new URLSearchParams(window.location.search);
    let activeTab = params.get('tab') === 'incoming' ? 'incoming' : (params.get('tab') === 'submitted' ? 'submitted' : 'auto');

    function syncTabs() {
      tabBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.claimsTab === activeTab));
    }

    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.claimsTab;
        syncTabs();
        render();
      });
    });

    async function render() {
      let submittedClaims = [];
      let incomingClaims = [];
      let myItems = [];
      let allItems = [];
      let handovers = [];

      try {
        allItems = await listItems();
        myItems = allItems.filter(i => i.userId === user.id);
        const myItemIds = myItems.map(i => i.id);
        const [sub, inc, hnd] = await Promise.all([
          listClaims({ claimantId: user.id }),
          myItemIds.length > 0 ? listClaims({ itemIds: myItemIds }) : Promise.resolve([]),
          listHandovers()
        ]);
        submittedClaims = sub;
        incomingClaims = inc.filter(c => c.claimantId !== user.id);
        handovers = hnd;
      } catch {
        showToast('Failed to load claims.', 'error');
        return;
      }

      const pendingIncomingCount = incomingClaims.filter(c => c.status === 'pending' || c.status === 'approved').length;
      if (activeTab === 'auto') {
        activeTab = incomingClaims.length > 0 ? 'incoming' : 'submitted';
      }
      if (incomingBadge) {
        incomingBadge.textContent = String(pendingIncomingCount);
        incomingBadge.classList.toggle('hidden', pendingIncomingCount === 0);
      }

      syncTabs();

      if (activeTab === 'submitted') {
        if (submittedClaims.length === 0) {
          listEl.replaceChildren();
          if (emptyTitle) emptyTitle.textContent = 'No claims submitted';
          if (emptyDesc) emptyDesc.textContent = 'If you spot your lost item in Browse, open it and click "This is mine, claim it" (or "I found this item" on lost listings).';
          emptyEl?.classList.remove('hidden');
          return;
        }

        emptyEl?.classList.add('hidden');
        const cards = submittedClaims.map(claim => {
          const handover = handovers.find(h => h.claimId === claim.id);

          // Show the 6-digit handover code, 30-minute expiry, and exact campus pickup directions if approved
          const claimedItem = allItems.find(i => i.id === claim.itemId);
          let handoverBox = null;
          if (handover && claim.status === 'approved') {
            const isExpired = new Date(handover.expiresAt).getTime() < Date.now();
            const locName = claimedItem ? getLocationName(claimedItem.locationId) : 'Admin Block';
            const pickupSpot = claimedItem && (claimedItem.custodyLocation || claimedItem.exactSpot)
              ? `${claimedItem.custodyLocation || claimedItem.exactSpot} (${locName})`
              : locName;

            handoverBox = el('div', { className: `handover-code-box${isExpired ? ' expired' : ''}` }, [
              el('div', {}, [
                el('span', { className: 'meta-label', textContent: '6-Digit Handover OTP (show only at pickup)' }),
                el('strong', { className: 'handover-digits', textContent: handover.code }),
                el('div', { className: 'handover-pickup-info', textContent: `Pickup at: ${pickupSpot} — ${claimedItem ? getLocationGuide(claimedItem.locationId) : ''}` })
              ]),
              el('div', { className: 'handover-right-col' }, [
                el('span', {
                  className: 'handover-expiry',
                  textContent: isExpired
                    ? `Expired at ${formatDateTime(handover.expiresAt)}`
                    : `Valid until ${formatDateTime(handover.expiresAt)}`
                }),
                el('a', {
                  href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`BMS College of Engineering ${locName} Bengaluru`)}`,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  className: 'btn btn-ghost btn-sm',
                  textContent: 'Open Campus Map ↗'
                })
              ])
            ]);
          }

          const feedbackBox = claim.adminFeedback
            ? el('div', { className: 'claim-feedback' }, [
                el('strong', { textContent: 'Note: ' }),
                el('span', { textContent: claim.adminFeedback })
              ])
            : null;

          const cancelBtn = claim.status === 'pending'
            ? el('button', {
                type: 'button',
                className: 'btn btn-ghost btn-sm btn-danger-text',
                textContent: 'Cancel Claim',
                onClick: async () => {
                  const ok = await confirmDialog({
                    title: 'Cancel this claim?',
                    message: `Withdraw your claim for "${claim.itemTitle}"?`,
                    confirmText: 'Cancel Claim',
                    danger: true
                  });
                  if (!ok) return;
                  try {
                    await updateClaim(claim.id, { status: 'cancelled' });
                    await addAuditLog(user.fullName, 'CLAIM_CANCELLED', `Cancelled claim on "${claim.itemTitle}".`);
                    showToast('Claim cancelled.', 'info');
                    render();
                  } catch (err) {
                    showToast(err.message || 'Could not cancel claim.', 'error');
                  }
                }
              })
            : null;

          return el('div', { className: 'card claim-card fade-up' }, [
            el('div', { className: 'claim-card-header' }, [
              el('div', {}, [
                el('a', {
                  href: `item.html?id=${encodeURIComponent(claim.itemId)}`,
                  className: 'claim-item-title',
                  textContent: claim.itemTitle
                }),
                el('div', { className: 'claim-meta', textContent: `Submitted ${formatDateTime(claim.createdAt)}` })
              ]),
              el('div', { className: 'claim-header-right' }, [
                el('span', { className: getStatusBadgeClass(claim.status), textContent: formatStatusLabel(claim.status) }),
                cancelBtn
              ])
            ]),
            el('div', { className: 'claim-proof-box' }, [
              el('span', { className: 'meta-label', textContent: 'Your Verification / Proof' }),
              el('p', { textContent: claim.ownershipDetails })
            ]),
            handoverBox,
            feedbackBox
          ]);
        });

        listEl.replaceChildren(...cards);
        return;
      }

      // Incoming claims on items THIS user posted (User-level Claim Management)
      if (incomingClaims.length === 0) {
        listEl.replaceChildren();
        if (emptyTitle) emptyTitle.textContent = 'No incoming claims on your listings';
        if (emptyDesc) emptyDesc.textContent = 'When another student claims or reports a match on one of your listings, it will appear here for you to approve and hand over.';
        emptyEl?.classList.remove('hidden');
        return;
      }

      emptyEl?.classList.add('hidden');
      const incomingCards = incomingClaims.map(claim => {
        const item = myItems.find(i => i.id === claim.itemId);
        const handover = handovers.find(h => h.claimId === claim.id);

        const evidenceGrid = el('div', { className: 'evidence-grid' }, [
          el('div', { className: 'evidence-box' }, [
            el('span', { className: 'meta-label', textContent: "Claimant's Evidence / Details" }),
            el('p', { textContent: claim.ownershipDetails })
          ]),
          el('div', { className: 'private-detail-box' }, [
            el('span', { className: 'meta-label', textContent: 'Your Private Detail' }),
            el('p', { textContent: (item && item.privateDetails) ? item.privateDetails : 'No private detail recorded on this listing.' })
          ])
        ]);

        const footerActions = el('div', { className: 'action-btn-row' });

        if (claim.status === 'pending') {
          const noteInput = el('input', {
            type: 'text',
            className: 'input-sm',
            placeholder: 'Optional note (required when rejecting)…'
          });

          const approveBtn = el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            textContent: 'Approve & Issue Code',
            onClick: async () => {
              try {
                approveBtn.disabled = true;
                const handoverRec = await createHandover(claim.id, claim.itemId);
                await updateClaim(claim.id, {
                  status: 'approved',
                  adminFeedback: noteInput.value.trim() || `Approved by ${user.fullName}. Handover code: ${handoverRec.code}`,
                  reviewedAt: new Date().toISOString()
                });
                if (!claim.itemId.startsWith('feat_') && !claim.itemId.startsWith('locitm_')) {
                  await updateItem(claim.itemId, { status: 'handover_pending' });
                }
                await addNotification(claim.claimantId, `Your claim on "${claim.itemTitle}" was approved! Handover code: ${handoverRec.code} (expires in 30 mins).`);
                await addAuditLog(user.fullName, 'OWNER_CLAIM_APPROVED', `Approved claim by ${claim.claimantName} for "${claim.itemTitle}". Code: ${handoverRec.code}`);
                showToast(`Approved! Handover code: ${handoverRec.code}`, 'success');
                render();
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
              const note = noteInput.value.trim();
              if (!note) {
                showToast('Please enter a reason for rejecting.', 'error');
                noteInput.focus();
                return;
              }
              try {
                rejectBtn.disabled = true;
                await updateClaim(claim.id, {
                  status: 'rejected',
                  adminFeedback: note,
                  reviewedAt: new Date().toISOString()
                });
                await addNotification(claim.claimantId, `Your claim on "${claim.itemTitle}" was rejected: ${note}`);
                await addAuditLog(user.fullName, 'OWNER_CLAIM_REJECTED', `Rejected claim by ${claim.claimantName} for "${claim.itemTitle}": ${note}`);
                showToast('Claim rejected.', 'info');
                render();
              } catch (err) {
                rejectBtn.disabled = false;
                showToast(err.message || 'Could not reject claim.', 'error');
              }
            }
          });

          footerActions.append(noteInput, approveBtn, rejectBtn);
        } else if (claim.status === 'approved') {
          const otpVerifyInput = el('input', {
            type: 'text',
            className: 'input-sm otp-verify-input',
            maxlength: '6',
            placeholder: 'Enter claimant 6-digit OTP…'
          });

          const handoverBtn = el('button', {
            type: 'button',
            className: 'btn btn-success btn-sm',
            textContent: 'Verify OTP & Mark Returned',
            onClick: async () => {
              const entered = otpVerifyInput.value.trim();
              if (handover) {
                if (new Date(handover.expiresAt).getTime() < Date.now()) {
                  showToast('This handover code has expired. Reject or contact admin to re-issue.', 'error');
                  return;
                }
                if (entered !== handover.code) {
                  showToast('Invalid 6-digit OTP code. Ask the claimant for their code.', 'error');
                  otpVerifyInput.classList.add('input-error');
                  otpVerifyInput.focus();
                  return;
                }
              }
              otpVerifyInput.classList.remove('input-error');
              try {
                handoverBtn.disabled = true;
                await updateClaim(claim.id, { status: 'handed_over', reviewedAt: new Date().toISOString() });
                if (!claim.itemId.startsWith('feat_') && !claim.itemId.startsWith('locitm_')) {
                  await updateItem(claim.itemId, { status: 'recovered' });
                }
                await addNotification(claim.claimantId, `"${claim.itemTitle}" has been verified via OTP and marked Returned!`);
                await addAuditLog(user.fullName, 'OWNER_HANDED_OVER', `Verified OTP and marked "${claim.itemTitle}" as returned to ${claim.claimantName}.`);
                showToast('OTP verified! Item marked as Returned.', 'success');
                render();
              } catch (err) {
                handoverBtn.disabled = false;
                showToast(err.message || 'Could not complete handover.', 'error');
              }
            }
          });

          footerActions.append(otpVerifyInput, handoverBtn);
        } else if (claim.adminFeedback) {
          footerActions.appendChild(el('span', { className: 'muted-text', textContent: `Note: ${claim.adminFeedback}` }));
        }

        return el('div', { className: 'card claim-card fade-up' }, [
          el('div', { className: 'claim-card-header' }, [
            el('div', {}, [
              el('a', { href: `item.html?id=${encodeURIComponent(claim.itemId)}`, className: 'claim-item-title', textContent: claim.itemTitle }),
              el('div', { className: 'claim-meta', textContent: `From ${claim.claimantName} (${claim.claimantEmail}) · ${formatRelativeTime(claim.createdAt)}` })
            ]),
            el('span', { className: getStatusBadgeClass(claim.status), textContent: formatStatusLabel(claim.status) })
          ]),
          evidenceGrid,
          footerActions
        ]);
      });

      listEl.replaceChildren(...incomingCards);
    }

    await render();
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (document.body.dataset.page === 'claims') {
      initClaimsPage();
    }
  });
})();
