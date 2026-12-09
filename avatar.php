<?php
declare(strict_types=1);

$f = basename((string)($_GET['f'] ?? ''));
if (!preg_match('/^u\d+_[a-f0-9]+\.(jpe?g|png|webp)$/i', $f)) {
    http_response_code(404);
    exit;
}

$path = __DIR__ . '/storage/avatars/' . $f;
if (!is_file($path)) {
    http_response_code(404);
    exit;
}

$ext = strtolower(pathinfo($f, PATHINFO_EXTENSION));
$types = [
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png' => 'image/png',
    'webp' => 'image/webp',
];
header('Content-Type: ' . ($types[$ext] ?? 'application/octet-stream'));
header('Cache-Control: public, max-age=86400');
header('Content-Length: ' . (string)filesize($path));
readfile($path);
