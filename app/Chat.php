<?php
declare(strict_types=1);

final class Chat
{
    public const GROUP_TITLE = 'Чат форума';

    public static function ensureGroupChat(): int
    {
        $pdo = Db::pdo();
        $st = $pdo->query("SELECT id FROM chats WHERE type = 'group' ORDER BY id ASC LIMIT 1");
        $row = $st->fetch();
        if ($row) {
            self::ensureChatKey((int)$row['id']);
            return (int)$row['id'];
        }
        $pdo->beginTransaction();
        try {
            $pdo->prepare("INSERT INTO chats (type, title) VALUES ('group', ?)")->execute([self::GROUP_TITLE]);
            $chatId = (int)$pdo->lastInsertId();
            $dek = random_bytes(32);
            $pdo->prepare('INSERT INTO chat_keys (chat_id, dek_wrapped) VALUES (?, ?)')
                ->execute([$chatId, Crypto::wrapDek($dek)]);
            $pdo->commit();
            return $chatId;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            // race: another request created it
            $st = $pdo->query("SELECT id FROM chats WHERE type = 'group' ORDER BY id ASC LIMIT 1");
            $row = $st->fetch();
            if ($row) {
                self::ensureChatKey((int)$row['id']);
                return (int)$row['id'];
            }
            throw $e;
        }
    }

    public static function ensureGroupMembership(int $userId): void
    {
        $chatId = self::ensureGroupChat();
        $st = Db::pdo()->prepare(
            'INSERT IGNORE INTO chat_members (chat_id, user_id) VALUES (?, ?)'
        );
        $st->execute([$chatId, $userId]);
    }

    public static function ensureChatKey(int $chatId): string
    {
        $pdo = Db::pdo();
        $st = $pdo->prepare('SELECT dek_wrapped FROM chat_keys WHERE chat_id = ?');
        $st->execute([$chatId]);
        $row = $st->fetch();
        if ($row) {
            return Crypto::unwrapDek($row['dek_wrapped']);
        }
        $dek = random_bytes(32);
        $wrapped = Crypto::wrapDek($dek);
        try {
            $pdo->prepare('INSERT INTO chat_keys (chat_id, dek_wrapped) VALUES (?, ?)')->execute([$chatId, $wrapped]);
        } catch (Throwable $e) {
            $st->execute([$chatId]);
            $row = $st->fetch();
            if (!$row) {
                throw $e;
            }
            return Crypto::unwrapDek($row['dek_wrapped']);
        }
        return $dek;
    }

    public static function assertMember(int $chatId, int $userId): void
    {
        $st = Db::pdo()->prepare('SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?');
        $st->execute([$chatId, $userId]);
        if (!$st->fetch()) {
            Response::error('Нет доступа к этому чату', 403);
        }
    }

    /** @return list<array> */
    public static function listForUser(int $userId): array
    {
        $pdo = Db::pdo();
        self::ensureGroupMembership($userId);
        Auth::touchPresence($userId);

        $sql = "
          SELECT c.id, c.type, c.title,
                 (
                   SELECT m.id FROM messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1
                 ) AS last_message_id,
                 cm.last_read_id
          FROM chats c
          JOIN chat_members cm ON cm.chat_id = c.id AND cm.user_id = ?
          ORDER BY
            CASE WHEN c.type = 'group' THEN 0 ELSE 1 END,
            last_message_id DESC,
            c.id ASC
        ";
        $st = $pdo->prepare($sql);
        $st->execute([$userId]);
        $chats = $st->fetchAll();

        // Страховка: общий чат всегда должен быть в списке.
        $hasGroup = false;
        foreach ($chats as $c) {
            if (($c['type'] ?? '') === 'group') {
                $hasGroup = true;
                break;
            }
        }
        if (!$hasGroup) {
            self::ensureGroupMembership($userId);
            $st->execute([$userId]);
            $chats = $st->fetchAll();
        }

        $out = [];
        foreach ($chats as $c) {
            $chatId = (int)$c['id'];
            $preview = self::lastPreview($chatId);
            $peer = null;
            $title = $c['title'] ?: self::GROUP_TITLE;
            if ($c['type'] === 'dm') {
                $peer = self::dmPeer($chatId, $userId);
                $title = $peer ? $peer['nickname'] : 'Личный чат';
            }
            $unread = 0;
            if (!empty($c['last_message_id'])) {
                $q = $pdo->prepare(
                    'SELECT COUNT(*) FROM messages WHERE chat_id = ? AND id > ? AND user_id <> ?'
                );
                $q->execute([$chatId, (int)$c['last_read_id'], $userId]);
                $unread = (int)$q->fetchColumn();
            }
            $out[] = [
                'id' => $chatId,
                'type' => $c['type'],
                'title' => $title,
                'peer' => $peer,
                'preview' => $preview,
                'unread' => $unread,
            ];
        }
        return $out;
    }

