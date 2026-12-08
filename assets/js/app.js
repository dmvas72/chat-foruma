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

  var state = {
    user: null,
    chats: [],
    chat: null,
    messages: [],
    pollTimer: 0,
    selectedColor: localStorage.getItem(COLOR_KEY) || COLORS[0],
    wallpaper: localStorage.getItem(WP_KEY) || 'mist',
    soundOn: true,
    lastPeerUserId: null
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
    meLabel: document.getElementById('me-label'),
    chatList: document.getElementById('chat-list'),
    searchPanel: document.getElementById('search-panel'),
    searchInput: document.getElementById('search-input'),
    searchResults: document.getElementById('search-results'),
    btnSearch: document.getElementById('btn-search'),
    btnLogout: document.getElementById('btn-logout'),
    btnBack: document.getElementById('btn-back'),
    btnWallpaper: document.getElementById('btn-wallpaper'),
    wallpaperPanel: document.getElementById('wallpaper-panel'),
    wallpaperSwatches: document.getElementById('wallpaper-swatches'),
    chatTitle: document.getElementById('chat-title'),
    chatSub: document.getElementById('chat-sub'),
    chatAvatar: document.getElementById('chat-avatar'),
    messages: document.getElementById('messages'),
    composer: document.getElementById('composer'),
    composerInput: document.getElementById('composer-input'),
    btnDm: document.getElementById('btn-dm-from-chat')
  };

  function show(view) {
    els.auth.hidden = view !== 'auth';
    els.list.hidden = view !== 'list';
    els.chat.hidden = view !== 'chat';
    if (view !== 'chat') closeWallpaperPanel();
  }

  function closeWallpaperPanel() {
    if (!els.wallpaperPanel) return;
    els.wallpaperPanel.hidden = true;
    if (els.btnWallpaper) els.btnWallpaper.setAttribute('aria-expanded', 'false');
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

  function avatarHtml(color, nick) {
    return '<div class="avatar" style="background:' + color + '">' + escapeHtml(initial(nick)) + '</div>';
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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
      });
      els.authColors.appendChild(b);
    });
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
        await enterApp();
        return;
      }
    } catch (e) {}
    show('auth');
  }

  async function enterApp() {
    localStorage.setItem(NICK_KEY, state.user.nickname);
    els.meLabel.textContent = state.user.nickname;
    show('list');
    await refreshChats();
    startListPoll();
  }

  async function refreshChats() {
    var res = await API.chats();
    state.chats = res.chats || [];
    renderChatList();
  }

  function renderChatList() {
    els.chatList.innerHTML = '';
    state.chats.forEach(function (c) {
      var row = document.createElement('div');
      row.className = 'chat-row' + (c.unread ? ' unread' : '');
      var color = c.type === 'group' ? '#5b45ff' : (c.peer && c.peer.avatar_color) || '#8B6BFF';
      var nick = c.type === 'group' ? 'Ч' : (c.peer && c.peer.nickname) || '?';
      var preview = c.preview ? ((c.preview.nickname ? c.preview.nickname + ': ' : '') + c.preview.text) : 'Нет сообщений';
      var time = c.preview ? fmtTime(c.preview.created_at) : '';
      row.innerHTML =
        avatarHtml(color, nick) +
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
        if (!state.chat) await refreshChats();
      } catch (e) {}
      state.pollTimer = setTimeout(tick, 2500);
    }
    state.pollTimer = setTimeout(tick, 2500);
  }

  function startChatPoll() {
    stopPoll();
    async function tick() {
      try {
        if (state.chat) await pullNew();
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
    els.chatSub.textContent = chat.type === 'group' ? 'общий чат форума' : 'личный чат';
    var color = chat.type === 'group' ? '#5b45ff' : (chat.peer && chat.peer.avatar_color) || '#8B6BFF';
    var nick = chat.type === 'group' ? 'Ч' : (chat.peer && chat.peer.nickname) || '?';
    els.chatAvatar.style.background = color;
    els.chatAvatar.textContent = initial(nick);
    els.btnDm.hidden = chat.type !== 'group';
    els.messages.innerHTML = '';
    var res = await API.messages(chat.id, { limit: 50 });
    state.messages = res.messages || [];
    renderMessages(true);
    startChatPoll();
    els.composerInput.focus();
  }

  function renderMessages(scrollBottom) {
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
      var b = document.createElement('div');
      b.className = 'bubble ' + (m.mine ? 'mine' : 'theirs') + (m.pending ? ' pending' : '') + (m.failed ? ' failed' : '');
      b.dataset.id = m.id || m.client_msg_id || '';
      var showWho = !m.mine && state.chat && state.chat.type === 'group' && prevUser !== m.user_id;
      b.innerHTML =
        (showWho ? '<div class="who"></div>' : '') +
        '<div class="text"></div>' +
        '<div class="meta"><span class="t"></span></div>';
      if (showWho) {
        b.querySelector('.who').textContent = m.nickname;
        b.querySelector('.who').style.color = m.avatar_color || '#2AABEE';
        b.querySelector('.who').style.cursor = 'pointer';
        b.querySelector('.who').addEventListener('click', function () {
          openDmWith({ id: m.user_id, nickname: m.nickname, avatar_color: m.avatar_color });
        });
      }
      b.querySelector('.text').textContent = m.text;
      b.querySelector('.t').textContent = fmtTime(m.created_at) + (m.pending ? ' …' : '') + (m.failed ? ' !' : '');
      if (!m.mine) state.lastPeerUserId = m.user_id;
      prevUser = m.user_id;
      box.appendChild(b);
    });
    if (scrollBottom || nearBottom) {
      box.scrollTop = box.scrollHeight;
    }
  }

  async function pullNew() {
    if (!state.chat) return;
    var last = 0;
    for (var i = state.messages.length - 1; i >= 0; i--) {
      if (state.messages[i].id) { last = state.messages[i].id; break; }
    }
    var res = await API.messages(state.chat.id, { after_id: last, limit: 100 });
    var incoming = res.messages || [];
    if (!incoming.length) return;
    var hadForeign = false;
    incoming.forEach(function (m) {
      if (!m.mine) hadForeign = true;
      var idx = state.messages.findIndex(function (x) {
        return (m.client_msg_id && x.client_msg_id === m.client_msg_id) || (x.id && x.id === m.id);
      });
      if (idx >= 0) state.messages[idx] = m;
      else state.messages.push(m);
    });
    renderMessages(false);
    if (hadForeign) beep();
  }

  function uid() {
    return 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  async function sendText(text) {
    if (!state.chat || !text) return;
    var clientId = uid();
    var optimistic = {
      id: null,
      client_msg_id: clientId,
      user_id: state.user.id,
      nickname: state.user.nickname,
      avatar_color: state.user.avatar_color,
      text: text,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      mine: true,
      pending: true
    };
    state.messages.push(optimistic);
    renderMessages(true);
    try {
      var res = await API.send(state.chat.id, { text: text, client_msg_id: clientId });
      var idx = state.messages.findIndex(function (m) { return m.client_msg_id === clientId; });
      if (idx >= 0) state.messages[idx] = res.message;
      renderMessages(true);
    } catch (e) {
      var j = state.messages.findIndex(function (m) { return m.client_msg_id === clientId; });
      if (j >= 0) { state.messages[j].pending = false; state.messages[j].failed = true; }
      renderMessages(true);
    }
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
    var open = els.wallpaperPanel.hidden;
    els.wallpaperPanel.hidden = !open;
    els.btnWallpaper.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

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
          row.innerHTML = avatarHtml(u.avatar_color, u.nickname) + '<div></div>';
          row.querySelector('div').textContent = u.nickname;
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
  boot();
})();
