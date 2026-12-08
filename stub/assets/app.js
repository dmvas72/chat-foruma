(function () {
  'use strict';

  var NICK_KEY = 'forum_proto_nick';
  var sentCount = 0;

  var els = {
    welcome: document.getElementById('view-welcome'),
    list: document.getElementById('view-list'),
    chat: document.getElementById('view-chat'),
    nick: document.getElementById('nick'),
    btnEnter: document.getElementById('btn-enter'),
    meLabel: document.getElementById('me-label'),
    openGroup: document.getElementById('open-group'),
    btnBack: document.getElementById('btn-back'),
    thread: document.getElementById('thread'),
    composer: document.getElementById('composer'),
    input: document.getElementById('input'),
    listPreview: document.getElementById('list-preview')
  };

  var state = { nick: localStorage.getItem(NICK_KEY) || '' };

  var seed = [
    { who: 'Илья', text: 'Всем привет! Кто уже на площадке?', mine: false },
    { who: 'Мария', text: 'Мы на месте. Чат работает?', mine: false },
    { who: 'Артём', text: 'Открыл по QR — пока только прототип на экране.', mine: false }
  ];

  function show(name) {
    els.welcome.hidden = name !== 'welcome';
    els.list.hidden = name !== 'list';
    els.chat.hidden = name !== 'chat';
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
    document.querySelector('.app').appendChild(el);
    setTimeout(function () { el.remove(); }, 4200);
  }

  function addMessage(who, text, mine) {
    var el = document.createElement('div');
    el.className = 'msg' + (mine ? ' mine' : '');
    el.innerHTML = '<div class="who"></div><div class="text"></div><div class="meta"></div>';
    el.querySelector('.who').textContent = who;
    el.querySelector('.text').textContent = text;
    el.querySelector('.meta').textContent = timeNow();
    els.thread.appendChild(el);
    els.thread.scrollTop = els.thread.scrollHeight;
    if (mine) {
      els.listPreview.textContent = 'Вы: ' + text;
    }
  }

  function renderSeed() {
    els.thread.innerHTML = '';
    var day = document.createElement('div');
    day.className = 'day';
    day.textContent = 'сегодня · прототип';
    els.thread.appendChild(day);
    seed.forEach(function (m) { addMessage(m.who, m.text, m.mine); });
  }

  function enterApp() {
    var nick = (els.nick.value || state.nick || '').trim();
    if (nick.length < 2) {
      els.nick.focus();
      return;
    }
    state.nick = nick;
    localStorage.setItem(NICK_KEY, nick);
    els.meLabel.textContent = nick;
    show('list');
  }

  function openChat() {
    renderSeed();
    sentCount = 0;
    show('chat');
    els.input.focus();
  }

  els.btnEnter.addEventListener('click', enterApp);
  els.nick.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') enterApp();
  });
  els.openGroup.addEventListener('click', openChat);
  els.btnBack.addEventListener('click', function () { show('list'); });

  els.composer.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = (els.input.value || '').trim();
    if (!text) return;
    addMessage(state.nick || 'Вы', text, true);
    els.input.value = '';
    sentCount += 1;
    if (sentCount === 1) {
      toast('Сообщение осталось только на этом телефоне — сервера ещё нет.');
    } else if (sentCount === 3) {
      toast('Это HTML/CSS/JS-прототип. Рабочий чат выложим в конце доклада.');
    }
  });

  if (state.nick) {
    els.nick.value = state.nick;
    els.meLabel.textContent = state.nick;
    show('list');
  } else {
    show('welcome');
    els.nick.focus();
  }
})();