    private static function lastPreview(int $chatId): ?array
    {
        $st = Db::pdo()->prepare(
            'SELECT m.id, m.user_id, m.body_ciphertext, m.iv, m.created_at,
                    u.nickname, u.avatar_color, u.avatar_url, u.last_seen_at
             FROM messages m JOIN users u ON u.id = m.user_id
             WHERE m.chat_id = ? ORDER BY m.id DESC LIMIT 1'
        );
        $st->execute([$chatId]);
        $row = $st->fetch();
        if (!$row) {
            return null;
        }
        try {
            $dek = self::ensureChatKey($chatId);
            $raw = Crypto::decrypt($row['body_ciphertext'], $row['iv'], $dek);
        } catch (Throwable $e) {
            $raw = '…';
        }
        $parsed = self::decodeBody($raw);
        $text = $parsed['preview'];
        if (mb_strlen($text) > 80) {
            $text = mb_substr($text, 0, 80) . '…';
        }
        return [
            'id' => (int)$row['id'],
            'user_id' => (int)$row['user_id'],
            'nickname' => $row['nickname'],
            'text' => $text,
            'created_at' => $row['created_at'],
        ];
    }

    /**
     * Сообщения: plain text (старые) или JSON {"v":1,"kind":"text|image|sticker",...}.
     *
     * @return array{kind:string,text:string,url:?string,sticker_id:?string,pack:?string,glyph:?string,preview:string,raw:string}
     */
    public static function decodeBody(string $raw): array
    {
        $trim = trim($raw);
        if ($trim !== '' && ($trim[0] ?? '') === '{') {
            $data = json_decode($trim, true);
            if (is_array($data) && ($data['v'] ?? null) === 1 && isset($data['kind'])) {
                $kind = (string)$data['kind'];
                if ($kind === 'image' && !empty($data['url'])) {
                    return [
                        'kind' => 'image',
                        'text' => '',
                        'url' => (string)$data['url'],
                        'sticker_id' => null,
                        'pack' => null,
                        'glyph' => null,
                        'preview' => '📷 Фото',
                        'raw' => $raw,
                    ];
                }
                if ($kind === 'sticker' && !empty($data['glyph'])) {
                    $glyph = (string)$data['glyph'];
                    return [
                        'kind' => 'sticker',
                        'text' => $glyph,
                        'url' => null,
                        'sticker_id' => isset($data['id']) ? (string)$data['id'] : null,
                        'pack' => isset($data['pack']) ? (string)$data['pack'] : null,
                        'glyph' => $glyph,
                        'preview' => $glyph,
                        'raw' => $raw,
                    ];
                }
                if ($kind === 'text' && isset($data['text'])) {
                    $text = (string)$data['text'];
                    return [
                        'kind' => 'text',
                        'text' => $text,
                        'url' => null,
                        'sticker_id' => null,
                        'pack' => null,
                        'glyph' => null,
                        'preview' => $text,
                        'raw' => $raw,
                    ];
                }
            }
        }
        return [
            'kind' => 'text',
            'text' => $raw,
            'url' => null,
            'sticker_id' => null,
            'pack' => null,
            'glyph' => null,
            'preview' => $raw,
            'raw' => $raw,
        ];
    }

