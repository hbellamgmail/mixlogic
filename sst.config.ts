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
    // VPC — managed NAT Gateway (~$32/mo; switch to "ec2" later to save ~$29/mo)
    const vpc = new sst.aws.Vpc("Vpc", {
      bastion: false,
      nat: "managed",
    });

    // Single-instance RDS Postgres (free tier eligible for 12 months)
    const database = new sst.aws.Postgres("Database", {
      vpc,
      version: "16.13",
    });

    const eventQueue = new sst.aws.Queue("EventQueue", { fifo: true });
    const deadLetterQueue = new sst.aws.Queue("DeadLetterQueue", { fifo: true });
    const eventArchive = new sst.aws.Bucket("EventArchive", {});

    const internalApiSecret = new sst.Secret("InternalApiSecret");

    const cluster = new sst.aws.Cluster("AppCluster", { vpc });

    // API service — public block creates an ALB (~$16/mo)
    const api = cluster.addService("ApiServer", {
      image: {
        dockerfile: "apps/api/Dockerfile",
        context: ".",
      },
      public: {
        ports: [{ listen: "80/http", forward: "3000/http" }],
        ...(dcopDomains.api ? { domain: dcopDomains.api } : {}),
      },
      cpu: "0.25 vCPU",
      memory: "0.5 GB",
      scaling: { min: 1, max: 1 },
      health: {
        path: "/health",
        interval: "30 seconds",
      },
      environment: {
        API_HOST: "0.0.0.0",
        API_PORT: "3000",
        DATABASE_URL: $interpolate`postgresql://${database.username}:${database.password}@${database.host}:${database.port}/${database.database}`,
        EVENT_QUEUE_URL: eventQueue.url,
        DEAD_LETTER_QUEUE_URL: deadLetterQueue.url,
        EVENT_ARCHIVE_BUCKET: eventArchive.name,
      },
      link: [database, eventQueue, deadLetterQueue, eventArchive, internalApiSecret],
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
        VITE_WS_URL: api.url.apply((url: string) => url.replace("http://", "ws://")),
      },
    });

    // TODO: Enable cron jobs when real data is flowing
    // - DailyScheduleOptimizer: cron(0 8 * * ? *) → daily-schedule.handler
    // - HourlyInventoryCheck: rate(1 hour) → inventory-check.handler
    // - NightlyArchiveCompact: cron(0 10 * * ? *) → compact-archive.handler

    return {
      api: api.url,
      web: web.url,
      database: database.host,
    };
  },
});
