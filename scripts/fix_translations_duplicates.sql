-- 🛠️ Исправление дублирующих записей в таблице translations
-- ВНИМАНИЕ: Этот скрипт удаляет дублирующие записи, оставляя только самые новые

BEGIN;

-- 1. Создаем резервную копию таблицы перед изменениями
CREATE TABLE IF NOT EXISTS translations_backup AS 
SELECT * FROM translations;

-- 2. Удаляем дублирующие записи, оставляя только самые новые (с наибольшим ID)
DELETE FROM translations
WHERE id NOT IN (
    SELECT DISTINCT ON (key, language_code, bot_name) id
    FROM translations
    ORDER BY key, language_code, bot_name, created_at DESC, id DESC
);

-- 3. Добавляем недостающие переводы для ключа 'menu' если их нет

-- Для NeurostylistShtogrina_bot
INSERT INTO translations (key, language_code, bot_name, translation, url, buttons)
VALUES 
    ('menu', 'ru', 'NeurostylistShtogrina_bot', 
     '🏠 Главное меню\nВыберите нужный раздел 👇', 
     NULL, 
     '[]')
ON CONFLICT (key, language_code, bot_name) DO UPDATE SET
    translation = EXCLUDED.translation,
    url = EXCLUDED.url,
    buttons = EXCLUDED.buttons;

INSERT INTO translations (key, language_code, bot_name, translation, url, buttons)
VALUES 
    ('menu', 'en', 'NeurostylistShtogrina_bot', 
     '🏠 Main Menu\nSelect the section 👇', 
     NULL, 
     '[]')
ON CONFLICT (key, language_code, bot_name) DO UPDATE SET
    translation = EXCLUDED.translation,
    url = EXCLUDED.url,
    buttons = EXCLUDED.buttons;

-- Для neuro_blogger_bot
INSERT INTO translations (key, language_code, bot_name, translation, url, buttons)
VALUES 
    ('menu', 'ru', 'neuro_blogger_bot', 
     '🏠 Главное меню\nВыберите нужный раздел 👇', 
     NULL, 
     '[]')
ON CONFLICT (key, language_code, bot_name) DO UPDATE SET
    translation = EXCLUDED.translation,
    url = EXCLUDED.url,
    buttons = EXCLUDED.buttons;

INSERT INTO translations (key, language_code, bot_name, translation, url, buttons)
VALUES 
    ('menu', 'en', 'neuro_blogger_bot', 
     '🏠 Main Menu\nSelect the section 👇', 
     NULL, 
     '[]')
ON CONFLICT (key, language_code, bot_name) DO UPDATE SET
    translation = EXCLUDED.translation,
    url = EXCLUDED.url,
    buttons = EXCLUDED.buttons;

-- 4. Проверяем результат
SELECT 
    'menu_records_after_fix' as info,
    key, 
    language_code, 
    bot_name, 
    translation
FROM translations 
WHERE key = 'menu'
ORDER BY bot_name, language_code;

-- 5. Проверяем, что дублирующих записей больше нет
SELECT 
    'duplicates_check' as info,
    key, 
    language_code, 
    bot_name, 
    COUNT(*) as count
FROM translations 
GROUP BY key, language_code, bot_name
HAVING COUNT(*) > 1;

COMMIT;
