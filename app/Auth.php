<?php
declare(strict_types=1);

final class Auth
{
    private const REMEMBER_DAYS = 30;
    private const COOKIE = 'forum_remember';

    public static function isHttps(): bool
    {
        if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
            return true;
        }
        $fwd = strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''));
        if ($fwd === 'https') {
            return true;
        }
        if (!empty($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443) {
            return true;
        }
        $appUrl = (string)(Env::get('APP_URL', '') ?? '');
        return str_starts_with($appUrl, 'https://');
    }

    public static function startSession(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        $name = Env::get('SESSION_NAME', 'forum_chat_sess') ?: 'forum_chat_sess';
        session_name($name);
        // Долгая cookie-сессия + remember-token: иначе на телефоне после обновления «вылет».
        session_set_cookie_params([
            'lifetime' => self::REMEMBER_DAYS * 86400,
            'path' => '/',
            'secure' => self::isHttps(),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
    }

    public static function user(): ?array
    {
        self::startSession();
        if (!empty($_SESSION['user_id'])) {
            return self::findUser((int)$_SESSION['user_id']);
        }
        $token = $_COOKIE[self::COOKIE] ?? '';
        if ($token === '') {
            return null;
        }
        $hash = hash('sha256', $token);
        $st = Db::pdo()->prepare(
            'SELECT u.id FROM remember_tokens t
             JOIN users u ON u.id = t.user_id
             WHERE t.token_hash = ? AND t.expires_at > NOW()
             LIMIT 1'
        );
        $st->execute([$hash]);
        $row = $st->fetch();
        if (!$row) {
            return null;
        }
        $_SESSION['user_id'] = (int)$row['id'];
        return self::findUser((int)$row['id']);
    }

    public static function requireUser(): array
    {
        $u = self::user();
        if (!$u) {
            Response::error('Нужно войти', 401);
            exit; // для анализаторов: Response::error не возвращается
        }
        return $u;
    }

    public static function findUser(int $id): ?array
    {
        $st = Db::pdo()->prepare(
            'SELECT id, nickname, avatar_color, avatar_url, created_at, last_seen_at FROM users WHERE id = ?'
        );
        $st->execute([$id]);
        $row = $st->fetch();
        return $row ?: null;
    }

    public static function isOnline(?string $lastSeenAt): bool
    {
        if ($lastSeenAt === null || $lastSeenAt === '') {
            return false;
        }
        $ts = strtotime($lastSeenAt);
        if ($ts === false) {
            return false;
        }
        return (time() - $ts) <= 120;
    }

    public static function publicUser(array $u): array
    {
        $url = isset($u['avatar_url']) && $u['avatar_url'] !== '' ? (string)$u['avatar_url'] : null;
        return [
            'id' => (int)$u['id'],
            'nickname' => $u['nickname'],
            'avatar_color' => $u['avatar_color'],
            'avatar_url' => $url,
            'online' => self::isOnline($u['last_seen_at'] ?? null),
            'last_seen_at' => $u['last_seen_at'] ?? null,
        ];
    }

    public static function touchPresence(int $userId): void
    {
        Db::pdo()->prepare('UPDATE users SET last_seen_at = NOW() WHERE id = ?')->execute([$userId]);
    }

    /** @return array{user:array} */
    public static function saveAvatar(int $userId, string $dataUrl): array
    {
        self::rateLimit('avatar:' . $userId, 10, 600);

        if (!preg_match('#^data:image/(jpeg|jpg|png|webp);base64,#i', $dataUrl, $m)) {
            Response::error('Нужен JPEG, PNG или WebP');
        }
        $raw = base64_decode(substr($dataUrl, strpos($dataUrl, ',') + 1), true);
        if ($raw === false || strlen($raw) < 32) {
            Response::error('Битое изображение');
        }
        if (strlen($raw) > 350000) {
            Response::error('Файл слишком большой (макс. ~300 КБ)');
        }

        $dir = dirname(__DIR__) . '/storage/avatars';
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        $ext = strtolower($m[1]) === 'jpg' ? 'jpeg' : strtolower($m[1]);
        if ($ext === 'jpeg') {
            $ext = 'jpg';
        }
        $name = 'u' . $userId . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $path = $dir . '/' . $name;
        if (file_put_contents($path, $raw) === false) {
            Response::error('Не удалось сохранить аватар', 500);
        }

        $public = 'avatar.php?f=' . rawurlencode($name);
        $old = self::findUser($userId);
        Db::pdo()->prepare('UPDATE users SET avatar_url = ? WHERE id = ?')->execute([$public, $userId]);

        if ($old && !empty($old['avatar_url']) && preg_match('/[?&]f=([a-zA-Z0-9_.]+)/', (string)$old['avatar_url'], $mm)) {
            $prev = $dir . '/' . basename($mm[1]);
            if (is_file($prev)) {
                @unlink($prev);
            }
        }

        $user = self::findUser($userId);
        if (!$user) {
            Response::error('Пользователь не найден', 500);
            exit;
        }
        self::touchPresence($userId);
        return ['user' => self::publicUser($user)];
    }

    /** @return array{user:array,created:bool} */
    public static function register(string $nickname, string $pin, string $color): array
    {
        self::rateLimit('reg:' . self::clientIp(), 20, 600);

        $nickname = self::normalizeNick($nickname);
        self::validatePin($pin);
        $color = self::normalizeColor($color);

        $pdo = Db::pdo();
        $check = $pdo->prepare('SELECT id FROM users WHERE nickname = ?');
        $check->execute([$nickname]);
        if ($check->fetch()) {
            Response::error('Такой ник уже занят. Войдите по PIN или выберите другой.');
        }

        $hash = password_hash($pin, PASSWORD_DEFAULT);
        $st = $pdo->prepare('INSERT INTO users (nickname, pin_hash, avatar_color) VALUES (?, ?, ?)');
        $st->execute([$nickname, $hash, $color]);
        $id = (int)$pdo->lastInsertId();

        Chat::ensureGroupMembership($id);
        self::loginSession($id, true);
        self::touchPresence($id);
        $user = self::findUser($id);
        if (!$user) {
            Response::error('Не удалось создать пользователя', 500);
            exit;
        }
        return ['user' => self::publicUser($user), 'created' => true];
    }

    /** @return array{user:array,created:bool} */
    public static function login(string $nickname, string $pin): array
    {
        self::rateLimit('login:' . self::clientIp() . ':' . mb_strtolower($nickname), 12, 600);

        $nickname = self::normalizeNick($nickname);
        self::validatePin($pin);

        $st = Db::pdo()->prepare('SELECT * FROM users WHERE nickname = ?');
        $st->execute([$nickname]);
        $row = $st->fetch();
        if (!$row || !password_verify($pin, $row['pin_hash'])) {
            Response::error('Неверный ник или PIN', 401);
        }

        Chat::ensureGroupMembership((int)$row['id']);
        self::loginSession((int)$row['id'], true);
        self::touchPresence((int)$row['id']);
        $fresh = self::findUser((int)$row['id']) ?: $row;
        return ['user' => self::publicUser($fresh), 'created' => false];
    }

    public static function logout(): void
    {
        self::startSession();
        $token = $_COOKIE[self::COOKIE] ?? '';
        if ($token !== '') {
            $hash = hash('sha256', $token);
            $st = Db::pdo()->prepare('DELETE FROM remember_tokens WHERE token_hash = ?');
            $st->execute([$hash]);
            setcookie(self::COOKIE, '', [
                'expires' => time() - 3600,
                'path' => '/',
                'secure' => self::isHttps(),
                'httponly' => true,
                'samesite' => 'Lax',
            ]);
        }
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $p = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $p['path'] ?: '/',
                'secure' => self::isHttps(),
                'httponly' => true,
                'samesite' => 'Lax',
            ]);
        }
        session_destroy();
    }

    private static function loginSession(int $userId, bool $remember): void
    {
        self::startSession();
        session_regenerate_id(true);
        $_SESSION['user_id'] = $userId;

        if (!$remember) {
            return;
        }
        $pdo = Db::pdo();
        // Не сносим все токены пользователя: иначе вход с другого телефона выбивает текущий.
        $pdo->prepare('DELETE FROM remember_tokens WHERE expires_at <= NOW()')->execute();
        $token = bin2hex(random_bytes(32));
        $hash = hash('sha256', $token);
        $days = self::REMEMBER_DAYS;
        $st = $pdo->prepare(
            'INSERT INTO remember_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))'
        );
        $st->execute([$userId, $hash, $days]);
        setcookie(self::COOKIE, $token, [
            'expires' => time() + $days * 86400,
            'path' => '/',
            'secure' => self::isHttps(),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    public static function normalizeNick(string $nickname): string
    {
        $nickname = trim(preg_replace('/\s+/u', ' ', $nickname) ?? '');
        $len = mb_strlen($nickname);
        if ($len < 2 || $len > 32) {
            Response::error('Ник: от 2 до 32 символов');
        }
        if (!preg_match('/^[\p{L}\p{N} _.\-]+$/u', $nickname)) {
            Response::error('В нике допустимы буквы, цифры, пробел, _ . -');
        }
        return $nickname;
    }

    public static function validatePin(string $pin): void
    {
        if (!preg_match('/^\d{4,6}$/', $pin)) {
            Response::error('PIN: 4–6 цифр');
        }
    }

    public static function normalizeColor(string $color): string
    {
        $color = strtoupper(trim($color));
        if (!preg_match('/^#[0-9A-F]{6}$/', $color)) {
            $palette = ['#3EE0FF', '#8B6BFF', '#FF5CA8', '#FFB547', '#4DFFA6', '#5B8CFF', '#FF7A59'];
            return $palette[random_int(0, count($palette) - 1)];
        }
        return $color;
    }

    private static function clientIp(): string
    {
        return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }

    private static function rateLimit(string $key, int $max, int $windowSec): void
    {
        $dir = dirname(__DIR__) . '/storage/cache';
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $file = $dir . '/rl_' . hash('sha256', $key) . '.json';
        $now = time();
        $data = ['t' => $now, 'n' => 0];
        if (is_file($file)) {
            $raw = json_decode((string)file_get_contents($file), true);
            if (is_array($raw) && ($now - (int)($raw['t'] ?? 0)) < $windowSec) {
                $data = ['t' => (int)$raw['t'], 'n' => (int)($raw['n'] ?? 0)];
            }
        }
        $data['n']++;
        file_put_contents($file, json_encode($data), LOCK_EX);
        if ($data['n'] > $max) {
            Response::error('Слишком много попыток. Подождите немного.', 429);
        }
    }
}
