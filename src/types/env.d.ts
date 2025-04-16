declare module "@t3-oss/env-core" {
  import { z } from "zod";

  export function createEnv<
    TPrefix extends string = "",
    TServer extends Record<string, z.ZodType> = NonNullable<unknown>,
    TClient extends Record<string, z.ZodType> = NonNullable<unknown>
  >(config: {
    server?: TServer;
    client?: TClient;
    runtimeEnv?: Record<string, unknown>;
    clientPrefix?: TPrefix;
    skipValidation?: boolean;
  }): {
    [K in keyof TServer]: z.infer<TServer[K]>;
  } & {
    [K in keyof TClient as `${TPrefix}${K & string}`]: z.infer<TClient[K]>;
  };
} 