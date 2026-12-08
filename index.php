<?php
declare(strict_types=1);
$v = require __DIR__ . '/version.php';
?><!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#f0f4ff">
  <title>Чат форума</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Unbounded:wght@800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/app.css?v=<?= htmlspecialchars($v, ENT_QUOTES) ?>">
</head>
<body>
  <div id="app" class="app">
    <section id="view-auth" class="view auth-view">
      <div class="auth-card">
        <div class="auth-brand">Чат форума</div>
        <p class="auth-lead">III Молодёжный форум · Тюмень</p>
        <form id="auth-form" class="auth-form" autocomplete="on">
          <label>Никнейм
            <input id="auth-nick" name="nickname" maxlength="32" required placeholder="Как вас называть">
          </label>
          <label>PIN (4–6 цифр)
            <input id="auth-pin" name="pin" type="password" inputmode="numeric" pattern="\d{4,6}" maxlength="6" required placeholder="Запомните его">
          </label>
          <div class="auth-colors" id="auth-colors" aria-label="Цвет аватара"></div>
          <p class="auth-hint">PIN нужен, чтобы войти с другого телефона. Никуда его не отправляйте людям.</p>
          <div class="auth-actions">
            <button type="submit" class="btn primary" data-mode="register">Создать вход</button>
            <button type="button" class="btn ghost" id="auth-login">Войти</button>
          </div>
          <p class="auth-error" id="auth-error" hidden></p>
        </form>
      </div>
    </section>

    <section id="view-list" class="view list-view" hidden>
      <header class="topbar">
        <div>
          <div class="topbar-title">Чаты</div>
          <div class="topbar-sub" id="me-label"></div>
        </div>
        <button type="button" class="icon-btn" id="btn-search" title="Найти человека">⌕</button>
        <button type="button" class="icon-btn" id="btn-logout" title="Выйти">⎋</button>
      </header>
      <div class="search-panel" id="search-panel" hidden>
        <input id="search-input" type="search" placeholder="Ник для личного сообщения">
        <div id="search-results" class="search-results"></div>
      </div>
      <div id="chat-list" class="chat-list"></div>
    </section>

    <section id="view-chat" class="view chat-view" hidden>
      <header class="topbar chat-top">
        <button type="button" class="icon-btn" id="btn-back">←</button>
        <div class="chat-peer">
          <div class="avatar" id="chat-avatar"></div>
          <div>
            <div class="topbar-title" id="chat-title">Чат</div>
            <div class="topbar-sub" id="chat-sub">в сети</div>
          </div>
        </div>
        <button type="button" class="icon-btn" id="btn-dm-from-chat" title="Написать автору" hidden>✉</button>
      </header>
      <div id="messages" class="messages"></div>
      <form id="composer" class="composer">
        <input id="composer-input" type="text" maxlength="2000" placeholder="Сообщение" autocomplete="off">
        <button type="submit" class="send-btn" aria-label="Отправить">➤</button>
      </form>
    </section>
  </div>
  <script src="assets/js/api.js?v=<?= htmlspecialchars($v, ENT_QUOTES) ?>"></script>
  <script src="assets/js/app.js?v=<?= htmlspecialchars($v, ENT_QUOTES) ?>"></script>
</body>
</html>
