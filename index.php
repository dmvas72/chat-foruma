<?php
declare(strict_types=1);
$v = require __DIR__ . '/version.php';
?><!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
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
          <div class="auth-avatar-row">
            <div class="avatar" id="auth-avatar-preview" aria-hidden="true">?</div>
            <div class="auth-avatar-actions">
              <label class="btn ghost avatar-file-btn">Фото
                <input type="file" id="auth-avatar-file" accept="image/*" hidden>
              </label>
              <button type="button" class="btn ghost" id="auth-avatar-clear" hidden>Убрать</button>
            </div>
          </div>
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
        <button type="button" class="me-chip" id="btn-edit-avatar" title="Сменить аватар" aria-label="Сменить аватар">
          <div class="avatar" id="me-avatar">?</div>
          <div class="me-chip-text">
            <div class="topbar-title">Чаты</div>
            <div class="topbar-sub" id="me-label"></div>
          </div>
        </button>
        <input type="file" id="profile-avatar-file" accept="image/*" hidden>
        <button type="button" class="icon-btn" id="btn-search" title="Найти человека" aria-label="Найти человека">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        </button>
        <button type="button" class="icon-btn" id="btn-logout" title="Выйти" aria-label="Выйти">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 8V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3v-1"/><path d="M15 12H3"/><path d="m7 8-4 4 4 4"/></svg>
        </button>
      </header>
      <div class="search-panel" id="search-panel" hidden>
        <input id="search-input" type="search" placeholder="Ник для личного сообщения">
        <div id="search-results" class="search-results"></div>
      </div>
      <div id="chat-list" class="chat-list"></div>
    </section>

    <section id="view-chat" class="view chat-view" hidden>
      <header class="topbar chat-top">
        <button type="button" class="icon-btn" id="btn-back" aria-label="Назад">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <div class="chat-peer">
          <div class="avatar" id="chat-avatar"></div>
          <div>
            <div class="topbar-title" id="chat-title">Чат</div>
            <div class="topbar-sub" id="chat-sub">в сети</div>
          </div>
        </div>
        <button type="button" class="icon-btn" id="btn-members" title="Участники" aria-label="Участники" aria-expanded="false" aria-controls="members-panel" hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3.2"/><path d="M22 21v-2a3.5 3.5 0 0 0-2.5-3.35"/><path d="M16.5 3.7a3.2 3.2 0 0 1 0 6.2"/></svg>
        </button>
        <button type="button" class="icon-btn" id="btn-clear-chat" title="Очистить чат форума" aria-label="Очистить чат форума" hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M7 7l1 13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-13"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
        </button>
        <button type="button" class="icon-btn" id="btn-wallpaper" title="Фон чата" aria-label="Фон чата" aria-expanded="false" aria-controls="wallpaper-panel">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18"/><circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/></svg>
        </button>
        <button type="button" class="icon-btn" id="btn-dm-from-chat" title="Написать автору" aria-label="Написать автору" hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 14.5a3.5 3.5 0 0 1-3.5 3.5H8l-4.5 3V7.5A3.5 3.5 0 0 1 7 4h10.5A3.5 3.5 0 0 1 21 7.5z"/></svg>
        </button>
      </header>
      <div id="members-panel" class="members-panel" hidden>
        <div class="wallpaper-label">Участники чата форума</div>
        <div id="members-list" class="members-list"></div>
      </div>
      <div id="wallpaper-panel" class="wallpaper-panel" hidden>
        <div class="wallpaper-label">Фон чата</div>
        <div class="wallpaper-swatches" id="wallpaper-swatches" role="listbox" aria-label="Выбор фона"></div>
      </div>
      <div id="messages" class="messages" data-wallpaper="mist"></div>
      <div id="sticker-panel" class="sticker-panel" hidden>
        <div class="sticker-tabs">
          <button type="button" class="sticker-tab on" data-tab="emoji">Смайлики</button>
          <button type="button" class="sticker-tab" data-tab="premium">Стикеры · 10 ₽</button>
        </div>
        <div id="sticker-emoji" class="sticker-grid" role="listbox" aria-label="Смайлики"></div>
        <div id="sticker-premium" class="sticker-premium" hidden>
          <div class="sticker-pay" id="sticker-pay">
            <div class="sticker-pay-title">Премиум-стикеры</div>
            <div class="sticker-pay-sub">Крупные стикеры для чата · разово 10 ₽</div>
            <button type="button" class="btn primary" id="btn-buy-stickers">Купить за 10 ₽</button>
          </div>
          <div id="sticker-premium-grid" class="sticker-grid sticker-grid-lg" hidden></div>
        </div>
      </div>
      <form id="composer" class="composer">
        <button type="button" class="icon-btn composer-tool" id="btn-attach" title="Фото" aria-label="Прикрепить фото">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-4.5-4.5L7 20"/></svg>
        </button>
        <input type="file" id="chat-image-file" accept="image/*" hidden>
        <button type="button" class="icon-btn composer-tool" id="btn-stickers" title="Смайлики и стикеры" aria-label="Смайлики и стикеры" aria-expanded="false" aria-controls="sticker-panel">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 10.2h.01"/><path d="M15.5 10.2h.01"/><path d="M8.8 14.2a4.2 4.2 0 0 0 6.4 0"/></svg>
        </button>
        <input id="composer-input" type="text" maxlength="2000" placeholder="Сообщение" autocomplete="off">
        <button type="submit" class="send-btn" aria-label="Отправить">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.2 20.8 21.5 12 3.2 3.2l-.3 7.2L14 12 2.9 13.6z"/></svg>
        </button>
      </form>
    </section>
  </div>
  <script src="assets/js/api.js?v=<?= htmlspecialchars($v, ENT_QUOTES) ?>"></script>
  <script src="assets/js/app.js?v=<?= htmlspecialchars($v, ENT_QUOTES) ?>"></script>
</body>
</html>