    /** @return string public media URL */
    public static function saveChatImage(int $userId, string $dataUrl): string
    {
        Auth::rateLimit('media:' . $userId, 30, 600);

        if (!preg_match('#^data:image/(jpeg|jpg|png|webp);base64,#i', $dataUrl, $m)) {
            Response::error('Нужен JPEG, PNG или WebP');
        }
        $raw = base64_decode(substr($dataUrl, strpos($dataUrl, ',') + 1), true);
        if ($raw === false || strlen($raw) < 32) {
            Response::error('Битое изображение');
        }
        if (strlen($raw) > 900000) {
            Response::error('Файл слишком большой (макс. ~700 КБ)');
        }

        $dir = dirname(__DIR__) . '/storage/media';
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        $ext = strtolower($m[1]) === 'jpg' ? 'jpeg' : strtolower($m[1]);
        if ($ext === 'jpeg') {
            $ext = 'jpg';
        }
        $name = 'm' . $userId . '_' . bin2hex(random_bytes(6)) . '.' . $ext;
        $path = $dir . '/' . $name;
        if (file_put_contents($path, $raw) === false) {
            Response::error('Не удалось сохранить фото', 500);
        }

        return 'media.php?f=' . rawurlencode($name);
    }

    public static function dmPeer(int $chatId, int $userId): ?array
    {
        $st = Db::pdo()->prepare(
            'SELECT u.id, u.nickname, u.avatar_color, u.avatar_url, u.last_seen_at
             FROM chat_members cm JOIN users u ON u.id = cm.user_id
             WHERE cm.chat_id = ? AND cm.user_id <> ? LIMIT 1'
        );
        $st->execute([$chatId, $userId]);
        $row = $st->fetch();
        return $row ? Auth::publicUser($row) : null;
    }

    /** Open or create DM with peer by nickname or id */
    public static function openDm(int $userId, ?int $peerId, ?string $peerNick): array
    {
        $pdo = Db::pdo();
        if ($peerId) {
            $peer = Auth::findUser($peerId);
        } else {
            $nick = Auth::normalizeNick((string)$peerNick);
            $st = $pdo->prepare(
                'SELECT id, nickname, avatar_color, avatar_url, created_at, last_seen_at FROM users WHERE nickname = ?'
            );
            $st->execute([$nick]);
            $peer = $st->fetch() ?: null;
        }
        if (!$peer) {
            Response::error('Пользователь не найден', 404);
        }
        $peerId = (int)$peer['id'];
        if ($peerId === $userId) {
            Response::error('Нельзя написать самому себе');
        }

        $a = min($userId, $peerId);
        $b = max($userId, $peerId);
        $st = $pdo->prepare('SELECT chat_id FROM dm_pairs WHERE user_a = ? AND user_b = ?');
        $st->execute([$a, $b]);
        $pair = $st->fetch();
        if ($pair) {
            $chatId = (int)$pair['chat_id'];
            self::assertMember($chatId, $userId);
            return [
                'id' => $chatId,
                'type' => 'dm',
                'title' => $peer['nickname'],
                'peer' => Auth::publicUser($peer),
            ];
        }

        $pdo->beginTransaction();
        try {
            $pdo->prepare("INSERT INTO chats (type, title) VALUES ('dm', NULL)")->execute();
            $chatId = (int)$pdo->lastInsertId();
            $dek = random_bytes(32);
            $pdo->prepare('INSERT INTO chat_keys (chat_id, dek_wrapped) VALUES (?, ?)')
                ->execute([$chatId, Crypto::wrapDek($dek)]);
            $pdo->prepare('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?), (?, ?)')
                ->execute([$chatId, $userId, $chatId, $peerId]);
            $pdo->prepare('INSERT INTO dm_pairs (user_a, user_b, chat_id) VALUES (?, ?, ?)')
                ->execute([$a, $b, $chatId]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            // race
            $st->execute([$a, $b]);
            $pair = $st->fetch();
            if (!$pair) {
                throw $e;
            }
            $chatId = (int)$pair['chat_id'];
        }

        return [
            'id' => $chatId,
            'type' => 'dm',
            'title' => $peer['nickname'],
            'peer' => Auth::publicUser($peer),
        ];
    }

    /** @return list<array> */
    public static function messages(int $chatId, int $userId, ?int $afterId, ?int $beforeId, int $limit = 50): array
    {
        self::assertMember($chatId, $userId);
        Auth::touchPresence($userId);
        $limit = max(1, min(100, $limit));
        $dek = self::ensureChatKey($chatId);
        $pdo = Db::pdo();
        $userCols = 'u.nickname, u.avatar_color, u.avatar_url, u.last_seen_at';

        // after_id=0 means "only newer than nothing" → empty delta (not a full history reload)
        if ($afterId !== null) {
            $st = $pdo->prepare(
                "SELECT m.id, m.user_id, m.body_ciphertext, m.iv, m.client_msg_id, m.created_at,
                        {$userCols}
                 FROM messages m JOIN users u ON u.id = m.user_id
                 WHERE m.chat_id = ? AND m.id > ?
                 ORDER BY m.id ASC LIMIT ?"
            );
            $st->bindValue(1, $chatId, PDO::PARAM_INT);
            $st->bindValue(2, max(0, $afterId), PDO::PARAM_INT);
            $st->bindValue(3, $limit, PDO::PARAM_INT);
            $st->execute();
            $rows = $st->fetchAll();
        } elseif ($beforeId !== null && $beforeId > 0) {
            $st = $pdo->prepare(
                "SELECT m.id, m.user_id, m.body_ciphertext, m.iv, m.client_msg_id, m.created_at,
                        {$userCols}
                 FROM messages m JOIN users u ON u.id = m.user_id
                 WHERE m.chat_id = ? AND m.id < ?
                 ORDER BY m.id DESC LIMIT ?"
            );
            $st->bindValue(1, $chatId, PDO::PARAM_INT);
            $st->bindValue(2, $beforeId, PDO::PARAM_INT);
            $st->bindValue(3, $limit, PDO::PARAM_INT);
            $st->execute();
            $rows = array_reverse($st->fetchAll());
        } else {
            $st = $pdo->prepare(
                "SELECT * FROM (
                   SELECT m.id, m.user_id, m.body_ciphertext, m.iv, m.client_msg_id, m.created_at,
                          {$userCols}
                   FROM messages m JOIN users u ON u.id = m.user_id
                   WHERE m.chat_id = ?
                   ORDER BY m.id DESC LIMIT ?
                 ) t ORDER BY id ASC"
            );
            $st->bindValue(1, $chatId, PDO::PARAM_INT);
            $st->bindValue(2, $limit, PDO::PARAM_INT);
            $st->execute();
            $rows = $st->fetchAll();
        }

        $out = [];
        foreach ($rows as $row) {
            try {
                $raw = Crypto::decrypt($row['body_ciphertext'], $row['iv'], $dek);
            } catch (Throwable $e) {
                $raw = '…';
            }
            $out[] = self::messagePayload($row, $chatId, (int)$row['user_id'] === $userId, $raw);
        }

        if ($out) {
            $lastId = (int)$out[count($out) - 1]['id'];
            $pdo->prepare(
                'UPDATE chat_members SET last_read_id = GREATEST(last_read_id, ?) WHERE chat_id = ? AND user_id = ?'
            )->execute([$lastId, $chatId, $userId]);
        }

        return $out;
    }

