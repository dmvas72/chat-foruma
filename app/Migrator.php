<?php
declare(strict_types=1);

final class Migrator
{
    public static function up(string $migrationsDir, string $lockFile): void
    {
        $dir = rtrim($migrationsDir, '/');
        if (!is_dir($dir)) {
            return;
        }

        $lockDir = dirname($lockFile);
        if (!is_dir($lockDir)) {
            mkdir($lockDir, 0775, true);
        }

        $fh = fopen($lockFile, 'c+');
        if ($fh === false) {
            throw new RuntimeException('Не удалось открыть lock миграций');
        }
        try {
            if (!flock($fh, LOCK_EX)) {
                throw new RuntimeException('Не удалось захватить lock миграций');
            }

            $pdo = Db::pdo();
            $pdo->exec(
                'CREATE TABLE IF NOT EXISTS schema_migrations (
                  id VARCHAR(64) PRIMARY KEY,
                  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
            );

            $done = [];
            foreach ($pdo->query('SELECT id FROM schema_migrations') as $row) {
                $done[$row['id']] = true;
            }

            $files = glob($dir . '/*.sql') ?: [];
            sort($files, SORT_STRING);
            foreach ($files as $file) {
                $id = basename($file);
                if (isset($done[$id])) {
                    continue;
                }
                $sql = file_get_contents($file);
                if ($sql === false || trim($sql) === '') {
                    continue;
                }
                $pdo->beginTransaction();
                try {
                    self::execStatements($pdo, $sql);
                    $st = $pdo->prepare('INSERT INTO schema_migrations (id) VALUES (?)');
                    $st->execute([$id]);
                    $pdo->commit();
                } catch (Throwable $e) {
                    if ($pdo->inTransaction()) {
                        $pdo->rollBack();
                    }
                    throw new RuntimeException("Миграция {$id}: " . $e->getMessage(), 0, $e);
                }
            }
        } finally {
            flock($fh, LOCK_UN);
            fclose($fh);
        }
    }

    /** PDO MySQL по умолчанию не выполняет несколько statements за один exec(). */
    private static function execStatements(PDO $pdo, string $sql): void
    {
        foreach (explode(';', $sql) as $chunk) {
            $chunk = trim($chunk);
            if ($chunk === '') {
                continue;
            }
            $withoutComments = preg_replace('/^\s*--.*$/m', '', $chunk);
            if ($withoutComments === null || trim($withoutComments) === '') {
                continue;
            }
            $pdo->exec($chunk);
        }
    }
}
