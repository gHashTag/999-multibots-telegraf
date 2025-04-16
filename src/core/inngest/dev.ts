import { serve } from 'inngest/next';
import { inngest } from './client';
import { helloWorld } from './functions';

// Создаем API для обработки функций
export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [helloWorld],
  streaming: "allow" // Включаем стриминг для Edge Functions
}); 