    /**
     * @param array{text?:string,kind?:string,image?:string,sticker_id?:string,pack?:string,client_msg_id?:?string} $input
     */
    public static function send(int $chatId, int $userId, array $input): array
    {
        self::assertMember($chatId, $userId);
        Auth::touchPresence($userId);
        self::postCooldown($userId);

        $kind = (string)($input['kind'] ?? 'text');
        if (!in_array($kind, ['text', 'image', 'sticker'], true)) {
            Response::error('Неизвестный тип сообщения');
        }

        $clientMsgId = isset($input['client_msg_id']) ? trim((string)$input['client_msg_id']) : null;
        if ($clientMsgId === '') {
            $clientMsgId = null;
        }
        if ($clientMsgId !== null && strlen($clientMsgId) > 64) {
            Response::error('Некорректный client_msg_id');
        }

        $store = '';
        if ($kind === 'text') {
            $text = trim((string)($input['text'] ?? ''));
            if ($text === '') {
                Response::error('Пустое сообщение');
            }
            if (mb_strlen($text) > 2000) {
                Response::error('Слишком длинное сообщение (макс. 2000)');
            }
            $store = $text;
        } elseif ($kind === 'image') {
            $url = self::saveChatImage($userId, (string)($input['image'] ?? ''));
            $store = json_encode(
                ['v' => 1, 'kind' => 'image', 'url' => $url],
                JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
            );
            if ($store === false) {
                Response::error('Не удалось сформировать сообщение', 500);
            }
        } else {
            $pack = (string)($input['pack'] ?? Stickers::PREMIUM_PACK);
            $stickerId = (string)($input['sticker_id'] ?? '');
            if ($pack !== Stickers::PREMIUM_PACK) {
                Response::error('Неизвестный набор стикеров');
            }
            if (!Stickers::hasPack($userId, $pack)) {
                Response::error('Сначала купите набор стикеров за ' . Stickers::PREMIUM_PRICE . ' ₽', 402);
            }
            $item = Stickers::findPremiumItem($stickerId);
            if (!$item) {
                Response::error('Стикер не найден');
            }
            $store = json_encode(
                [
                    'v' => 1,
                    'kind' => 'sticker',
                    'pack' => $pack,
                    'id' => $item['id'],
                    'glyph' => $item['glyph'],
                ],
                JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
            );
            if ($store === false) {
                Response::error('Не удалось сформировать сообщение', 500);
            }
        }

        $pdo = Db::pdo();
        if ($clientMsgId) {
            $ex = $pdo->prepare(
                'SELECT m.id, m.user_id, m.body_ciphertext, m.iv, m.client_msg_id, m.created_at,
                        u.nickname, u.avatar_color, u.avatar_url, u.last_seen_at
                 FROM messages m JOIN users u ON u.id = m.user_id
                 WHERE m.chat_id = ? AND m.user_id = ? AND m.client_msg_id = ?'
            );
            $ex->execute([$chatId, $userId, $clientMsgId]);
            $existing = $ex->fetch();
            if ($existing) {
                $dek = self::ensureChatKey($chatId);
                return self::messagePayload(
                    $existing,
                    $chatId,
                    true,
                    Crypto::decrypt($existing['body_ciphertext'], $existing['iv'], $dek)
                );
            }
        }

        $dek = self::ensureChatKey($chatId);
        $enc = Crypto::encrypt($store, $dek);
        $st = $pdo->prepare(
            'INSERT INTO messages (chat_id, user_id, body_ciphertext, iv, client_msg_id) VALUES (?, ?, ?, ?, ?)'
        );
        try {
            $st->execute([$chatId, $userId, $enc['ciphertext'], $enc['iv'], $clientMsgId]);
        } catch (Throwable $e) {
            if ($clientMsgId) {
                $ex = $pdo->prepare(
                    'SELECT m.id, m.user_id, m.body_ciphertext, m.iv, m.client_msg_id, m.created_at,
                            u.nickname, u.avatar_color, u.avatar_url, u.last_seen_at
                     FROM messages m JOIN users u ON u.id = m.user_id
                     WHERE m.chat_id = ? AND m.user_id = ? AND m.client_msg_id = ?'
                );
                $ex->execute([$chatId, $userId, $clientMsgId]);
                $existing = $ex->fetch();
                if ($existing) {
                    return self::messagePayload(
                        $existing,
                        $chatId,
                        true,
                        Crypto::decrypt($existing['body_ciphertext'], $existing['iv'], $dek)
                    );
                }
            }
            throw $e;
        }
        $id = (int)$pdo->lastInsertId();
        $user = Auth::findUser($userId);
        if (!$user) {
            Response::error('Пользователь не найден', 500);
            exit;
        }

        $pdo->prepare(
            'UPDATE chat_members SET last_read_id = GREATEST(last_read_id, ?) WHERE chat_id = ? AND user_id = ?'
        )->execute([$id, $chatId, $userId]);

        $ts = $pdo->prepare('SELECT created_at FROM messages WHERE id = ?');
        $ts->execute([$id]);
        $createdAt = $ts->fetchColumn();

        $row = [
            'id' => $id,
            'user_id' => $userId,
            'client_msg_id' => $clientMsgId,
            'created_at' => $createdAt ?: date('Y-m-d H:i:s'),
            'nickname' => $user['nickname'],
            'avatar_color' => $user['avatar_color'],
            'avatar_url' => $user['avatar_url'] ?? null,
            'last_seen_at' => $user['last_seen_at'] ?? null,
        ];
        $payload = self::messagePayload($row, $chatId, true, $store);
        $payload['online'] = true;
        return $payload;
    }

