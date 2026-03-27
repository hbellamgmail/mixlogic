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
    // Use public subnets only — avoids $32/mo NAT Gateway cost
    const vpc = new sst.aws.Vpc("Vpc", {
      bastion: false,
      nat: { type: "none" },
    });

    // Single-instance RDS Postgres (free tier eligible for 12 months)
    const database = new sst.aws.Postgres("Database", {
      vpc,
      version: "16.4",
    });

    const eventQueue = new sst.aws.Queue("EventQueue", { fifo: true });
    const deadLetterQueue = new sst.aws.Queue("DeadLetterQueue", { fifo: true });
    const eventArchive = new sst.aws.Bucket("EventArchive", {});

    const internalApiSecret = new sst.Secret("InternalApiSecret");

    const cluster = new sst.aws.Cluster("AppCluster", { vpc });

    // Single API service — handles both API and worker duties for demo
    const api = cluster.addService("ApiServer", {
      image: {
        dockerfile: "apps/api/Dockerfile",
        context: ".",
      },
      public: {
        ports: [{ listen: "443/https", forward: "3000/http" }],
        ...(dcopDomains.api ? { domain: dcopDomains.api } : {}),
      },
      cpu: "0.25 vCPU",
      memory: "0.5 GB",
      scaling: {
        min: 1,
        max: 1,
      },
      health: {
        path: "/health",
        interval: "30 seconds",
      },
      environment: {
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
        VITE_WS_URL: api.url.apply((url: string) => url.replace("https://", "wss://")),
      },
    });

    // Cron jobs — link to database only (no Redis)
    new sst.aws.Cron("DailyScheduleOptimizer", {
      schedule: "cron(0 8 * * ? *)",
      job: {
        handler: "packages/copilot/src/jobs/daily-schedule.handler",
        timeout: "5 minutes",
        link: [database],
      },
    });

    new sst.aws.Cron("HourlyInventoryCheck", {
      schedule: "rate(1 hour)",
      job: {
        handler: "packages/copilot/src/jobs/inventory-check.handler",
        timeout: "2 minutes",
        link: [database],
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
    };
  },
});
