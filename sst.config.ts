const dcopDomains = {
  api: process.env.DCOP_API_DOMAIN,
  web: process.env.DCOP_WEB_DOMAIN,
};

export default $config({
  app(input?: { stage?: string }) {
    return {
      name: "dcop",
      removal: input?.stage === "prod" ? "retain" : "remove",
      home: "aws",
      providers: {
        aws: { region: "us-east-1" },
      },
    };
  },

  async run() {
    const vpc = new sst.aws.Vpc("Vpc", {
      bastion: true,
      nat: "managed",
    });

    const database = new sst.aws.Postgres("Database", {
      vpc,
      scaling: {
        min: "0.5 ACU",
        max: "4 ACU",
      },
    });

    const redis = new sst.aws.Redis("Redis", { vpc });
    const eventQueue = new sst.aws.Queue("EventQueue", { fifo: true });
    const deadLetterQueue = new sst.aws.Queue("DeadLetterQueue", { fifo: true });
    const eventArchive = new sst.aws.Bucket("EventArchive", {});

    const internalApiSecret = new sst.Secret("InternalApiSecret");

    const cluster = new sst.aws.Cluster("AppCluster", { vpc });

    const api = cluster.addService("ApiServer", {
      image: {
        dockerfile: "apps/api/Dockerfile",
        context: ".",
      },
      public: {
        ports: [{ listen: "443/https", forward: "3000/http" }],
        ...(dcopDomains.api ? { domain: dcopDomains.api } : {}),
      },
      cpu: "0.5 vCPU",
      memory: "1 GB",
      scaling: {
        min: 1,
        max: 4,
        cpuUtilization: 70,
        memoryUtilization: 70,
      },
      health: {
        path: "/health",
        interval: "30 seconds",
      },
      environment: {
        API_PORT: "3000",
        DATABASE_URL: database.host,
        REDIS_URL: redis.host,
        EVENT_QUEUE_URL: eventQueue.url,
        EVENT_ARCHIVE_BUCKET: eventArchive.name,
      },
      link: [database, redis, eventQueue, eventArchive, internalApiSecret],
    });

    cluster.addService("Worker", {
      image: {
        dockerfile: "apps/worker/Dockerfile",
        context: ".",
      },
      cpu: "0.5 vCPU",
      memory: "1 GB",
      scaling: {
        min: 1,
        max: 2,
        cpuUtilization: 70,
      },
      health: {
        path: "/health",
        port: 8080,
        interval: "30 seconds",
      },
      environment: {
        DATABASE_URL: database.host,
        REDIS_URL: redis.host,
        EVENT_QUEUE_URL: eventQueue.url,
        DEAD_LETTER_QUEUE_URL: deadLetterQueue.url,
        EVENT_ARCHIVE_BUCKET: eventArchive.name,
        WORKER_ENABLE_STUB_TENANT: "false",
      },
      link: [database, redis, eventQueue, deadLetterQueue, eventArchive, internalApiSecret],
    });

    const web = new sst.aws.StaticSite("Web", {
      path: "apps/web",
      build: {
        command: "pnpm build",
        output: "dist",
      },
      ...(dcopDomains.web ? { domain: dcopDomains.web } : {}),
      environment: {
        VITE_API_URL: api.url,
        VITE_WS_URL: api.url.apply((url: string) => url.replace("https://", "wss://")),
      },
    });

    new sst.aws.Cron("DailyScheduleOptimizer", {
      schedule: "cron(0 8 * * ? *)",
      job: {
        handler: "packages/copilot/src/jobs/daily-schedule.handler",
        timeout: "5 minutes",
        link: [database, redis],
      },
    });

    new sst.aws.Cron("HourlyInventoryCheck", {
      schedule: "rate(1 hour)",
      job: {
        handler: "packages/copilot/src/jobs/inventory-check.handler",
        timeout: "2 minutes",
        link: [database, redis],
      },
    });

    new sst.aws.Cron("NightlyArchiveCompact", {
      schedule: "cron(0 10 * * ? *)",
      job: {
        handler: "packages/shared/src/jobs/compact-archive.handler",
        timeout: "10 minutes",
        memory: "1 GB",
        link: [eventArchive],
      },
    });

    return {
      api: api.url,
      web: web.url,
      database: database.host,
      redis: redis.host,
    };
  },
});
