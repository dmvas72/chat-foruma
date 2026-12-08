<?php
declare(strict_types=1);
header('Cache-Control: no-store, no-cache, must-revalidate');
readfile(__DIR__ . '/index.html');
