import { Inngest } from 'inngest';
import { env } from '@/env';
import { inngest } from './client';

// Define event types
export type Events = {
  'app/user.created': {
    data: {
      userId: string;
      email: string;
    };
  };
  'app/payment.succeeded': {
    data: {
      userId: string;
      amount: number;
    };
  };
  'app/task.completed': {
    data: {
      taskId: string;
      userId: string;
      result: any;
    };
  };
};

// Create strongly typed functions
export const functions = {
  handleUserCreated: inngest.createFunction(
    { id: 'handle-user-created' },
    { event: 'app/user.created' },
    async ({ event, step }) => {
      await step.run('Process user creation', async () => {
        console.log('Processing new user:', event.data.userId);
        // Add your user creation logic here
      });
    }
  ),

  handlePayment: inngest.createFunction(
    { id: 'handle-payment' },
    { event: 'app/payment.succeeded' },
    async ({ event, step }) => {
      await step.run('Process payment', async () => {
        console.log('Processing payment for user:', event.data.userId);
        // Add your payment processing logic here
      });
    }
  ),

  handleTaskCompletion: inngest.createFunction(
    { id: 'handle-task-completion' },
    { event: 'app/task.completed' },
    async ({ event, step }) => {
      await step.run('Process task completion', async () => {
        console.log('Processing completed task:', event.data.taskId);
        // Add your task completion logic here
      });
    }
  ),
};

export * from './functions';

export { inngest }; 