    /** @param array<string,mixed> $row */
    private static function messagePayload(array $row, int $chatId, bool $mine, string $rawBody): array
    {
        $pub = Auth::publicUser([
            'id' => (int)$row['user_id'],
            'nickname' => $row['nickname'],
            'avatar_color' => $row['avatar_color'],
            'avatar_url' => $row['avatar_url'] ?? null,
            'last_seen_at' => $row['last_seen_at'] ?? null,
        ]);
        $parsed = self::decodeBody($rawBody);
        return [
            'id' => (int)$row['id'],
            'chat_id' => $chatId,
            'user_id' => (int)$row['user_id'],
            'nickname' => $pub['nickname'],
            'avatar_color' => $pub['avatar_color'],
            'avatar_url' => $pub['avatar_url'],
            'online' => $pub['online'],
            'kind' => $parsed['kind'],
            'text' => $parsed['text'],
            'url' => $parsed['url'],
            'sticker_id' => $parsed['sticker_id'],
            'pack' => $parsed['pack'],
            'glyph' => $parsed['glyph'],
            'client_msg_id' => $row['client_msg_id'],
            'created_at' => $row['created_at'],
            'mine' => $mine,
        ];
    }

    public static function searchUsers(int $userId, string $q): array
    {
        $q = trim($q);
        if (mb_strlen($q) < 1) {
            return [];
        }
        Auth::touchPresence($userId);
        $st = Db::pdo()->prepare(
            'SELECT id, nickname, avatar_color, avatar_url, last_seen_at FROM users
             WHERE id <> ? AND nickname LIKE ?
             ORDER BY nickname ASC LIMIT 20'
        );
        $st->execute([$userId, '%' . $q . '%']);
        return array_map([Auth::class, 'publicUser'], $st->fetchAll());
    }

