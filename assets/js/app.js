(function () {
  'use strict';

  var COLORS = ['#2AABEE', '#8B6BFF', '#FF5CA8', '#FFB547', '#4DFFA6', '#5B8CFF', '#FF7A59'];
  var NICK_KEY = 'forum_chat_nick';
  var COLOR_KEY = 'forum_chat_color';
  var WP_KEY = 'forum_chat_wallpaper';
  var WALLPAPERS = [
    { id: 'mist', label: 'Туман' },
    { id: 'dusk', label: 'Закат' },
    { id: 'aurora', label: 'Север' },
    { id: 'sand', label: 'Песок' },
    { id: 'night', label: 'Ночь' },
    { id: 'geo', label: 'Точки' }
  ];

  var FALLBACK_EMOJIS = [
    '😀', '😁', '😂', '🤣', '😊', '😍', '🥰', '😎',
    '🤔', '😴', '😭', '😤', '👍', '👎', '👏', '🙏',
    '🔥', '✨', '🎉', '❤️', '💯', '🚀', '⚡', '🌟',
    '😅', '🤝', '👀', '💪', '🥳', '🫡', '😇', '😜'
  ];
  var FALLBACK_PREMIUM = [
    { id: 'rocket', glyph: '🚀' },
    { id: 'fire', glyph: '🔥' },
    { id: 'gem', glyph: '💎' },
    { id: 'crown', glyph: '👑' },
    { id: 'trophy', glyph: '🏆' },
    { id: 'star', glyph: '🌟' },
    { id: 'boom', glyph: '💥' },
    { id: 'unicorn', glyph: '🦄' },
    { id: 'dragon', glyph: '🐉' },
    { id: 'alien', glyph: '👽' },
    { id: 'robot', glyph: '🤖' },
    { id: 'party', glyph: '🥳' }
  ];

  var state = {
    user: null,
    chats: [],
    chatsSig: '',
    chat: null,
    messages: [],
    pollTimer: 0,
    selectedColor: localStorage.getItem(COLOR_KEY) || COLORS[0],
    pendingAvatar: null,
    wallpaper: localStorage.getItem(WP_KEY) || 'mist',
    soundOn: true,
    lastPeerUserId: null,
    stickersLoaded: false,
    stickersUnlocked: false,
    stickerTab: 'emoji',
    emojiList: FALLBACK_EMOJIS.slice(),
    premiumItems: FALLBACK_PREMIUM.slice(),
    premiumPrice: 10
  };

  var els = {
    auth: document.getElementById('view-auth'),
    list: document.getElementById('view-list'),
    chat: document.getElementById('view-chat'),
    authForm: document.getElementById('auth-form'),
    authNick: document.getElementById('auth-nick'),
    authPin: document.getElementById('auth-pin'),
    authColors: document.getElementById('auth-colors'),
    authError: document.getElementById('auth-error'),
    authLogin: document.getElementById('auth-login'),
    authAvatarPreview: document.getElementById('auth-avatar-preview'),
    authAvatarFile: document.getElementById('auth-avatar-file'),
    authAvatarClear: document.getElementById('auth-avatar-clear'),
    meLabel: document.getElementById('me-label'),
    meAvatar: document.getElementById('me-avatar'),
    btnEditAvatar: document.getElementById('btn-edit-avatar'),
    profileAvatarFile: document.getElementById('profile-avatar-file'),
    chatList: document.getElementById('chat-list'),
    searchPanel: document.getElementById('search-panel'),
    searchInput: document.getElementById('search-input'),
    searchResults: document.getElementById('search-results'),
    btnSearch: document.getElementById('btn-search'),
    btnLogout: document.getElementById('btn-logout'),
    btnBack: document.getElementById('btn-back'),
    btnClearChat: document.getElementById('btn-clear-chat'),
    btnMembers: document.getElementById('btn-members'),
    membersPanel: document.getElementById('members-panel'),
    membersList: document.getElementById('members-list'),
    btnWallpaper: document.getElementById('btn-wallpaper'),
    wallpaperPanel: document.getElementById('wallpaper-panel'),
    wallpaperSwatches: document.getElementById('wallpaper-swatches'),
    chatTitle: document.getElementById('chat-title'),
    chatSub: document.getElementById('chat-sub'),
    chatAvatar: document.getElementById('chat-avatar'),
    messages: document.getElementById('messages'),
    stickerPanel: document.getElementById('sticker-panel'),
    stickerEmoji: document.getElementById('sticker-emoji'),
    stickerPremium: document.getElementById('sticker-premium'),
    stickerPay: document.getElementById('sticker-pay'),
    stickerPremiumGrid: document.getElementById('sticker-premium-grid'),
    btnBuyStickers: document.getElementById('btn-buy-stickers'),
    btnAttach: document.getElementById('btn-attach'),
    chatImageFile: document.getElementById('chat-image-file'),
    btnStickers: document.getElementById('btn-stickers'),
    composer: document.getElementById('composer'),
    composerInput: document.getElementById('composer-input'),
    btnDm: document.getElementById('btn-dm-from-chat')
  };

  function isDmvas() {
    return !!(state.user && String(state.user.nickname || '').toLowerCase() === 'dmvas');
  }

  function msgKey(m) {
    return m.id ? ('id:' + m.id) : ('c:' + (m.client_msg_id || ''));
  }

  function chatsSignature(list) {
    return (list || []).map(function (c) {
      var p = c.preview || {};
      var peer = c.peer || {};
      return [
        c.id,
        c.unread || 0,
        p.id || '',
        p.text || '',
        p.created_at || '',
        peer.online ? 1 : 0,
        peer.avatar_url || ''
      ].join('|');
    }).join(';;');
  }

  function show(view) {
    els.auth.hidden = view !== 'auth';
    els.list.hidden = view !== 'list';
    els.chat.hidden = view !== 'chat';
    if (view !== 'chat') {
      closeWallpaperPanel();
      closeMembersPanel();
      closeStickerPanel();
    }
  }

  function closeWallpaperPanel() {
    if (!els.wallpaperPanel) return;
    els.wallpaperPanel.hidden = true;
    if (els.btnWallpaper) els.btnWallpaper.setAttribute('aria-expanded', 'false');
  }

  function closeMembersPanel() {
    if (!els.membersPanel) return;
    els.membersPanel.hidden = true;
    if (els.btnMembers) els.btnMembers.setAttribute('aria-expanded', 'false');
  }

  function closeStickerPanel() {
    if (!els.stickerPanel) return;
    els.stickerPanel.hidden = true;
    if (els.btnStickers) els.btnStickers.setAttribute('aria-expanded', 'false');
  }

  function membersWord(n) {
    var k = n % 100;
    var m = n % 10;
    if (k > 10 && k < 20) return n + ' участников';
    if (m === 1) return n + ' участник';
    if (m >= 2 && m <= 4) return n + ' участника';
    return n + ' участников';
  }

  function renderMembers(list) {
    if (!els.membersList) return;
    els.membersList.innerHTML = '';
    (list || []).forEach(function (u) {
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'member-row';
      if (u.me) row.disabled = true;
      row.innerHTML =
        avatarHtml(u.avatar_color, u.nickname, u.avatar_url, !!u.online) +
        '<div class="member-meta">' +
          '<div class="member-name"></div>' +
          '<div class="member-tag"></div>' +
        '</div>';
      row.querySelector('.member-name').textContent = u.nickname;
      row.querySelector('.member-tag').textContent = u.me
        ? 'это вы'
        : (u.online ? 'в сети · написать' : 'не в сети · написать');
      if (u.online && !u.me) row.querySelector('.member-tag').classList.add('online-label');
      if (!u.me) {
        row.addEventListener('click', function () {
          closeMembersPanel();
          openDmWith({
            id: u.id,
            nickname: u.nickname,
            avatar_color: u.avatar_color,
            avatar_url: u.avatar_url || null,
            online: !!u.online
          });
        });
      }
      els.membersList.appendChild(row);
    });
  }

  async function loadMembers() {
    if (!state.chat || state.chat.type !== 'group') return;
    try {
      var res = await API.members(state.chat.id);
      var list = res.members || [];
      renderMembers(list);
      els.chatSub.textContent = membersWord(list.length || res.count || 0);
    } catch (e) {
      els.chatSub.textContent = 'общий чат форума';
    }
  }

  function applyWallpaper(id) {
    var ok = false;
    for (var i = 0; i < WALLPAPERS.length; i++) {
      if (WALLPAPERS[i].id === id) { ok = true; break; }
    }
    if (!ok) id = 'mist';
    state.wallpaper = id;
    localStorage.setItem(WP_KEY, id);
    els.messages.setAttribute('data-wallpaper', id);
    if (els.wallpaperSwatches) {
      var nodes = els.wallpaperSwatches.querySelectorAll('.wp-swatch');
      for (var j = 0; j < nodes.length; j++) {
        nodes[j].classList.toggle('on', nodes[j].getAttribute('data-wp') === id);
      }
    }
  }

  function renderWallpapers() {
    if (!els.wallpaperSwatches) return;
    els.wallpaperSwatches.innerHTML = '';
    WALLPAPERS.forEach(function (wp) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'wp-swatch' + (wp.id === state.wallpaper ? ' on' : '');
      b.setAttribute('data-wp', wp.id);
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', wp.id === state.wallpaper ? 'true' : 'false');
      b.title = wp.label;
      b.innerHTML = '<span></span>';
      b.querySelector('span').textContent = wp.label;
      b.addEventListener('click', function () {
        applyWallpaper(wp.id);
        closeWallpaperPanel();
      });
      els.wallpaperSwatches.appendChild(b);
    });
  }

  function initial(nick) {
    var t = (nick || '?').trim();
    return t ? t.charAt(0).toUpperCase() : '?';
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function escapeAttr(s) {
    return escapeHtml(s).replace(/'/g, '&#39;');
  }

  function avatarHtml(color, nick, url, online) {
    var cls = 'avatar' + (url ? ' avatar-img' : '') + (online ? ' is-online' : '');
    var style = url
      ? "background-image:url('" + escapeAttr(url) + "')"
      : 'background:' + (color || '#8B6BFF');
    var text = url ? '' : escapeHtml(initial(nick));
    return '<div class="' + cls + '" style="' + style + '">' + text + '</div>';
  }

  function paintAvatarEl(el, color, nick, url, online) {
    if (!el) return;
    el.className = 'avatar' + (url ? ' avatar-img' : '') + (online ? ' is-online' : '');
    if (url) {
      el.style.background = '';
      el.style.backgroundImage = "url('" + url + "')";
      el.textContent = '';
    } else {
      el.style.backgroundImage = '';
      el.style.background = color || '#8B6BFF';
      el.textContent = initial(nick);
    }
  }

  function compressImageFile(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      if (!file || !file.type || file.type.indexOf('image/') !== 0) {
        reject(new Error('Выберите изображение'));
        return;
      }
      var img = new Image();
      var obj = URL.createObjectURL(file);
      img.onload = function () {
        var side = Math.max(1, maxSide || 160);
        var scale = Math.min(1, side / Math.max(img.width, img.height));
        var w = Math.max(1, Math.round(img.width * scale));
        var h = Math.max(1, Math.round(img.height * scale));
        if (maxSide === 160) {
          w = side;
          h = side;
          var canvasSq = document.createElement('canvas');
          canvasSq.width = w;
          canvasSq.height = h;
          var ctxSq = canvasSq.getContext('2d');
          var crop = Math.min(img.width, img.height);
          var sx = (img.width - crop) / 2;
          var sy = (img.height - crop) / 2;
          ctxSq.drawImage(img, sx, sy, crop, crop, 0, 0, w, h);
          URL.revokeObjectURL(obj);
          resolve(canvasSq.toDataURL('image/jpeg', quality || 0.86));
          return;
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(obj);
        resolve(canvas.toDataURL('image/jpeg', quality || 0.82));
      };
      img.onerror = function () {
        URL.revokeObjectURL(obj);
        reject(new Error('Не удалось прочитать фото'));
      };
      img.src = obj;
    });
  }

  function compressAvatarFile(file) {
    return compressImageFile(file, 160, 0.86);
  }

  function compressChatImage(file) {
    return compressImageFile(file, 1280, 0.82);
  }

  function refreshAuthAvatarPreview() {
    var nick = (els.authNick && els.authNick.value) || '?';
    paintAvatarEl(els.authAvatarPreview, state.selectedColor, nick, state.pendingAvatar, false);
    if (els.authAvatarClear) els.authAvatarClear.hidden = !state.pendingAvatar;
  }

  async function uploadPendingAvatar() {
    if (!state.pendingAvatar) return;
    try {
      var res = await API.setAvatar(state.pendingAvatar);
      state.user = res.user;
      state.pendingAvatar = null;
      refreshAuthAvatarPreview();
      updateMeChrome();
    } catch (e) {
      setAuthError(e.message || 'Не удалось загрузить аватар');
    }
  }

  function updateMeChrome() {
    if (!state.user) return;
    els.meLabel.textContent = state.user.nickname;
    paintAvatarEl(
      els.meAvatar,
      state.user.avatar_color,
      state.user.nickname,
      state.user.avatar_url,
      true
    );
  }

  function fmtTime(iso) {
    if (!iso) return '';
    var d = new Date(iso.replace(' ', 'T'));
    if (isNaN(d.getTime())) return '';
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function dayKey(iso) {
    return (iso || '').slice(0, 10);
  }

  function beep() {
    if (!state.soundOn) return;
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.03;
      o.connect(g); g.connect(ctx.destination);
      o.start();
      setTimeout(function () { o.stop(); ctx.close(); }, 80);
    } catch (e) {}
  }

  function renderColors() {
    els.authColors.innerHTML = '';
    COLORS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.style.background = c;
      if (c === state.selectedColor) b.classList.add('on');
      b.addEventListener('click', function () {
        state.selectedColor = c;
        localStorage.setItem(COLOR_KEY, c);
        renderColors();
        refreshAuthAvatarPreview();
      });
      els.authColors.appendChild(b);
    });
    refreshAuthAvatarPreview();
  }

  function setAuthError(msg) {
    if (!msg) {
      els.authError.hidden = true;
      els.authError.textContent = '';
      return;
    }
    els.authError.hidden = false;
    els.authError.textContent = msg;
  }

  async function boot() {
    renderColors();
    var saved = localStorage.getItem(NICK_KEY);
    if (saved) els.authNick.value = saved;

    try {
      var me = await API.me();
      if (me.user) {
        state.user = me.user;
        // Нельзя ронять на экран входа, если список чатов временно упал.
        try {
          await enterApp();
        } catch (e) {
          localStorage.setItem(NICK_KEY, state.user.nickname);
          updateMeChrome();
          show('list');
          startListPoll();
        }
        return;
      }
    } catch (e) {}
    show('auth');
  }

  async function enterApp() {
    localStorage.setItem(NICK_KEY, state.user.nickname);
    updateMeChrome();
    show('list');
    await uploadPendingAvatar();
    await refreshChats();
    startListPoll();
  }

  async function refreshChats() {
    var res = await API.chats();
    var next = res.chats || [];
    // Общий чат обязан быть; если API вдруг отдал пусто — не затираем UI в ноль без нужды.
    if (!next.length && state.chats.length) return;
    var sig = chatsSignature(next);
    if (sig === state.chatsSig) return;
    state.chats = next;
    state.chatsSig = sig;
    renderChatList();
  }

  function renderChatList() {
    els.chatList.innerHTML = '';
    state.chats.forEach(function (c) {
      var row = document.createElement('div');
      row.className = 'chat-row';
      var color = c.type === 'group' ? '#5b45ff' : (c.peer && c.peer.avatar_color) || '#8B6BFF';
      var nick = c.type === 'group' ? 'Ч' : (c.peer && c.peer.nickname) || '?';
      var url = c.type === 'group' ? null : (c.peer && c.peer.avatar_url) || null;
      var online = c.type === 'dm' && c.peer && c.peer.online;
      var preview = c.preview ? ((c.preview.nickname ? c.preview.nickname + ': ' : '') + c.preview.text) : 'Нет сообщений';
      var time = c.preview ? fmtTime(c.preview.created_at) : '';
      if (c.unread) row.classList.add('unread');
      row.innerHTML =
        avatarHtml(color, nick, url, online) +
        '<div class="chat-row-body">' +
          '<div class="chat-row-top">' +
            '<div class="chat-row-title"></div>' +
            '<div class="chat-row-time"></div>' +
          '</div>' +
          '<div class="chat-row-preview"></div>' +
        '</div>' +
        (c.unread ? '<span class="badge">' + c.unread + '</span>' : '');
      row.querySelector('.chat-row-title').textContent = c.title;
      row.querySelector('.chat-row-time').textContent = time;
      row.querySelector('.chat-row-preview').textContent = preview;
      row.addEventListener('click', function () { openChat(c); });
      els.chatList.appendChild(row);
    });
  }

  function stopPoll() {
    if (state.pollTimer) {
      clearTimeout(state.pollTimer);
      state.pollTimer = 0;
    }
  }

  function startListPoll() {
    stopPoll();
    async function tick() {
      try {
        if (!state.chat) {
          try { await API.presence(); } catch (e1) {}
          await refreshChats();
        }
      } catch (e) {}
      state.pollTimer = setTimeout(tick, 2500);
    }
    state.pollTimer = setTimeout(tick, 2500);
  }

  async function refreshOpenChatPresence() {
    if (!state.chat) return;
    if (state.chat.type === 'dm') {
      try {
        var res = await API.chats();
        var next = res.chats || [];
        state.chats = next;
        state.chatsSig = chatsSignature(next);
        var found = null;
        for (var i = 0; i < next.length; i++) {
          if (next[i].id === state.chat.id) { found = next[i]; break; }
        }
        if (found && found.peer) {
          state.chat.peer = found.peer;
          state.chat.title = found.title || state.chat.title;
          els.chatSub.textContent = found.peer.online ? 'в сети' : 'не в сети';
          paintAvatarEl(
            els.chatAvatar,
            found.peer.avatar_color,
            found.peer.nickname,
            found.peer.avatar_url,
            !!found.peer.online
          );
        }
      } catch (e) {}
      return;
    }
    if (state.chat.type === 'group' && els.membersPanel && !els.membersPanel.hidden) {
      await loadMembers();
    }
  }

  function startChatPoll() {
    stopPoll();
    async function tick() {
      try {
        if (state.chat) {
          try { await API.presence(); } catch (e1) {}
          await refreshOpenChatPresence();
          await pullNew();
        }
      } catch (e) {}
      state.pollTimer = setTimeout(tick, 1200);
    }
    state.pollTimer = setTimeout(tick, 1200);
  }

  async function openChat(chat) {
    state.chat = chat;
    state.messages = [];
    state.lastPeerUserId = null;
    show('chat');
    els.chatTitle.textContent = chat.title;
    els.chatSub.textContent = chat.type === 'group'
      ? 'общий чат форума'
      : ((chat.peer && chat.peer.online) ? 'в сети' : 'не в сети');
    var color = chat.type === 'group' ? '#5b45ff' : (chat.peer && chat.peer.avatar_color) || '#8B6BFF';
    var nick = chat.type === 'group' ? 'Ч' : (chat.peer && chat.peer.nickname) || '?';
    var url = chat.type === 'group' ? null : (chat.peer && chat.peer.avatar_url) || null;
    var online = chat.type === 'dm' && chat.peer && chat.peer.online;
    paintAvatarEl(els.chatAvatar, color, nick, url, online);
    els.btnDm.hidden = chat.type !== 'group';
    els.btnMembers.hidden = chat.type !== 'group';
    els.btnClearChat.hidden = !(chat.type === 'group' && isDmvas());
    closeMembersPanel();
    closeWallpaperPanel();
    closeStickerPanel();
    if (els.membersList) els.membersList.innerHTML = '';
    els.messages.innerHTML = '';
    var res = await API.messages(chat.id, { limit: 50 });
    state.messages = res.messages || [];
    renderMessages(true, false);
    if (chat.type === 'group') loadMembers();
    startChatPoll();
    els.composerInput.focus();
  }

  function findBubbleEl(m) {
    var key = msgKey(m);
    var nodes = els.messages.querySelectorAll('.bubble');
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].dataset.key === key) return nodes[i];
      if (m.client_msg_id && nodes[i].dataset.client === m.client_msg_id) return nodes[i];
      if (m.id && nodes[i].dataset.id === String(m.id)) return nodes[i];
    }
    return null;
  }

  function msgKind(m) {
    return m.kind || (m.url ? 'image' : ((m.glyph || m.sticker_id) ? 'sticker' : 'text'));
  }

  function fillBubbleBody(b, m) {
    var body = b.querySelector('.bubble-body');
    if (!body) return;
    body.innerHTML = '';
    var kind = msgKind(m);
    if (kind === 'image' && m.url) {
      var img = document.createElement('img');
      img.className = 'msg-image';
      img.src = m.url;
      img.alt = 'Фото';
      img.loading = 'lazy';
      img.addEventListener('click', function () {
        window.open(m.url, '_blank', 'noopener');
      });
      body.appendChild(img);
    } else if (kind === 'sticker') {
      var st = document.createElement('div');
      st.className = 'sticker-glyph';
      st.textContent = m.glyph || m.text || '⭐';
      body.appendChild(st);
    } else {
      var text = document.createElement('div');
      text.className = 'text';
      text.textContent = m.text || '';
      body.appendChild(text);
    }
  }

  function buildBubble(m, prevUser, animate) {
    var kind = msgKind(m);
    var media = kind === 'image' || kind === 'sticker';
    var b = document.createElement('div');
    b.className = 'bubble ' + (m.mine ? 'mine' : 'theirs') +
      (media ? ' media-bubble' : '') +
      (m.pending ? ' pending' : '') +
      (m.failed ? ' failed' : '');
    if (animate) b.classList.add('enter');
    b.dataset.key = msgKey(m);
    if (m.id) b.dataset.id = String(m.id);
    if (m.client_msg_id) b.dataset.client = m.client_msg_id;
    var showWho = !m.mine && state.chat && state.chat.type === 'group' && prevUser !== m.user_id;
    b.innerHTML =
      (showWho ? '<div class="who"></div>' : '') +
      '<div class="bubble-body"></div>' +
      '<div class="meta"><span class="t"></span></div>';
    if (showWho) {
      b.querySelector('.who').textContent = m.nickname;
      b.querySelector('.who').style.color = m.avatar_color || '#2AABEE';
      b.querySelector('.who').style.cursor = 'pointer';
      b.querySelector('.who').addEventListener('click', function () {
        openDmWith({
          id: m.user_id,
          nickname: m.nickname,
          avatar_color: m.avatar_color,
          avatar_url: m.avatar_url || null
        });
      });
    }
    fillBubbleBody(b, m);
    b.querySelector('.t').textContent = fmtTime(m.created_at) + (m.pending ? ' …' : '') + (m.failed ? ' !' : '');
    return b;
  }

  function patchBubble(el, m) {
    var kind = msgKind(m);
    var media = kind === 'image' || kind === 'sticker';
    el.className = 'bubble ' + (m.mine ? 'mine' : 'theirs') +
      (media ? ' media-bubble' : '') +
      (m.pending ? ' pending' : '') +
      (m.failed ? ' failed' : '');
    el.dataset.key = msgKey(m);
    if (m.id) el.dataset.id = String(m.id);
    if (m.client_msg_id) el.dataset.client = m.client_msg_id;
    fillBubbleBody(el, m);
    var t = el.querySelector('.t');
    if (t) t.textContent = fmtTime(m.created_at) + (m.pending ? ' …' : '') + (m.failed ? ' !' : '');
  }

  function renderMessages(scrollBottom, animate) {
    var box = els.messages;
    var nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.innerHTML = '';
    var lastDay = '';
    var prevUser = null;
    state.messages.forEach(function (m) {
      var day = dayKey(m.created_at);
      if (day && day !== lastDay) {
        lastDay = day;
        var sep = document.createElement('div');
        sep.className = 'day-sep';
        sep.textContent = day;
        box.appendChild(sep);
      }
      box.appendChild(buildBubble(m, prevUser, !!animate));
      if (!m.mine) state.lastPeerUserId = m.user_id;
      prevUser = m.user_id;
    });
    if (scrollBottom || nearBottom) {
      box.scrollTop = box.scrollHeight;
    }
  }

  function appendIncoming(list, animate) {
    if (!list || !list.length) return;
    var box = els.messages;
    var nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    var lastDay = '';
    var prevUser = null;
    var nodes = box.querySelectorAll('.bubble');
    if (nodes.length) {
      var lastBubble = nodes[nodes.length - 1];
      var lastMsg = null;
      for (var i = state.messages.length - 1; i >= 0; i--) {
        if (msgKey(state.messages[i]) === lastBubble.dataset.key ||
            (lastBubble.dataset.id && String(state.messages[i].id) === lastBubble.dataset.id)) {
          lastMsg = state.messages[i];
          break;
        }
      }
      if (lastMsg) {
        lastDay = dayKey(lastMsg.created_at);
        prevUser = lastMsg.user_id;
      }
    } else {
      var seps = box.querySelectorAll('.day-sep');
      if (seps.length) lastDay = seps[seps.length - 1].textContent || '';
    }

    list.forEach(function (m) {
      var existing = findBubbleEl(m);
      if (existing) {
        patchBubble(existing, m);
        return;
      }
      var day = dayKey(m.created_at);
      if (day && day !== lastDay) {
        lastDay = day;
        var sep = document.createElement('div');
        sep.className = 'day-sep';
        sep.textContent = day;
        box.appendChild(sep);
      }
      box.appendChild(buildBubble(m, prevUser, animate !== false));
      if (!m.mine) state.lastPeerUserId = m.user_id;
      prevUser = m.user_id;
    });
    if (nearBottom) box.scrollTop = box.scrollHeight;
  }

  async function pullNew() {
    if (!state.chat) return;
    var last = 0;
    for (var i = state.messages.length - 1; i >= 0; i--) {
      if (state.messages[i].id) { last = state.messages[i].id; break; }
    }
    var res = await API.messages(state.chat.id, { after_id: last, limit: 100 });
    var headId = typeof res.head_id === 'number' ? res.head_id : last;
    if (headId < last || (headId === 0 && state.messages.length)) {
      var full = await API.messages(state.chat.id, { limit: 50 });
      state.messages = full.messages || [];
      renderMessages(true, false);
      return;
    }
    var incoming = res.messages || [];
    if (!incoming.length) return;
    var hadForeign = false;
    var toAppend = [];
    incoming.forEach(function (m) {
      if (!m.mine) hadForeign = true;
      var idx = state.messages.findIndex(function (x) {
        return (m.client_msg_id && x.client_msg_id === m.client_msg_id) || (x.id && x.id === m.id);
      });
      if (idx >= 0) {
        state.messages[idx] = m;
        var el = findBubbleEl(m);
        if (el) patchBubble(el, m);
        else toAppend.push(m);
      } else {
        state.messages.push(m);
        toAppend.push(m);
      }
    });
    appendIncoming(toAppend, true);
    if (hadForeign) beep();
  }

  function uid() {
    return 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  async function sendPayload(payload, optimisticExtra) {
    if (!state.chat || !state.user) return;
    var clientId = uid();
    var optimistic = Object.assign({
      id: null,
      client_msg_id: clientId,
      user_id: state.user.id,
      nickname: state.user.nickname,
      avatar_color: state.user.avatar_color,
      avatar_url: state.user.avatar_url || null,
      kind: payload.kind || 'text',
      text: payload.text || '',
      url: payload.preview_url || null,
      glyph: payload.glyph || null,
      sticker_id: payload.sticker_id || null,
      pack: payload.pack || null,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      mine: true,
      pending: true
    }, optimisticExtra || {});
    state.messages.push(optimistic);
    appendIncoming([optimistic], true);
    els.messages.scrollTop = els.messages.scrollHeight;
    var body = Object.assign({}, payload, { client_msg_id: clientId });
    delete body.preview_url;
    delete body.glyph;
    try {
      var res = await API.send(state.chat.id, body);
      var idx = state.messages.findIndex(function (m) { return m.client_msg_id === clientId; });
      if (idx >= 0) state.messages[idx] = res.message;
      var el = findBubbleEl(res.message) || findBubbleEl(optimistic);
      if (el) patchBubble(el, res.message);
      else appendIncoming([res.message], false);
    } catch (e) {
      var j = state.messages.findIndex(function (m) { return m.client_msg_id === clientId; });
      if (j >= 0) {
        state.messages[j].pending = false;
        state.messages[j].failed = true;
        var failedEl = findBubbleEl(state.messages[j]);
        if (failedEl) patchBubble(failedEl, state.messages[j]);
      }
      if (e && e.message) window.alert(e.message);
    }
  }

  function sendText(text) {
    return sendPayload({ kind: 'text', text: text });
  }

  function sendSticker(item) {
    return sendPayload({
      kind: 'sticker',
      pack: 'premium',
      sticker_id: item.id,
      glyph: item.glyph
    });
  }

  async function sendImageDataUrl(dataUrl) {
    await sendPayload(
      { kind: 'image', image: dataUrl, preview_url: dataUrl },
      { url: dataUrl }
    );
  }

  function renderEmojiGrid() {
    if (!els.stickerEmoji) return;
    els.stickerEmoji.innerHTML = '';
    state.emojiList.forEach(function (emoji) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sticker-item';
      b.textContent = emoji;
      b.addEventListener('click', function () {
        var input = els.composerInput;
        var start = input.selectionStart || input.value.length;
        var end = input.selectionEnd || input.value.length;
        input.value = input.value.slice(0, start) + emoji + input.value.slice(end);
        input.focus();
        var pos = start + emoji.length;
        try { input.setSelectionRange(pos, pos); } catch (e) {}
      });
      els.stickerEmoji.appendChild(b);
    });
  }

  function renderPremiumGrid() {
    if (!els.stickerPremiumGrid) return;
    els.stickerPremiumGrid.innerHTML = '';
    state.premiumItems.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sticker-item';
      b.textContent = item.glyph;
      b.title = item.id;
      b.addEventListener('click', function () {
        sendSticker(item);
      });
      els.stickerPremiumGrid.appendChild(b);
    });
  }

  function updatePremiumUi() {
    if (els.stickerPay) els.stickerPay.hidden = !!state.stickersUnlocked;
    if (els.stickerPremiumGrid) els.stickerPremiumGrid.hidden = !state.stickersUnlocked;
    if (els.btnBuyStickers) {
      els.btnBuyStickers.textContent = 'Купить за ' + state.premiumPrice + ' ₽';
    }
    var tab = document.querySelector('.sticker-tab[data-tab="premium"]');
    if (tab) {
      tab.textContent = state.stickersUnlocked
        ? 'Стикеры'
        : ('Стикеры · ' + state.premiumPrice + ' ₽');
    }
    var sub = document.querySelector('.sticker-pay-sub');
    if (sub) {
      sub.textContent = 'Крупные стикеры для чата · разово ' + state.premiumPrice + ' ₽';
    }
  }

  function setStickerTab(tab) {
    state.stickerTab = tab === 'premium' ? 'premium' : 'emoji';
    var tabs = document.querySelectorAll('.sticker-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('on', tabs[i].getAttribute('data-tab') === state.stickerTab);
    }
    if (els.stickerEmoji) els.stickerEmoji.hidden = state.stickerTab !== 'emoji';
    if (els.stickerPremium) els.stickerPremium.hidden = state.stickerTab !== 'premium';
  }

  async function ensureStickersCatalog() {
    if (state.stickersLoaded) {
      updatePremiumUi();
      return;
    }
    try {
      var res = await API.stickers();
      if (res.emojis && res.emojis.length) state.emojiList = res.emojis;
      var pack = (res.packs && res.packs[0]) || null;
      if (pack) {
        if (pack.items && pack.items.length) state.premiumItems = pack.items;
        if (typeof pack.price_rub === 'number') state.premiumPrice = pack.price_rub;
        state.stickersUnlocked = !!pack.unlocked;
      }
      if (res.unlocked && res.unlocked.indexOf('premium') >= 0) {
        state.stickersUnlocked = true;
      }
      state.stickersLoaded = true;
    } catch (e) {
      state.stickersLoaded = true;
    }
    renderEmojiGrid();
    renderPremiumGrid();
    updatePremiumUi();
  }

  async function openDmWith(peer) {
    var res = await API.openDm({ user_id: peer.id, nickname: peer.nickname });
    await refreshChats();
    await openChat(res.chat);
  }

  // Events
  els.authForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    setAuthError('');
    var nickname = els.authNick.value.trim();
    var pin = els.authPin.value.trim();
    try {
      var res = await API.register({
        nickname: nickname,
        pin: pin,
        avatar_color: state.selectedColor
      });
      state.user = res.user;
      await enterApp();
    } catch (err) {
      setAuthError(err.message || 'Ошибка');
    }
  });

  els.authLogin.addEventListener('click', async function () {
    setAuthError('');
    try {
      var res = await API.login({
        nickname: els.authNick.value.trim(),
        pin: els.authPin.value.trim()
      });
      state.user = res.user;
      await enterApp();
    } catch (err) {
      setAuthError(err.message || 'Ошибка');
    }
  });

  els.btnLogout.addEventListener('click', async function () {
    stopPoll();
    try { await API.logout(); } catch (e) {}
    state.user = null;
    state.chat = null;
    show('auth');
  });

  els.btnBack.addEventListener('click', async function () {
    state.chat = null;
    show('list');
    await refreshChats();
    startListPoll();
  });

  els.btnWallpaper.addEventListener('click', function () {
    closeMembersPanel();
    closeStickerPanel();
    var open = els.wallpaperPanel.hidden;
    els.wallpaperPanel.hidden = !open;
    els.btnWallpaper.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  els.btnMembers.addEventListener('click', async function () {
    if (!state.chat || state.chat.type !== 'group') return;
    closeWallpaperPanel();
    closeStickerPanel();
    var open = els.membersPanel.hidden;
    els.membersPanel.hidden = !open;
    els.btnMembers.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) await loadMembers();
  });

  if (els.btnAttach && els.chatImageFile) {
    els.btnAttach.addEventListener('click', function () {
      els.chatImageFile.click();
    });
    els.chatImageFile.addEventListener('change', async function () {
      var file = els.chatImageFile.files && els.chatImageFile.files[0];
      els.chatImageFile.value = '';
      if (!file || !state.chat) return;
      try {
        var dataUrl = await compressChatImage(file);
        await sendImageDataUrl(dataUrl);
      } catch (e) {
        window.alert(e.message || 'Не удалось отправить фото');
      }
    });
  }

  if (els.btnStickers) {
    els.btnStickers.addEventListener('click', async function () {
      closeMembersPanel();
      closeWallpaperPanel();
      var open = els.stickerPanel.hidden;
      els.stickerPanel.hidden = !open;
      els.btnStickers.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        await ensureStickersCatalog();
        setStickerTab(state.stickerTab || 'emoji');
      }
    });
  }

  document.querySelectorAll('.sticker-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      setStickerTab(tab.getAttribute('data-tab'));
    });
  });

  if (els.btnBuyStickers) {
    els.btnBuyStickers.addEventListener('click', async function () {
      if (!window.confirm('Купить премиум-стикеры за ' + state.premiumPrice + ' ₽?')) return;
      try {
        var res = await API.buyStickers('premium');
        state.stickersUnlocked = true;
        if (typeof res.price_rub === 'number') state.premiumPrice = res.price_rub;
        updatePremiumUi();
        window.alert(res.already
          ? 'Набор уже куплен'
          : ('Оплата ' + state.premiumPrice + ' ₽ прошла. Стикеры открыты!'));
      } catch (e) {
        window.alert(e.message || 'Не удалось купить стикеры');
      }
    });
  }

  els.btnClearChat.addEventListener('click', async function () {
    if (!state.chat || state.chat.type !== 'group' || !isDmvas()) return;
    if (!window.confirm('Очистить общий чат форума для всех?')) return;
    try {
      await API.clearChat(state.chat.id);
      state.messages = [];
      els.messages.innerHTML = '';
      state.chatsSig = '';
    } catch (e) {
      window.alert(e.message || 'Не удалось очистить чат');
    }
  });

  if (els.authNick) {
    els.authNick.addEventListener('input', refreshAuthAvatarPreview);
  }
  if (els.authAvatarFile) {
    els.authAvatarFile.addEventListener('change', async function () {
      var file = els.authAvatarFile.files && els.authAvatarFile.files[0];
      els.authAvatarFile.value = '';
      if (!file) return;
      try {
        state.pendingAvatar = await compressAvatarFile(file);
        refreshAuthAvatarPreview();
      } catch (e) {
        setAuthError(e.message || 'Не удалось выбрать фото');
      }
    });
  }
  if (els.authAvatarClear) {
    els.authAvatarClear.addEventListener('click', function () {
      state.pendingAvatar = null;
      refreshAuthAvatarPreview();
    });
  }
  if (els.btnEditAvatar && els.profileAvatarFile) {
    els.btnEditAvatar.addEventListener('click', function () {
      els.profileAvatarFile.click();
    });
    els.profileAvatarFile.addEventListener('change', async function () {
      var file = els.profileAvatarFile.files && els.profileAvatarFile.files[0];
      els.profileAvatarFile.value = '';
      if (!file || !state.user) return;
      try {
        var dataUrl = await compressAvatarFile(file);
        var res = await API.setAvatar(dataUrl);
        state.user = res.user;
        updateMeChrome();
        state.chatsSig = '';
        await refreshChats();
      } catch (e) {
        window.alert(e.message || 'Не удалось сохранить аватар');
      }
    });
  }

  els.btnSearch.addEventListener('click', function () {
    els.searchPanel.hidden = !els.searchPanel.hidden;
    if (!els.searchPanel.hidden) els.searchInput.focus();
  });

  var searchTimer = 0;
  els.searchInput.addEventListener('input', function () {
    clearTimeout(searchTimer);
    var q = els.searchInput.value.trim();
    searchTimer = setTimeout(async function () {
      if (q.length < 1) {
        els.searchResults.innerHTML = '';
        return;
      }
      try {
        var res = await API.users(q);
        els.searchResults.innerHTML = '';
        (res.users || []).forEach(function (u) {
          var row = document.createElement('div');
          row.className = 'search-hit';
          row.innerHTML = avatarHtml(u.avatar_color, u.nickname, u.avatar_url, !!u.online) + '<div></div>';
          row.querySelector('div:last-child').textContent = u.nickname + (u.online ? ' · в сети' : '');
          row.addEventListener('click', function () {
            els.searchPanel.hidden = true;
            openDmWith(u);
          });
          els.searchResults.appendChild(row);
        });
      } catch (e) {}
    }, 250);
  });

  els.composer.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = els.composerInput.value.trim();
    if (!text) return;
    els.composerInput.value = '';
    sendText(text);
  });

  els.btnDm.addEventListener('click', function () {
    if (!state.lastPeerUserId) {
      state.chat = null;
      show('list');
      startListPoll();
      els.searchPanel.hidden = false;
      els.searchInput.focus();
      return;
    }
    var m = null;
    for (var i = state.messages.length - 1; i >= 0; i--) {
      if (state.messages[i].user_id === state.lastPeerUserId) {
        m = state.messages[i];
        break;
      }
    }
    if (m) openDmWith({ id: m.user_id, nickname: m.nickname, avatar_color: m.avatar_color });
  });

  // visualViewport for keyboard
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      document.documentElement.style.setProperty('--vvh', window.visualViewport.height + 'px');
    });
  }

  renderWallpapers();
  applyWallpaper(state.wallpaper);
  renderEmojiGrid();
  renderPremiumGrid();
  updatePremiumUi();
  setStickerTab('emoji');
  boot();
})();
