(function () {
  'use strict';

  var COLORS = ['#2AABEE', '#8B6BFF', '#FF5CA8', '#FFB547', '#4DFFA6', '#5B8CFF', '#FF7A59'];
  var NICK_KEY = 'forum_proto_nick';
  var COLOR_KEY = 'forum_proto_color';
  var PIN_KEY = 'forum_proto_pin';
  var AVATAR_KEY = 'forum_proto_avatar';
  var STICKER_KEY = 'forum_proto_stickers';
  var WP_KEY = 'forum_proto_wallpaper';
  var EMOJIS = [
    '😀', '😁', '😂', '🤣', '😊', '😍', '🥰', '😎',
    '🤔', '😴', '😭', '😤', '👍', '👎', '👏', '🙏',
    '🔥', '✨', '🎉', '❤️', '💯', '🚀', '⚡', '🌟'
  ];
  var PREMIUM = [
    { id: 'rocket', glyph: '🚀' },
    { id: 'fire', glyph: '🔥' },
    { id: 'gem', glyph: '💎' },
    { id: 'crown', glyph: '👑' },
    { id: 'trophy', glyph: '🏆' },
    { id: 'star', glyph: '🌟' },
    { id: 'boom', glyph: '💥' },
    { id: 'unicorn', glyph: '🦄' }
  ];
  var PREMIUM_PRICE = 10;
  var WALLPAPERS = [
    { id: 'mist', label: 'Туман' },
    { id: 'dusk', label: 'Закат' },
    { id: 'aurora', label: 'Север' },
    { id: 'sand', label: 'Песок' },
    { id: 'night', label: 'Ночь' },
    { id: 'geo', label: 'Точки' }
  ];
  var sentCount = 0;

  var FAKE_USERS = [
    { id: 'u_ilya', nickname: 'Илья', avatar_color: '#4a4ff0', role: 'бурение', online: true },
    { id: 'u_maria', nickname: 'Мария', avatar_color: '#b03bff', role: 'геология', online: true },
    { id: 'u_alex', nickname: 'Алексей', avatar_color: '#2bb673', role: 'экономика', online: false },
    { id: 'u_olga', nickname: 'Ольга', avatar_color: '#FF5CA8', role: 'ИТ', online: true }
  ];

  var state = {
    user: null,
    chat: null,
    messages: [],
    selectedColor: localStorage.getItem(COLOR_KEY) || COLORS[1],
    pendingAvatar: localStorage.getItem(AVATAR_KEY) || null,
    wallpaper: localStorage.getItem(WP_KEY) || 'mist',
    lastPeer: null,
    stickersUnlocked: localStorage.getItem(STICKER_KEY) === '1',
    stickerTab: 'emoji'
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

  function stubMembers() {
    var list = [{
      id: 'me',
      nickname: state.user.nickname,
      avatar_color: state.user.avatar_color,
      avatar_url: state.user.avatar_url || null,
      online: true,
      me: true
    }];
    FAKE_USERS.forEach(function (u) {
      list.push({
        id: u.id,
        nickname: u.nickname,
        avatar_color: u.avatar_color,
        online: !!u.online,
        me: false,
        role: u.role
      });
    });
    return list;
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
        : ((u.online ? 'в сети' : 'не в сети') + ' · ' + (u.role || 'участник'));
      if (u.online && !u.me) row.querySelector('.member-tag').classList.add('online-label');
      if (!u.me) {
        row.addEventListener('click', function () {
          closeMembersPanel();
          openChat({
            id: 'dm_' + u.id,
            type: 'dm',
            title: u.nickname,
            color: u.avatar_color,
            nick: initial(u.nickname),
            peer: { id: u.id, nickname: u.nickname, avatar_color: u.avatar_color, online: !!u.online }
          });
          toast('В рабочей версии откроется настоящий личный чат.');
        });
      }
      els.membersList.appendChild(row);
    });
  }

  function loadMembers() {
    if (!state.chat || state.chat.type !== 'group') return;
    var list = stubMembers();
    renderMembers(list);
    els.chatSub.textContent = membersWord(list.length) + ' · прототип';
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

  function compressAvatarFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !file.type || file.type.indexOf('image/') !== 0) {
        reject(new Error('Выберите изображение'));
        return;
      }
      var img = new Image();
      var obj = URL.createObjectURL(file);
      img.onload = function () {
        var size = 160;
        var canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        var ctx = canvas.getContext('2d');
        var side = Math.min(img.width, img.height);
        var sx = (img.width - side) / 2;
        var sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        URL.revokeObjectURL(obj);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = function () {
        URL.revokeObjectURL(obj);
        reject(new Error('Не удалось прочитать фото'));
      };
      img.src = obj;
    });
  }

  function refreshAuthAvatarPreview() {
    var nick = (els.authNick && els.authNick.value) || '?';
    paintAvatarEl(els.authAvatarPreview, state.selectedColor, nick, state.pendingAvatar, false);
    if (els.authAvatarClear) els.authAvatarClear.hidden = !state.pendingAvatar;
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

  function saveAvatarLocal(url) {
    state.pendingAvatar = url;
    if (url) localStorage.setItem(AVATAR_KEY, url);
    else localStorage.removeItem(AVATAR_KEY);
    if (state.user) {
      state.user.avatar_url = url;
      updateMeChrome();
    }
    refreshAuthAvatarPreview();
  }

  function timeNow() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function toast(text) {
    var old = document.querySelector('.toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    document.getElementById('app').appendChild(el);
    setTimeout(function () { el.remove(); }, 4200);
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

  function enterApp() {
    localStorage.setItem(NICK_KEY, state.user.nickname);
    localStorage.setItem(COLOR_KEY, state.user.avatar_color);
    updateMeChrome();
    show('list');
    renderChatList();
  }

  function renderChatList() {
    var chats = [
      {
        id: 'group',
        type: 'group',
        title: 'Чат форума',
        color: '#5b45ff',
        nick: 'Ч',
        preview: 'Илья: Как быстро появляются новые функции в УПЦ?',
        time: 'сейчас',
        unread: 3
      },
      {
        id: 'dm_maria',
        type: 'dm',
        title: 'Мария',
        color: '#b03bff',
        nick: 'М',
        peer: FAKE_USERS[1],
        preview: 'Можно ли сделать сайт без программиста?',
        time: '12:40',
        unread: 0
      }
    ];
    els.chatList.innerHTML = '';
    chats.forEach(function (c) {
      var row = document.createElement('div');
      row.className = 'chat-row' + (c.unread ? ' unread' : '');
      var online = c.type === 'dm' && c.peer && c.peer.online;
      row.innerHTML =
        avatarHtml(c.color, c.nick, null, online) +
        '<div class="chat-row-body">' +
          '<div class="chat-row-top">' +
            '<div class="chat-row-title"></div>' +
            '<div class="chat-row-time"></div>' +
          '</div>' +
          '<div class="chat-row-preview"></div>' +
        '</div>' +
        (c.unread ? '<span class="badge">' + c.unread + '</span>' : '');
      row.querySelector('.chat-row-title').textContent = c.title;
      row.querySelector('.chat-row-time').textContent = c.time;
      row.querySelector('.chat-row-preview').textContent = c.preview;
      row.addEventListener('click', function () { openChat(c); });
      els.chatList.appendChild(row);
    });
  }

  function seedGroup() {
    return [
      { mine: false, nickname: 'Илья', avatar_color: '#4a4ff0', user_id: 'u_ilya', text: 'Как быстро появляются новые функции в УПЦ?' },
      { mine: false, nickname: 'Мария', avatar_color: '#b03bff', user_id: 'u_maria', text: 'Можно ли сделать сайт без программиста?' },
      { mine: false, nickname: 'Алексей', avatar_color: '#2bb673', user_id: 'u_alex', text: 'Сколько времени прототип идёт до рабочей системы?' }
    ];
  }

  function seedDm(peer) {
    return [
      { mine: false, nickname: peer.nickname, avatar_color: peer.avatar_color, user_id: peer.id, text: 'Привет! Это будет личный чат в рабочей версии.' }
    ];
  }

  function openChat(chat) {
    state.chat = chat;
    state.lastPeer = chat.peer || null;
    show('chat');
    els.chatTitle.textContent = chat.title;
    els.chatSub.textContent = chat.type === 'group'
      ? 'общий чат форума · прототип'
      : ((chat.peer && chat.peer.online) ? 'в сети' : 'не в сети');
    paintAvatarEl(
      els.chatAvatar,
      chat.color,
      chat.nick,
      null,
      chat.type === 'dm' && chat.peer && chat.peer.online
    );
    els.btnDm.hidden = chat.type !== 'group';
    els.btnMembers.hidden = chat.type !== 'group';
    els.btnClearChat.hidden = !(chat.type === 'group' && isDmvas());
    closeMembersPanel();
    closeWallpaperPanel();
    closeStickerPanel();
    if (els.membersList) els.membersList.innerHTML = '';
    state.messages = (chat.type === 'group' ? seedGroup() : seedDm(chat.peer || FAKE_USERS[1])).map(function (m) {
      return Object.assign({ created_at: timeNow() }, m);
    });
    sentCount = 0;
    renderMessages(false);
    if (chat.type === 'group') loadMembers();
    els.composerInput.focus();
  }

  function pushLocalMessage(extra) {
    state.messages.push(Object.assign({
      mine: true,
      nickname: state.user.nickname,
      avatar_color: state.user.avatar_color,
      user_id: 'me',
      created_at: timeNow()
    }, extra));
    renderMessages(true);
  }

  function renderMessages(animateLast) {
    var box = els.messages;
    box.innerHTML = '';
    var sep = document.createElement('div');
    sep.className = 'day-sep';
    sep.textContent = 'сегодня · прототип';
    box.appendChild(sep);

    var prevUser = null;
    state.messages.forEach(function (m, idx) {
      var kind = m.kind || (m.url ? 'image' : (m.glyph ? 'sticker' : 'text'));
      var media = kind === 'image' || kind === 'sticker';
      var b = document.createElement('div');
      b.className = 'bubble ' + (m.mine ? 'mine' : 'theirs') + (media ? ' media-bubble' : '');
      if (animateLast && idx === state.messages.length - 1) b.classList.add('enter');
      var showWho = !m.mine && state.chat && state.chat.type === 'group' && prevUser !== m.user_id;
      b.innerHTML =
        (showWho ? '<div class="who"></div>' : '') +
        '<div class="bubble-body"></div>' +
        '<div class="meta"><span class="t"></span></div>';
      if (showWho) {
        var who = b.querySelector('.who');
        who.textContent = m.nickname;
        who.style.color = m.avatar_color || '#5b45ff';
        who.style.cursor = 'pointer';
        who.addEventListener('click', function () {
          openChat({
            id: 'dm_' + m.user_id,
            type: 'dm',
            title: m.nickname,
            color: m.avatar_color,
            nick: initial(m.nickname),
            peer: { id: m.user_id, nickname: m.nickname, avatar_color: m.avatar_color }
          });
          toast('В рабочей версии откроется настоящий личный чат.');
        });
      }
      var body = b.querySelector('.bubble-body');
      if (kind === 'image' && m.url) {
        var img = document.createElement('img');
        img.className = 'msg-image';
        img.src = m.url;
        img.alt = 'Фото';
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
      b.querySelector('.t').textContent = m.created_at || timeNow();
      if (!m.mine) state.lastPeer = { id: m.user_id, nickname: m.nickname, avatar_color: m.avatar_color };
      prevUser = m.user_id;
      box.appendChild(b);
    });
    box.scrollTop = box.scrollHeight;
  }

  function renderEmojiGrid() {
    if (!els.stickerEmoji) return;
    els.stickerEmoji.innerHTML = '';
    EMOJIS.forEach(function (emoji) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sticker-item';
      b.textContent = emoji;
      b.addEventListener('click', function () {
        var input = els.composerInput;
        input.value += emoji;
        input.focus();
      });
      els.stickerEmoji.appendChild(b);
    });
  }

  function renderPremiumGrid() {
    if (!els.stickerPremiumGrid) return;
    els.stickerPremiumGrid.innerHTML = '';
    PREMIUM.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sticker-item';
      b.textContent = item.glyph;
      b.addEventListener('click', function () {
        pushLocalMessage({ kind: 'sticker', glyph: item.glyph, text: item.glyph });
        toast('Стикер отправлен (прототип).');
      });
      els.stickerPremiumGrid.appendChild(b);
    });
  }

  function updatePremiumUi() {
    if (els.stickerPay) els.stickerPay.hidden = !!state.stickersUnlocked;
    if (els.stickerPremiumGrid) els.stickerPremiumGrid.hidden = !state.stickersUnlocked;
    var tab = document.querySelector('.sticker-tab[data-tab="premium"]');
    if (tab) {
      tab.textContent = state.stickersUnlocked ? 'Стикеры' : ('Стикеры · ' + PREMIUM_PRICE + ' ₽');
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

  function validateAuth() {
    var nickname = els.authNick.value.trim();
    var pin = els.authPin.value.trim();
    if (nickname.length < 2) return 'Ник: минимум 2 символа';
    if (!/^\d{4,6}$/.test(pin)) return 'PIN: 4–6 цифр';
    return null;
  }

  /** В прототипе любой ник+PIN пускают: сервера нет, сообщения никуда не уходят. */
  function enterAsGuest(toastText) {
    setAuthError('');
    var err = validateAuth();
    if (err) { setAuthError(err); return; }
    var nick = els.authNick.value.trim();
    var pin = els.authPin.value.trim();
    state.user = {
      nickname: nick,
      avatar_color: state.selectedColor,
      avatar_url: state.pendingAvatar || null,
      pin: pin,
      online: true
    };
    localStorage.setItem(NICK_KEY, nick);
    localStorage.setItem(COLOR_KEY, state.selectedColor);
    localStorage.setItem(PIN_KEY, pin);
    enterApp();
    if (toastText) toast(toastText);
  }

  els.authForm.addEventListener('submit', function (e) {
    e.preventDefault();
    enterAsGuest('Прототип: сообщения остаются только на этом телефоне.');
  });

  els.authLogin.addEventListener('click', function () {
    enterAsGuest('Прототип: можно зайти с любым ником и PIN.');
  });

  els.btnLogout.addEventListener('click', function () {
    state.user = null;
    state.chat = null;
    show('auth');
  });

  els.btnBack.addEventListener('click', function () {
    state.chat = null;
    show('list');
    renderChatList();
  });

  els.btnWallpaper.addEventListener('click', function () {
    closeMembersPanel();
    closeStickerPanel();
    var open = els.wallpaperPanel.hidden;
    els.wallpaperPanel.hidden = !open;
    els.btnWallpaper.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  els.btnMembers.addEventListener('click', function () {
    if (!state.chat || state.chat.type !== 'group') return;
    closeWallpaperPanel();
    closeStickerPanel();
    var open = els.membersPanel.hidden;
    els.membersPanel.hidden = !open;
    els.btnMembers.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) loadMembers();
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
        var dataUrl = await compressAvatarFile(file);
        pushLocalMessage({ kind: 'image', url: dataUrl, text: '📷 Фото' });
        toast('Фото осталось только на этом телефоне.');
      } catch (e) {
        window.alert(e.message || 'Не удалось отправить фото');
      }
    });
  }

  if (els.btnStickers) {
    els.btnStickers.addEventListener('click', function () {
      closeMembersPanel();
      closeWallpaperPanel();
      var open = els.stickerPanel.hidden;
      els.stickerPanel.hidden = !open;
      els.btnStickers.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) setStickerTab(state.stickerTab || 'emoji');
    });
  }

  document.querySelectorAll('.sticker-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      setStickerTab(tab.getAttribute('data-tab'));
    });
  });

  if (els.btnBuyStickers) {
    els.btnBuyStickers.addEventListener('click', function () {
      if (!window.confirm('Купить премиум-стикеры за ' + PREMIUM_PRICE + ' ₽?')) return;
      state.stickersUnlocked = true;
      localStorage.setItem(STICKER_KEY, '1');
      updatePremiumUi();
      toast('Оплата ' + PREMIUM_PRICE + ' ₽ прошла. Стикеры открыты!');
    });
  }

  els.btnClearChat.addEventListener('click', function () {
    if (!state.chat || state.chat.type !== 'group' || !isDmvas()) return;
    if (!window.confirm('Очистить общий чат форума? (в прототипе — только на этом телефоне)')) return;
    state.messages = [];
    els.messages.innerHTML = '';
    var sep = document.createElement('div');
    sep.className = 'day-sep';
    sep.textContent = 'сегодня · очищено';
    els.messages.appendChild(sep);
    toast('Общий чат очищен в прототипе.');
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
        saveAvatarLocal(await compressAvatarFile(file));
      } catch (e) {
        setAuthError(e.message || 'Не удалось выбрать фото');
      }
    });
  }
  if (els.authAvatarClear) {
    els.authAvatarClear.addEventListener('click', function () {
      saveAvatarLocal(null);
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
        saveAvatarLocal(await compressAvatarFile(file));
        toast('Аватар сохранён в прототипе на этом телефоне.');
      } catch (e) {
        window.alert(e.message || 'Не удалось сохранить аватар');
      }
    });
  }

  els.btnSearch.addEventListener('click', function () {
    els.searchPanel.hidden = !els.searchPanel.hidden;
    if (!els.searchPanel.hidden) els.searchInput.focus();
  });

  els.searchInput.addEventListener('input', function () {
    var q = els.searchInput.value.trim().toLowerCase();
    els.searchResults.innerHTML = '';
    if (q.length < 1) return;
    FAKE_USERS.filter(function (u) {
      return u.nickname.toLowerCase().indexOf(q) >= 0;
    }).forEach(function (u) {
      var hit = document.createElement('div');
      hit.className = 'search-hit';
      hit.innerHTML =
        avatarHtml(u.avatar_color, u.nickname, null, !!u.online) +
        '<div><strong></strong><div class="topbar-sub"></div></div>';
      hit.querySelector('strong').textContent = u.nickname;
      hit.querySelector('.topbar-sub').textContent = (u.online ? 'в сети · ' : 'не в сети · ') + u.role;
      hit.addEventListener('click', function () {
        openChat({
          id: 'dm_' + u.id,
          type: 'dm',
          title: u.nickname,
          color: u.avatar_color,
          nick: initial(u.nickname),
          peer: u
        });
        toast('Поиск и личные чаты в прототипе — демо. Общая база появится в конце.');
      });
      els.searchResults.appendChild(hit);
    });
  });

  els.btnDm.addEventListener('click', function () {
    if (!state.lastPeer) {
      toast('Нажмите на имя в сообщении — так же будет в рабочей версии.');
      return;
    }
    var p = state.lastPeer;
    openChat({
      id: 'dm_' + p.id,
      type: 'dm',
      title: p.nickname,
      color: p.avatar_color,
      nick: initial(p.nickname),
      peer: p
    });
  });

  els.composer.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = (els.composerInput.value || '').trim();
    if (!text || !state.user) return;
    pushLocalMessage({ kind: 'text', text: text });
    els.composerInput.value = '';
    sentCount += 1;
    if (sentCount === 1) {
      toast('Сообщение осталось только на этом телефоне — сервера ещё нет.');
    } else if (sentCount === 3) {
      toast('Это HTML/CSS/JS-прототип. Рабочий чат выложим в конце доклада.');
    }
  });

  renderColors();
  renderWallpapers();
  applyWallpaper(state.wallpaper);
  renderEmojiGrid();
  renderPremiumGrid();
  updatePremiumUi();
  setStickerTab('emoji');
  var saved = localStorage.getItem(NICK_KEY);
  if (saved) els.authNick.value = saved;
  show('auth');
  els.authNick.focus();
})();
