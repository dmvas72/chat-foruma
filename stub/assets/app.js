(function () {
  'use strict';

  var COLORS = ['#2AABEE', '#8B6BFF', '#FF5CA8', '#FFB547', '#4DFFA6', '#5B8CFF', '#FF7A59'];
  var NICK_KEY = 'forum_proto_nick';
  var COLOR_KEY = 'forum_proto_color';
  var PIN_KEY = 'forum_proto_pin';
  var WP_KEY = 'forum_proto_wallpaper';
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
    { id: 'u_ilya', nickname: 'Илья', avatar_color: '#4a4ff0', role: 'бурение' },
    { id: 'u_maria', nickname: 'Мария', avatar_color: '#b03bff', role: 'геология' },
    { id: 'u_alex', nickname: 'Алексей', avatar_color: '#2bb673', role: 'экономика' },
    { id: 'u_olga', nickname: 'Ольга', avatar_color: '#FF5CA8', role: 'ИТ' }
  ];

  var state = {
    user: null,
    chat: null,
    messages: [],
    selectedColor: localStorage.getItem(COLOR_KEY) || COLORS[1],
    wallpaper: localStorage.getItem(WP_KEY) || 'mist',
    lastPeer: null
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
      me: true
    }];
    FAKE_USERS.forEach(function (u) {
      list.push({
        id: u.id,
        nickname: u.nickname,
        avatar_color: u.avatar_color,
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
        '<div class="avatar" style="background:' + u.avatar_color + '">' + escapeHtml(initial(u.nickname)) + '</div>' +
        '<div class="member-meta">' +
          '<div class="member-name"></div>' +
          '<div class="member-tag"></div>' +
        '</div>';
      row.querySelector('.member-name').textContent = u.nickname;
      row.querySelector('.member-tag').textContent = u.me ? 'это вы' : ((u.role || 'участник') + ' · написать');
      if (!u.me) {
        row.addEventListener('click', function () {
          closeMembersPanel();
          openChat({
            id: 'dm_' + u.id,
            type: 'dm',
            title: u.nickname,
            color: u.avatar_color,
            nick: initial(u.nickname),
            peer: { id: u.id, nickname: u.nickname, avatar_color: u.avatar_color }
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
      });
      els.authColors.appendChild(b);
    });
  }

  function enterApp() {
    localStorage.setItem(NICK_KEY, state.user.nickname);
    localStorage.setItem(COLOR_KEY, state.user.avatar_color);
    els.meLabel.textContent = state.user.nickname;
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
      row.innerHTML =
        '<div class="avatar" style="background:' + c.color + '">' + escapeHtml(c.nick) + '</div>' +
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
    els.chatSub.textContent = chat.type === 'group' ? 'общий чат форума · прототип' : 'личный чат · прототип';
    els.chatAvatar.style.background = chat.color;
    els.chatAvatar.textContent = initial(chat.nick);
    els.btnDm.hidden = chat.type !== 'group';
    els.btnMembers.hidden = chat.type !== 'group';
    els.btnClearChat.hidden = !(chat.type === 'group' && isDmvas());
    closeMembersPanel();
    closeWallpaperPanel();
    if (els.membersList) els.membersList.innerHTML = '';
    state.messages = (chat.type === 'group' ? seedGroup() : seedDm(chat.peer || FAKE_USERS[1])).map(function (m) {
      return Object.assign({ created_at: timeNow() }, m);
    });
    sentCount = 0;
    renderMessages(false);
    if (chat.type === 'group') loadMembers();
    els.composerInput.focus();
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
      var b = document.createElement('div');
      b.className = 'bubble ' + (m.mine ? 'mine' : 'theirs');
      if (animateLast && idx === state.messages.length - 1) b.classList.add('enter');
      var showWho = !m.mine && state.chat && state.chat.type === 'group' && prevUser !== m.user_id;
      b.innerHTML =
        (showWho ? '<div class="who"></div>' : '') +
        '<div class="text"></div>' +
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
      b.querySelector('.text').textContent = m.text;
      b.querySelector('.t').textContent = m.created_at || timeNow();
      if (!m.mine) state.lastPeer = { id: m.user_id, nickname: m.nickname, avatar_color: m.avatar_color };
      prevUser = m.user_id;
      box.appendChild(b);
    });
    box.scrollTop = box.scrollHeight;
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
      pin: pin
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
    var open = els.wallpaperPanel.hidden;
    els.wallpaperPanel.hidden = !open;
    els.btnWallpaper.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  els.btnMembers.addEventListener('click', function () {
    if (!state.chat || state.chat.type !== 'group') return;
    closeWallpaperPanel();
    var open = els.membersPanel.hidden;
    els.membersPanel.hidden = !open;
    els.btnMembers.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) loadMembers();
  });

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
        '<div class="avatar" style="background:' + u.avatar_color + '">' + escapeHtml(initial(u.nickname)) + '</div>' +
        '<div><strong></strong><div class="topbar-sub"></div></div>';
      hit.querySelector('strong').textContent = u.nickname;
      hit.querySelector('.topbar-sub').textContent = u.role + ' · демо';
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
    state.messages.push({
      mine: true,
      nickname: state.user.nickname,
      avatar_color: state.user.avatar_color,
      user_id: 'me',
      text: text,
      created_at: timeNow()
    });
    els.composerInput.value = '';
    renderMessages(true);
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
  var saved = localStorage.getItem(NICK_KEY);
  if (saved) els.authNick.value = saved;
  show('auth');
  els.authNick.focus();
})();
