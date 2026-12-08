<?php
declare(strict_types=1);

// Для: php -S 127.0.0.1:8080 router.php
$uri = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/');
$file = __DIR__ . $uri;
if ($uri !== '/' && is_file($file)) {
    return false;
}
if (str_starts_with($uri, '/api')) {
    $path = trim(substr($uri, 4), '/');
    $_GET['__path'] = $path;
    require __DIR__ . '/api/index.php';
    return true;
}
require __DIR__ . '/index.php';
return true;
