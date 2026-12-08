<?php
declare(strict_types=1);

final class Crypto
{
    private static function masterKey(): string
    {
        $raw = Env::require('APP_KEY');
        return hash('sha256', $raw, true);
    }

    public static function wrapDek(string $dek): string
    {
        $iv = random_bytes(12);
        $tag = '';
        $cipher = openssl_encrypt($dek, 'aes-256-gcm', self::masterKey(), OPENSSL_RAW_DATA, $iv, $tag);
        if ($cipher === false) {
            throw new RuntimeException('Не удалось обернуть DEK');
        }
        return base64_encode($iv . $tag . $cipher);
    }

    public static function unwrapDek(string $wrapped): string
    {
        $bin = base64_decode($wrapped, true);
        if ($bin === false || strlen($bin) < 28) {
            throw new RuntimeException('Повреждённый DEK');
        }
        $iv = substr($bin, 0, 12);
        $tag = substr($bin, 12, 16);
        $cipher = substr($bin, 28);
        $dek = openssl_decrypt($cipher, 'aes-256-gcm', self::masterKey(), OPENSSL_RAW_DATA, $iv, $tag);
        if ($dek === false || strlen($dek) !== 32) {
            throw new RuntimeException('Не удалось развернуть DEK');
        }
        return $dek;
    }

    /** @return array{ciphertext:string,iv:string} */
    public static function encrypt(string $plaintext, string $dek): array
    {
        $iv = random_bytes(12);
        $tag = '';
        $cipher = openssl_encrypt($plaintext, 'aes-256-gcm', $dek, OPENSSL_RAW_DATA, $iv, $tag);
        if ($cipher === false) {
            throw new RuntimeException('Не удалось зашифровать сообщение');
        }
        return [
            'ciphertext' => base64_encode($cipher . $tag),
            'iv' => base64_encode($iv),
        ];
    }

    public static function decrypt(string $ciphertextB64, string $ivB64, string $dek): string
    {
        $bin = base64_decode($ciphertextB64, true);
        $iv = base64_decode($ivB64, true);
        if ($bin === false || $iv === false || strlen($bin) < 17) {
            throw new RuntimeException('Повреждённое сообщение');
        }
        $tag = substr($bin, -16);
        $cipher = substr($bin, 0, -16);
        $plain = openssl_decrypt($cipher, 'aes-256-gcm', $dek, OPENSSL_RAW_DATA, $iv, $tag);
        if ($plain === false) {
            throw new RuntimeException('Не удалось расшифровать сообщение');
        }
        return $plain;
    }
}
