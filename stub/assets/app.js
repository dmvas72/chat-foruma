(function () {
  'use strict';

  var thread = document.getElementById('thread');
  var form = document.getElementById('chat');
  var input = document.getElementById('input');

  var seed = [
    { who: 'Илья · бурение', text: 'Всем привет! Кто уже на площадке?', mine: false },
    { who: 'Мария · УПЦ', text: 'Мы на месте. Чат работает?', mine: false }
  ];

  function timeNow() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function addMessage(who, text, mine) {
    var el = document.createElement('div');
    el.className = 'msg' + (mine ? ' mine' : '');
    el.innerHTML =
      '<div class="who"></div>' +
      '<div class="text"></div>' +
      '<div class="time"></div>';
    el.querySelector('.who').textContent = who;
    el.querySelector('.text').textContent = text;
    el.querySelector('.time').textContent = timeNow();
    thread.appendChild(el);
    thread.scrollTop = thread.scrollHeight;
  }

  seed.forEach(function (m) { addMessage(m.who, m.text, m.mine); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = (input.value || '').trim();
    if (!text) return;
    addMessage('Вы', text, true);
    input.value = '';
    input.focus();
  });
})();
