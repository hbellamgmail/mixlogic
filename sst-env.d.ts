declare function $config<T>(config: T): T;
declare function $interpolate(strings: TemplateStringsArray, ...values: any[]): any;

declare const sst: {
  Secret: new (name: string, props?: Record<string, unknown>) => any;
  aws: {
    Vpc: new (name: string, props?: Record<string, unknown>) => any;
    Postgres: new (name: string, props?: Record<string, unknown>) => any;
    Redis: new (name: string, props?: Record<string, unknown>) => any;
    Queue: new (name: string, props?: Record<string, unknown>) => any;
    Bucket: new (name: string, props?: Record<string, unknown>) => any;
    Cluster: new (name: string, props?: Record<string, unknown>) => any;
    StaticSite: new (name: string, props?: Record<string, unknown>) => any;
    Cron: new (name: string, props?: Record<string, unknown>) => any;
  };
};
