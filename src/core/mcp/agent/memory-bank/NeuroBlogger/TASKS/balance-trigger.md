# 🎯 Задача: Создание триггера для синхронизации баланса

## 📝 Описание
Необходимо создать триггер, который будет автоматически создавать запись в таблице `payments_v2` при изменении баланса в таблице `users`.

## 🔍 Анализ транзакций
### Типы транзакций:
1. 💰 money_income:
   - top_up_balance (пополнение баланса)
   - neuro_photo (покупка фото)
   - digital_avatar_body (покупка аватара)
   - text_to_speech (озвучка текста)
   - system (системные операции)

2. 📉 money_expense:
   - neuro_photo (использование фото)
   - digital_avatar_body (использование аватара)
   - text_to_speech (использование озвучки)
   - text_to_video (создание видео)
   - image_to_prompt (анализ изображения)

3. 🔄 subscription_purchase:
   - subscribe (покупка подписки)
   - system (системная подписка)

4. ⏮️ refund:
   - возврат средств

5. ⚙️ system:
   - системные операции

## 🛠 Технические требования
1. Триггер должен срабатывать при:
   - INSERT в таблицу users (новый пользователь)
   - UPDATE баланса в таблице users

2. Определение типа транзакции:
   - Увеличение баланса -> money_income
   - Уменьшение баланса -> money_expense
   - Системные операции -> system

3. Поля для записи в payments_v2:
   ```sql
   - payment_id (serial)
   - telegram_id (из users)
   - payment_date (CURRENT_TIMESTAMP)
   - amount (разница в балансе)
   - type (определяется по изменению)
   - service_type (system для автоматических операций)
   - status (completed)
   - metadata (JSON с деталями операции)
   ```

## ⚠️ Важные моменты
1. Обработка ошибок
2. Атомарность операций
3. Логирование изменений
4. Валидация данных

## 📈 SQL для триггера
```sql
CREATE OR REPLACE FUNCTION process_balance_change()
RETURNS TRIGGER AS $$
DECLARE
    balance_diff numeric;
    trans_type payment_type;
BEGIN
    -- Для новых пользователей
    IF TG_OP = 'INSERT' THEN
        IF NEW.balance IS NOT NULL AND NEW.balance != 0 THEN
            balance_diff := NEW.balance;
        ELSE
            RETURN NEW;
        END IF;
    END IF;

    -- Для обновления баланса
    IF TG_OP = 'UPDATE' THEN
        balance_diff := NEW.balance - OLD.balance;
        IF balance_diff = 0 THEN
            RETURN NEW;
        END IF;
    END IF;

    -- Определяем тип транзакции
    IF balance_diff > 0 THEN
        trans_type := 'money_income';
    ELSE
        trans_type := 'money_expense';
    END IF;

    -- Создаем запись в payments_v2
    INSERT INTO payments_v2 (
        telegram_id,
        payment_date,
        amount,
        type,
        service_type,
        status,
        metadata
    ) VALUES (
        NEW.telegram_id,
        CURRENT_TIMESTAMP,
        ABS(balance_diff),
        trans_type,
        'system',
        'completed',
        jsonb_build_object(
            'source', 'balance_trigger',
            'old_balance', OLD.balance,
            'new_balance', NEW.balance,
            'operation', TG_OP
        )
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Создание триггера
CREATE TRIGGER balance_change_trigger
AFTER INSERT OR UPDATE OF balance ON users
FOR EACH ROW
EXECUTE FUNCTION process_balance_change();
```

## 🔄 План внедрения
1. Создать бэкап текущих данных
2. Проверить существующие триггеры
3. Создать и протестировать функцию в тестовой среде
4. Создать триггер в тестовой среде
5. Провести тестирование всех сценариев
6. Внедрить в продакшн

## 📊 Тестовые сценарии
1. Создание нового пользователя с балансом
2. Создание пользователя без баланса
3. Пополнение баланса
4. Списание средств
5. Нулевое изменение баланса
6. Обработка ошибок

## 🎯 Ожидаемый результат
1. Автоматическая синхронизация между таблицами
2. Корректное отражение всех изменений баланса
3. Полное логирование операций
4. Возможность аудита изменений 