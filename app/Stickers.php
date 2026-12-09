<?php
declare(strict_types=1);

final class Stickers
{
    public const PREMIUM_PACK = 'premium';
    public const PREMIUM_PRICE = 10;

    /** @return list<string> */
    public static function freeEmojis(): array
    {
        return [
            '😀', '😁', '😂', '🤣', '😊', '😍', '🥰', '😎',
            '🤔', '😴', '😭', '😤', '👍', '👎', '👏', '🙏',
            '🔥', '✨', '🎉', '❤️', '💯', '🚀', '⚡', '🌟',
            '😅', '🤝', '👀', '💪', '🥳', '🫡', '😇', '😜',
        ];
    }

    /** @return array{id:string,title:string,price_rub:int,items:list<array{id:string,glyph:string}>} */
    public static function premiumPack(): array
    {
        return [
            'id' => self::PREMIUM_PACK,
            'title' => 'Премиум-стикеры',
            'price_rub' => self::PREMIUM_PRICE,
            'items' => [
                ['id' => 'rocket', 'glyph' => '🚀'],
                ['id' => 'fire', 'glyph' => '🔥'],
                ['id' => 'gem', 'glyph' => '💎'],
                ['id' => 'crown', 'glyph' => '👑'],
                ['id' => 'trophy', 'glyph' => '🏆'],
                ['id' => 'star', 'glyph' => '🌟'],
                ['id' => 'boom', 'glyph' => '💥'],
                ['id' => 'unicorn', 'glyph' => '🦄'],
                ['id' => 'dragon', 'glyph' => '🐉'],
                ['id' => 'alien', 'glyph' => '👽'],
                ['id' => 'robot', 'glyph' => '🤖'],
                ['id' => 'party', 'glyph' => '🥳'],
            ],
        ];
    }

    public static function hasPack(int $userId, string $packId): bool
    {
        if ($packId === '' || $packId === 'free') {
            return true;
        }
        $st = Db::pdo()->prepare(
            'SELECT 1 FROM sticker_purchases WHERE user_id = ? AND pack_id = ? LIMIT 1'
        );
        $st->execute([$userId, $packId]);
        return (bool)$st->fetchColumn();
    }

    /** @return array{ok:bool,pack_id:string,price_rub:int,unlocked:bool,already:bool} */
    public static function buyPremium(int $userId): array
    {
        Auth::rateLimit('sticker_buy:' . $userId, 20, 600);
        $packId = self::PREMIUM_PACK;
        if (self::hasPack($userId, $packId)) {
            return [
                'ok' => true,
                'pack_id' => $packId,
                'price_rub' => self::PREMIUM_PRICE,
                'unlocked' => true,
                'already' => true,
            ];
        }
        $st = Db::pdo()->prepare(
            'INSERT INTO sticker_purchases (user_id, pack_id, price_rub) VALUES (?, ?, ?)'
        );
        $st->execute([$userId, $packId, self::PREMIUM_PRICE]);
        return [
            'ok' => true,
            'pack_id' => $packId,
            'price_rub' => self::PREMIUM_PRICE,
            'unlocked' => true,
            'already' => false,
        ];
    }

    /** @return array{emojis:list<string>,packs:list<array>,unlocked:list<string>} */
    public static function catalog(int $userId): array
    {
        $premium = self::premiumPack();
        $unlocked = [];
        if (self::hasPack($userId, self::PREMIUM_PACK)) {
            $unlocked[] = self::PREMIUM_PACK;
        }
        return [
            'emojis' => self::freeEmojis(),
            'packs' => [
                $premium + ['unlocked' => in_array(self::PREMIUM_PACK, $unlocked, true)],
            ],
            'unlocked' => $unlocked,
        ];
    }

    /** @return array{id:string,glyph:string}|null */
    public static function findPremiumItem(string $stickerId): ?array
    {
        foreach (self::premiumPack()['items'] as $item) {
            if ($item['id'] === $stickerId) {
                return $item;
            }
        }
        return null;
    }
}
