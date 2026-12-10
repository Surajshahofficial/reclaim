/**
 * RECLAIM — BMSCE Lost & Found
 * Two-Pane Messaging Inbox (Supabase + Live Realtime Updates)
 */
(function () {
  'use strict';

  const {
    client,
    buildConversationKey,
    listMyMessages,
    sendMessage: apiSendMessage,
    markConversationRead,
    getItemById,
    listItems
  } = window.ReclaimDB;
  const {
    el,
    renderHeader,
    renderFooter,
    renderUserSidebar,
    formatRelativeTime,
    formatDateTime,
    showToast
  } = window.ReclaimUI;
  const { requireAuth } = window.ReclaimAuth;

  // Messages page: two-pane inbox where only the two participants can view and reply to a chat
  async function initMessagesPage() {
    renderHeader('messages');
    renderFooter();
    const user = await requireAuth();
    if (!user) return;

    await renderUserSidebar('messages');

    const params = new URLSearchParams(window.location.search);
    const paramItemId = params.get('itemId');
    const paramOtherUserId = params.get('userId');

    const convListEl = document.getElementById('conv-list');
    const threadHeaderEl = document.getElementById('thread-header');
    const threadMessagesEl = document.getElementById('thread-messages');
    const threadForm = document.getElementById('thread-send-form');
    const threadInput = document.getElementById('thread-input');
    const threadEmptyEl = document.getElementById('thread-empty-state');
    const threadActiveEl = document.getElementById('thread-active-pane');

    let activeConvKey = null;
    let pendingDraftThread = null;
    let lastRenderedSignature = '';

    if (paramItemId && paramOtherUserId && paramOtherUserId !== user.id) {
      const item = await getItemById(paramItemId).catch(() => null);
      if (item) {
        const key = buildConversationKey(item.id, user.id, paramOtherUserId);
        activeConvKey = key;
        pendingDraftThread = {
          key,
          itemId: item.id,
          itemTitle: item.title,
          otherId: paramOtherUserId,
          otherName: item.reporterName || 'Campus Member',
          messages: [],
          unreadCount: 0,
          lastAt: new Date().toISOString()
        };
      }
    }

    // Group all messages into conversations keyed by item + user pair, newest first
    async function buildConversations() {
      const [myMsgs, allItems] = await Promise.all([
        listMyMessages(user.id),
        listItems().catch(() => [])
      ]);

      const map = new Map();
      for (const msg of myMsgs) {
        const otherId = msg.senderId === user.id ? msg.recipientId : msg.senderId;
        const otherName = msg.senderId === user.id ? msg.recipientName : msg.senderName;
        if (!map.has(msg.conversationKey)) {
          const item = allItems.find(i => i.id === msg.itemId);
          map.set(msg.conversationKey, {
            key: msg.conversationKey,
            itemId: msg.itemId,
            itemTitle: item ? item.title : 'Listing',
            otherId,
            otherName,
            messages: [],
            unreadCount: 0,
            lastAt: msg.createdAt
          });
        }
        const conv = map.get(msg.conversationKey);
        conv.messages.push(msg);
        if (msg.recipientId === user.id && !msg.isRead) conv.unreadCount += 1;
        if (new Date(msg.createdAt) > new Date(conv.lastAt)) conv.lastAt = msg.createdAt;
      }

      if (pendingDraftThread && !map.has(pendingDraftThread.key)) {
        map.set(pendingDraftThread.key, pendingDraftThread);
      }

      return Array.from(map.values()).sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt));
    }

    async function render(force) {
      let conversations = await buildConversations();
      if (!activeConvKey && conversations.length > 0) {
        activeConvKey = conversations[0].key;
      }

      // Mark unread messages as read when the user opens this conversation
      if (activeConvKey) {
        const targetConv = conversations.find(c => c.key === activeConvKey);
        if (targetConv && targetConv.unreadCount > 0) {
          await markConversationRead(activeConvKey, user.id);
          await renderUserSidebar('messages');
          conversations = await buildConversations();
        }
      }

      const signature = `${activeConvKey}|${conversations.map(c => `${c.key}:${c.messages.length}:${c.unreadCount}`).join(',')}`;
      if (!force && signature === lastRenderedSignature) return;
      lastRenderedSignature = signature;

      if (conversations.length === 0) {
        convListEl.replaceChildren(
          el('div', { className: 'conv-empty', textContent: 'No conversations yet. Message a reporter from any listing!' })
        );
      } else {
        const items = conversations.map(conv => {
          const lastMsg = conv.messages[conv.messages.length - 1];
          const preview = lastMsg ? lastMsg.body : 'Start a conversation…';
          const isActive = conv.key === activeConvKey;
          return el('button', {
            type: 'button',
            className: `conv-item${isActive ? ' active' : ''}`,
            onClick: () => {
              activeConvKey = conv.key;
              render(true);
            }
          }, [
            el('div', { className: 'conv-item-top' }, [
              el('strong', { className: 'conv-name', textContent: conv.otherName }),
              el('span', { className: 'conv-time', textContent: lastMsg ? formatRelativeTime(lastMsg.createdAt) : 'New' })
            ]),
            el('div', { className: 'conv-item-title', textContent: conv.itemTitle }),
            el('div', { className: 'conv-item-bottom' }, [
              el('span', { className: 'conv-preview', textContent: preview }),
              conv.unreadCount > 0 ? el('span', { className: 'unread-count-pill', textContent: String(conv.unreadCount) }) : null
            ])
          ]);
        });
        convListEl.replaceChildren(...items);
      }

      const activeConv = conversations.find(c => c.key === activeConvKey);
      if (!activeConv) {
        threadActiveEl.classList.add('hidden');
        threadEmptyEl.classList.remove('hidden');
        return;
      }

      threadEmptyEl.classList.add('hidden');
      threadActiveEl.classList.remove('hidden');

      threadHeaderEl.replaceChildren(
        el('div', { className: 'thread-header-info' }, [
          el('strong', { textContent: activeConv.otherName }),
          el('a', {
            href: `item.html?id=${encodeURIComponent(activeConv.itemId)}`,
            className: 'thread-item-link',
            textContent: activeConv.itemTitle
          })
        ])
      );

      if (activeConv.messages.length === 0) {
        threadMessagesEl.replaceChildren(
          el('div', { className: 'thread-start-note', textContent: `Send a message to ${activeConv.otherName} about "${activeConv.itemTitle}".` })
        );
      } else {
        const bubbles = activeConv.messages.map(m => {
          const isMine = m.senderId === user.id;
          return el('div', { className: `msg-row ${isMine ? 'msg-mine' : 'msg-theirs'}` }, [
            el('div', { className: 'msg-bubble' }, [
              el('p', { textContent: m.body }),
              el('span', { className: 'msg-time', textContent: formatDateTime(m.createdAt) })
            ])
          ]);
        });
        threadMessagesEl.replaceChildren(...bubbles);
        threadMessagesEl.scrollTop = threadMessagesEl.scrollHeight;
      }
    }

    async function handleSend() {
      const body = threadInput.value.trim();
      if (!body) return;
      const conversations = await buildConversations();
      const activeConv = conversations.find(c => c.key === activeConvKey);
      if (!activeConv) {
        showToast('Select a conversation first.', 'error');
        return;
      }
      try {
        await apiSendMessage({
          conversationKey: activeConv.key,
          itemId: activeConv.itemId,
          senderId: user.id,
          senderName: user.fullName,
          recipientId: activeConv.otherId,
          recipientName: activeConv.otherName,
          body
        });
        pendingDraftThread = null;
        threadInput.value = '';
        await render(true);
      } catch (err) {
        showToast(err.message || 'Failed to send message.', 'error');
      }
    }

    threadForm?.addEventListener('submit', e => {
      e.preventDefault();
      handleSend();
    });

    threadInput?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });

    await render(true);

    // Real-time subscription + 4s fallback poll so incoming messages appear instantly without refreshing
    let channel = null;
    try {
      channel = client
        .channel(`inbox_${user.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => {
          render(false);
        })
        .subscribe();
    } catch {
      channel = null;
    }

    const pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        render(false);
      }
    }, 4000);

    window.addEventListener('beforeunload', () => {
      clearInterval(pollTimer);
      if (channel) client.removeChannel(channel);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (document.body.dataset.page === 'messages') {
      initMessagesPage();
    }
  });
})();