    /** @return list<array{id:int,nickname:string,avatar_color:string,me:bool}> */
    public static function members(int $chatId, int $userId): array
    {
        self::assertMember($chatId, $userId);
        Auth::touchPresence($userId);
        $st = Db::pdo()->prepare(
            'SELECT u.id, u.nickname, u.avatar_color, u.avatar_url, u.last_seen_at
             FROM chat_members cm
             JOIN users u ON u.id = cm.user_id
             WHERE cm.chat_id = ?
             ORDER BY (u.id = ?) DESC, u.nickname ASC
             LIMIT 200'
        );
        $st->execute([$chatId, $userId]);
        $out = [];
        foreach ($st->fetchAll() as $row) {
            $pub = Auth::publicUser($row);
            $pub['me'] = (int)$row['id'] === $userId;
            $out[] = $pub;
        }
        return $out;
    }

    /** Максимальный id сообщения в чате (0 если пусто). Нужен клиенту, чтобы увидеть очистку. */
    public static function headId(int $chatId): int
    {
        $st = Db::pdo()->prepare('SELECT COALESCE(MAX(id), 0) FROM messages WHERE chat_id = ?');
        $st->execute([$chatId]);
        return (int)$st->fetchColumn();
    }

    /** Очистка только общего чата форума; разрешено нику dmvas. */
    public static function clearGroup(int $userId): array
    {
        $user = Auth::findUser($userId);
        if (!$user || strcasecmp((string)$user['nickname'], 'dmvas') !== 0) {
            Response::error('Очистка чата доступна только dmvas', 403);
        }

        $chatId = self::ensureGroupChat();
        self::assertMember($chatId, $userId);
        $pdo = Db::pdo();
        $pdo->prepare('DELETE FROM messages WHERE chat_id = ?')->execute([$chatId]);
        $pdo->prepare('UPDATE chat_members SET last_read_id = 0 WHERE chat_id = ?')->execute([$chatId]);

        return ['chat_id' => $chatId, 'cleared' => true];
    }

    private static function postCooldown(int $userId): void
    {
        $dir = dirname(__DIR__) . '/storage/cache';
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $file = $dir . '/post_' . $userId . '.txt';
        $now = microtime(true);
        if (is_file($file)) {
            $prev = (float)file_get_contents($file);
            if ($now - $prev < 0.8) {
                Response::error('Подождите секунду перед следующим сообщением', 429);
            }
        }
        file_put_contents($file, (string)$now, LOCK_EX);
    }
}
