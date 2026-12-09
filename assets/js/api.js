(function (global) {
  'use strict';

  async function request(method, path, body) {
    var opts = {
      method: method,
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    var clean = path.replace(/^\//, '');
    var url = 'api/index.php?__path=' + encodeURIComponent(clean);
    // preserve extra query (e.g. users?q= / messages?after_id=)
    var qPos = clean.indexOf('?');
    if (qPos >= 0) {
      url = 'api/index.php?__path=' + encodeURIComponent(clean.slice(0, qPos)) + '&' + clean.slice(qPos + 1);
    }
    var res = await fetch(url, opts);
    var data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok || !data || data.ok === false) {
      var err = new Error(
        (data && data.error) ||
        (!data ? 'Сервер вернул не JSON (часто нет .env или упал PHP)' : ('Ошибка ' + res.status))
      );
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  global.API = {
    me: function () { return request('GET', 'me'); },
    register: function (payload) { return request('POST', 'register', payload); },
    login: function (payload) { return request('POST', 'login', payload); },
    logout: function () { return request('POST', 'logout', {}); },
    chats: function () { return request('GET', 'chats'); },
    openDm: function (payload) { return request('POST', 'chats/dm', payload); },
    messages: function (chatId, params) {
      var q = new URLSearchParams(params || {}).toString();
      return request('GET', 'chats/' + chatId + '/messages' + (q ? '?' + q : ''));
    },
    send: function (chatId, payload) {
      return request('POST', 'chats/' + chatId + '/messages', payload);
    },
    stickers: function () {
      return request('GET', 'stickers');
    },
    buyStickers: function (packId) {
      return request('POST', 'stickers/buy', { pack_id: packId || 'premium' });
    },
    clearChat: function (chatId) {
      return request('POST', 'chats/' + chatId + '/clear', {});
    },
    members: function (chatId) {
      return request('GET', 'chats/' + chatId + '/members');
    },
    presence: function () {
      return request('POST', 'presence', {});
    },
    setAvatar: function (imageDataUrl) {
      return request('POST', 'avatar', { image: imageDataUrl });
    },
    users: function (q) {
      return request('GET', 'users?q=' + encodeURIComponent(q || ''));
    }
  };
})(window);
