import { logger } from '@/utils/logger';

interface InngestEvent<T = any> {
  name: string;
  data: T;
  ts?: number;
}

interface InngestTestEngineOptions {
  timeout?: number;
  debug?: boolean;
}

class InngestTestEngine {
  private events: InngestEvent[] = [];
  private timeout: number;
  private debug: boolean;

  constructor(options: InngestTestEngineOptions = {}) {
    this.timeout = options.timeout || 5000;
    this.debug = options.debug || false;
  }

  /**
   * Очищает все события
   */
  clearEvents() {
    this.events = [];
    if (this.debug) {
      logger.debug('🧹 События очищены');
    }
  }

  /**
   * Отправляет событие в тестовый движок
   */
  async sendEvent<T>(name: string, data: T): Promise<void> {
    const event: InngestEvent<T> = {
      name,
      data,
      ts: Date.now()
    };

    this.events.push(event);

    if (this.debug) {
      logger.debug(`📨 Отправлено событие ${name}:`, data);
    }
  }

  /**
   * Ожидает определенное событие
   */
  async waitForEvent<T>(eventName: string, timeout = this.timeout): Promise<T | null> {
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      const event = this.events.find(e => e.name === eventName);
      
      if (event) {
        if (this.debug) {
          logger.debug(`✨ Получено событие ${eventName}:`, event.data);
        }
        return event.data as T;
      }

      await new Promise(resolve => setTimeout(resolve, 100));
    }

    if (this.debug) {
      logger.debug(`⏰ Таймаут ожидания события ${eventName}`);
    }
    return null;
  }

  /**
   * Получает все события определенного типа
   */
  getEvents<T>(eventName?: string): InngestEvent<T>[] {
    if (eventName) {
      return this.events.filter(e => e.name === eventName) as InngestEvent<T>[];
    }
    return this.events as InngestEvent<T>[];
  }

  /**
   * Проверяет, было ли отправлено событие
   */
  wasEventSent(eventName: string): boolean {
    return this.events.some(e => e.name === eventName);
  }

  /**
   * Получает количество событий определенного типа
   */
  getEventCount(eventName?: string): number {
    if (eventName) {
      return this.events.filter(e => e.name === eventName).length;
    }
    return this.events.length;
  }
}

// Создаем и экспортируем экземпляр движка для тестов
export const inngestTestEngine = new InngestTestEngine({
  timeout: 10000,
  debug: true
});
