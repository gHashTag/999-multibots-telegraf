import { EventSchemas, Inngest } from 'inngest';

interface InngestEvents extends EventSchemas {
  'payment/process': {
    data: {
      amount: number;
      telegram_id: string;
      type: string;
      description: string;
      bot_name: string;
    };
  };
}

export const inngest = new Inngest<InngestEvents>({ name: 'Neuro Blogger Bot' }); 