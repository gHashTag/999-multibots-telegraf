-- 🔧 Исправление критической ошибки "Error entering subscription"
-- Проблема: SQL-функция get_user_balance не существует или возвращает ошибку

-- 1. Проверяем существование функции
SELECT routine_name, routine_type 
FROM information_schema.routines 
WHERE routine_name = 'get_user_balance';

-- 2. Если функция не существует, создаем её
-- ВАЖНО: В таблице все значения stars положительные!
-- type = 'MONEY_INCOME' - пополнение (прибавляем stars)
-- type = 'MONEY_OUTCOME' - трата (вычитаем stars)
CREATE OR REPLACE FUNCTION get_user_balance(user_telegram_id TEXT)
RETURNS NUMERIC AS $$
DECLARE
    income_total NUMERIC := 0;
    outcome_total NUMERIC := 0;
    user_balance NUMERIC := 0;
BEGIN
    -- Считаем общую сумму пополнений
    SELECT COALESCE(SUM(stars), 0) INTO income_total
    FROM payments_v2 
    WHERE telegram_id::TEXT = user_telegram_id
    AND status = 'COMPLETED'
    AND type = 'MONEY_INCOME';
    
    -- Считаем общую сумму трат
    SELECT COALESCE(SUM(stars), 0) INTO outcome_total
    FROM payments_v2 
    WHERE telegram_id::TEXT = user_telegram_id
    AND status = 'COMPLETED'
    AND type = 'MONEY_OUTCOME';
    
    -- Вычисляем итоговый баланс
    user_balance := income_total - outcome_total;
    
    -- Возвращаем максимальное значение между 0 и вычисленным балансом
    RETURN GREATEST(user_balance, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Даем права на выполнение функции
GRANT EXECUTE ON FUNCTION get_user_balance(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_user_balance(TEXT) TO authenticated;

-- 4. Тестируем функцию на реальных пользователях
SELECT 
    '336631218' as user_id,
    get_user_balance('336631218') AS balance_test_adminna;
    
SELECT 
    '1116127245' as user_id,
    get_user_balance('1116127245') AS balance_test_liudmila;

-- 5. Проверяем разбивку по типам операций для понимания
SELECT 
    type,
    COUNT(*) as operations_count,
    SUM(stars) as total_stars
FROM payments_v2 
WHERE telegram_id::TEXT = '336631218'
AND status = 'COMPLETED'
GROUP BY type
ORDER BY type;
