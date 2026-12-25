-- 🔍 Диагностика проблем с переводами
-- Этот скрипт поможет найти дублирующие записи в таблице translations

-- 1. Проверяем наличие таблицы translations
SELECT EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_name = 'translations'
) AS "translations_table_exists";

-- 2. Показываем структуру таблицы
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'translations'
ORDER BY ordinal_position;

-- 3. Ищем дублирующие записи для ключа 'menu'
SELECT 
    key, 
    language_code, 
    bot_name, 
    COUNT(*) as count,
    array_agg(translation) as translations
FROM translations 
WHERE key = 'menu'
GROUP BY key, language_code, bot_name
HAVING COUNT(*) > 1;

-- 4. Показываем все записи для ключа 'menu'
SELECT 
    key, 
    language_code, 
    bot_name, 
    translation,
    url,
    buttons,
    created_at
FROM translations 
WHERE key = 'menu'
ORDER BY bot_name, language_code;

-- 5. Показываем все ключи для ботов NeurostylistShtogrina_bot и neuro_blogger_bot
SELECT 
    bot_name,
    key, 
    language_code, 
    translation
FROM translations 
WHERE bot_name IN ('NeurostylistShtogrina_bot', 'neuro_blogger_bot')
ORDER BY bot_name, key, language_code;

-- 6. Ищем все дублирующие записи в таблице (не только menu)
SELECT 
    key, 
    language_code, 
    bot_name, 
    COUNT(*) as count
FROM translations 
GROUP BY key, language_code, bot_name
HAVING COUNT(*) > 1
ORDER BY count DESC;

-- 7. Показываем общую статистику
SELECT 
    'total_records' as statistic,
    COUNT(*) as value
FROM translations
UNION ALL
SELECT 
    'unique_bots' as statistic,
    COUNT(DISTINCT bot_name) as value
FROM translations
UNION ALL
SELECT 
    'unique_keys' as statistic,
    COUNT(DISTINCT key) as value
FROM translations
UNION ALL
SELECT 
    'unique_languages' as statistic,
    COUNT(DISTINCT language_code) as value
FROM translations;
