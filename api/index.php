<?php
declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = $_GET['__path'] ?? '';
$path = trim((string)$path, '/');
$parts = $path === '' ? [] : explode('/', $path);

try {
    require_once dirname(__DIR__) . '/app/bootstrap.php';

    // POST /api/register
    if ($method === 'POST' && ($parts[0] ?? '') === 'register') {
        $body = json_body();
        $res = Auth::register(
            (string)($body['nickname'] ?? ''),
            (string)($body['pin'] ?? ''),
            (string)($body['avatar_color'] ?? '')
        );
        Response::json(['ok' => true] + $res);
    }

    // POST /api/login
    if ($method === 'POST' && ($parts[0] ?? '') === 'login') {
        $body = json_body();
        $res = Auth::login((string)($body['nickname'] ?? ''), (string)($body['pin'] ?? ''));
        Response::json(['ok' => true] + $res);
    }

    // POST /api/logout
    if ($method === 'POST' && ($parts[0] ?? '') === 'logout') {
        Auth::logout();
        Response::json(['ok' => true]);
    }

    // GET /api/me
    if ($method === 'GET' && ($parts[0] ?? '') === 'me') {
        $u = Auth::user();
        if ($u) {
            Auth::touchPresence((int)$u['id']);
            $u = Auth::findUser((int)$u['id']) ?: $u;
        }
        Response::json(['ok' => true, 'user' => $u ? Auth::publicUser($u) : null]);
    }

    // POST /api/presence — heartbeat «онлайн»
    if ($method === 'POST' && ($parts[0] ?? '') === 'presence') {
        $u = Auth::requireUser();
        Auth::touchPresence((int)$u['id']);
        $fresh = Auth::findUser((int)$u['id']) ?: $u;
        Response::json(['ok' => true, 'user' => Auth::publicUser($fresh)]);
    }

    // POST /api/avatar — свой аватар (data URL)
    if ($method === 'POST' && ($parts[0] ?? '') === 'avatar') {
        $u = Auth::requireUser();
        $body = json_body();
        $res = Auth::saveAvatar((int)$u['id'], (string)($body['image'] ?? ''));
        Response::json(['ok' => true] + $res);
    }

    // GET /api/chats
    if ($method === 'GET' && ($parts[0] ?? '') === 'chats' && count($parts) === 1) {
        $u = Auth::requireUser();
        Response::json(['ok' => true, 'chats' => Chat::listForUser((int)$u['id'])]);
    }

    // POST /api/chats/dm
    if ($method === 'POST' && ($parts[0] ?? '') === 'chats' && ($parts[1] ?? '') === 'dm') {
        $u = Auth::requireUser();
        $body = json_body();
        $peerId = isset($body['user_id']) ? (int)$body['user_id'] : null;
        $peerNick = isset($body['nickname']) ? (string)$body['nickname'] : null;
        $chat = Chat::openDm((int)$u['id'], $peerId ?: null, $peerNick);
        Response::json(['ok' => true, 'chat' => $chat]);
    }

    // GET /api/chats/{id}/messages
    if ($method === 'GET' && ($parts[0] ?? '') === 'chats' && isset($parts[1]) && ($parts[2] ?? '') === 'messages') {
        $u = Auth::requireUser();
        $chatId = (int)$parts[1];
        $after = isset($_GET['after_id']) ? (int)$_GET['after_id'] : null;
        $before = isset($_GET['before_id']) ? (int)$_GET['before_id'] : null;
        $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 50;
        $msgs = Chat::messages($chatId, (int)$u['id'], $after, $before, $limit);
        Response::json([
            'ok' => true,
            'messages' => $msgs,
            'head_id' => Chat::headId($chatId),
        ]);
    }

    // GET /api/chats/{id}/members
    if ($method === 'GET' && ($parts[0] ?? '') === 'chats' && isset($parts[1]) && ($parts[2] ?? '') === 'members') {
        $u = Auth::requireUser();
        $chatId = (int)$parts[1];
        $members = Chat::members($chatId, (int)$u['id']);
        Response::json(['ok' => true, 'members' => $members, 'count' => count($members)]);
    }

    // POST /api/chats/{id}/clear — только общий чат, только nick dmvas
    if ($method === 'POST' && ($parts[0] ?? '') === 'chats' && isset($parts[1]) && ($parts[2] ?? '') === 'clear') {
        $u = Auth::requireUser();
        $chatId = (int)$parts[1];
        $groupId = Chat::ensureGroupChat();
        if ($chatId !== $groupId) {
            Response::error('Можно очистить только общий чат форума', 400);
        }
        $res = Chat::clearGroup((int)$u['id']);
        Response::json(['ok' => true] + $res);
    }

    // POST /api/chats/{id}/messages
    if ($method === 'POST' && ($parts[0] ?? '') === 'chats' && isset($parts[1]) && ($parts[2] ?? '') === 'messages') {
        $u = Auth::requireUser();
        $chatId = (int)$parts[1];
        $body = json_body();
        $msg = Chat::send($chatId, (int)$u['id'], [
            'kind' => (string)($body['kind'] ?? 'text'),
            'text' => (string)($body['text'] ?? ''),
            'image' => (string)($body['image'] ?? ''),
            'sticker_id' => (string)($body['sticker_id'] ?? ''),
            'pack' => (string)($body['pack'] ?? ''),
            'client_msg_id' => isset($body['client_msg_id']) ? (string)$body['client_msg_id'] : null,
        ]);
        Response::json(['ok' => true, 'message' => $msg]);
    }

    // GET /api/stickers
    if ($method === 'GET' && ($parts[0] ?? '') === 'stickers' && count($parts) === 1) {
        $u = Auth::requireUser();
        Response::json(['ok' => true] + Stickers::catalog((int)$u['id']));
    }

    // POST /api/stickers/buy
    if ($method === 'POST' && ($parts[0] ?? '') === 'stickers' && ($parts[1] ?? '') === 'buy') {
        $u = Auth::requireUser();
        $body = json_body();
        $packId = (string)($body['pack_id'] ?? Stickers::PREMIUM_PACK);
        if ($packId !== Stickers::PREMIUM_PACK) {
            Response::error('Этот набор нельзя купить');
        }
        $res = Stickers::buyPremium((int)$u['id']);
        Response::json(['ok' => true] + $res);
    }

    // GET /api/users?q=
    if ($method === 'GET' && ($parts[0] ?? '') === 'users') {
        $u = Auth::requireUser();
        $q = (string)($_GET['q'] ?? '');
        Response::json(['ok' => true, 'users' => Chat::searchUsers((int)$u['id'], $q)]);
    }

    Response::error('Не найдено', 404);
} catch (Throwable $e) {
    $msg = $e->getMessage();
    $code = 500;
    if (str_contains($msg, '.env')) {
        $code = 503;
    }
    Response::error($msg, $code);
}

/** @return array<string,mixed> */
function json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}
