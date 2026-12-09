<?php
declare(strict_types=1);

$root = dirname(__DIR__);

require_once $root . '/app/polyfill.php';
require_once $root . '/app/Env.php';
require_once $root . '/app/Db.php';
require_once $root . '/app/Migrator.php';
require_once $root . '/app/Crypto.php';
require_once $root . '/app/Response.php';
require_once $root . '/app/Auth.php';
require_once $root . '/app/Stickers.php';
require_once $root . '/app/Chat.php';

Env::load($root . '/.env');
Migrator::up($root . '/sql/migrations', $root . '/storage/migrate.lock');
Auth::startSession();

if (!is_dir($root . '/storage/cache')) {
    mkdir($root . '/storage/cache', 0775, true);
}
