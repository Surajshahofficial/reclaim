/**
 * RECLAIM — BMSCE Lost & Found
 * My Claims Page (Supabase)
 */
(function () {
  'use strict';

  const { listClaims, updateClaim, listHandovers, addAuditLog } = window.ReclaimDB;
  const {
    el,
    renderUserSidebar,
    formatDateTime,
    formatStatusLabel,
    getStatusBadgeClass,
    showToast,
    confirmDialog
  } = window.ReclaimUI;
  const { requireAuth } = window.ReclaimAuth;

  // My Claims page: list all claims submitted by the logged-in user with status and handover code
  async function initClaimsPage() {
    renderHeader('claims');
    renderFooter();
    const user = await requireAuth();
    if (!user) return;

    await renderUserSidebar('claims');

    const listEl = document.getElementById('claims-list');
    const emptyEl = document.getElementById('claims-empty');
    if (!listEl) return;

    async function render() {
      let myClaims = [];
      let handovers = [];
      try {
        [myClaims, handovers] = await Promise.all([
          listClaims({ claimantId: user.id }),
          listHandovers()
        ]);
      } catch {
        showToast('Failed to load claims.', 'error');
        return;
      }

      if (myClaims.length === 0) {
        listEl.replaceChildren();
        emptyEl?.classList.remove('hidden');
        return;
      }

      emptyEl?.classList.add('hidden');
      const cards = myClaims.map(claim => {
        const handover = handovers.find(h => h.claimId === claim.id);

        // Show the 6-digit handover code and 30-minute expiry if admin approved this claim
        let handoverBox = null;
        if (handover && claim.status === 'approved') {
          const isExpired = new Date(handover.expiresAt).getTime() < Date.now();
          handoverBox = el('div', { className: `handover-code-box${isExpired ? ' expired' : ''}` }, [
            el('div', {}, [
              el('span', { className: 'meta-label', textContent: '6-Digit Handover Code' }),
              el('strong', { className: 'handover-digits', textContent: handover.code })
            ]),
            el('span', {
              className: 'handover-expiry',
              textContent: isExpired
                ? `Expired at ${formatDateTime(handover.expiresAt)}`
                : `Valid until ${formatDateTime(handover.expiresAt)} — show this at pickup`
            })
          ]);
        }

        const feedbackBox = claim.adminFeedback
          ? el('div', { className: 'claim-feedback' }, [
              el('strong', { textContent: 'Admin Note: ' }),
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
                  message: `Withdraw your ownership claim for "${claim.itemTitle}"?`,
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
            el('span', { className: 'meta-label', textContent: 'Your Ownership Proof' }),
            el('p', { textContent: claim.ownershipDetails })
          ]),
          handoverBox,
          feedbackBox
        ]);
      });

      listEl.replaceChildren(...cards);
    }

    await render();
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (document.body.dataset.page === 'claims') {
      initClaimsPage();
    }
  });
})();
