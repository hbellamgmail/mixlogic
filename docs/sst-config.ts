// ================================================================
// sst.config.ts — your entire AWS infrastructure in one file
// ================================================================
// This file lives at the root of your monorepo.
// Run `sst deploy --stage prod` to create everything on AWS.
// Run `sst deploy --stage staging` to create a separate staging env.
// Run `sst dev` for local development with live AWS resources.

/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app(input) {
    return {
      name: "readymix-copilot",
      removal: input?.stage === "prod" ? "retain" : "remove",
      home: "aws",
      providers: {
        aws: { region: "us-east-1" },
      },
    };
  },

  async run() {

    // ============================================================
    // 1. Database: PostgreSQL on RDS
    // ============================================================

    const vpc = new sst.aws.Vpc("Vpc", {
      bastion: true,  // SSH access for DB debugging (optional)
      nat: "managed", // Fargate tasks need NAT to reach internet
    });

    const database = new sst.aws.Postgres("Database", {
      vpc,
      scaling: {
        min: "0.5 ACU",  // Aurora Serverless v2 — pay for what you use
        max: "4 ACU",    // scales up automatically under load
      },
      // In prod, you'd set:
      // databaseName: "readymix",
    });

    // ============================================================
    // 2. Cache: Redis on ElastiCache
    // ============================================================

    const redis = new sst.aws.Redis("Redis", {
      vpc,
      // Starts with cache.t4g.micro (~$15/mo)
      // SST handles security groups and subnet config
    });

    // ============================================================
    // 3. Message Queue: SQS
    // ============================================================

    // Main event queue (business events: ticket changes, batch events)
    const eventQueue = new sst.aws.Queue("EventQueue", {
      fifo: true,  // Guarantees ordering per tenant (MessageGroupId)
    });

    // Dead letter queue (failed events for manual review)
    const deadLetterQueue = new sst.aws.Queue("DeadLetterQueue", {
      fifo: true,
    });

    // ============================================================
    // 4. Object Storage: S3
    // ============================================================

    // Event archive (Parquet files for ML training data)
    const eventArchive = new sst.aws.Bucket("EventArchive", {
      // Lifecycle: move to Glacier after 90 days
    });

    // ============================================================
    // 5. Secrets: store customer API credentials securely
    // ============================================================

    // SST has built-in secret management
    // These are encrypted and injected as env vars into your services
    const dbUrl = new sst.Secret("DatabaseUrl");
    const redisUrl = new sst.Secret("RedisUrl");

    // ============================================================
    // 6. API Server: Fargate service
    // ============================================================

    const apiCluster = new sst.aws.Cluster("ApiCluster", { vpc });

    const api = apiCluster.addService("ApiServer", {
      // Points to your Dockerfile in apps/api
      image: {
        dockerfile: "apps/api/Dockerfile",
        context: ".",  // monorepo root (so it can access /packages)
      },
      public: {
        ports: [
          { listen: "443/https", forward: "3000/http" },  // HTTPS → your app
          { listen: "443/https", forward: "3000/http" },   // WebSocket same port
        ],
        domain: "api.yourapp.com",  // Custom domain with auto SSL
      },
      scaling: {
        min: 1,
        max: 4,      // auto-scale up to 4 instances
        cpuUtilization: 70,
        memoryUtilization: 70,
      },
      cpu: "0.5 vCPU",
      memory: "1 GB",
      health: {
        path: "/health",
        interval: "30 seconds",
      },
      // Environment variables available to your API server code
      environment: {
        DATABASE_URL: database.host,
        REDIS_URL: redis.host,
        EVENT_QUEUE_URL: eventQueue.url,
        EVENT_ARCHIVE_BUCKET: eventArchive.name,
        NODE_ENV: $app.stage === "prod" ? "production" : "development",
      },
      // Link to other SST resources (grants IAM permissions automatically)
      link: [database, redis, eventQueue, eventArchive],
    });

    // ============================================================
    // 7. Worker: Fargate service (adapters + SQS consumer)
    // ============================================================

    const worker = apiCluster.addService("Worker", {
      image: {
        dockerfile: "apps/worker/Dockerfile",
        context: ".",
      },
      // Worker is NOT public — no inbound traffic needed
      // (unless you need webhook endpoints, then add a port)
      scaling: {
        min: 1,
        max: 2,    // scale up when you have many tenants
        cpuUtilization: 70,
      },
      cpu: "0.5 vCPU",
      memory: "1 GB",
      environment: {
        DATABASE_URL: database.host,
        REDIS_URL: redis.host,
        EVENT_QUEUE_URL: eventQueue.url,
        DEAD_LETTER_QUEUE_URL: deadLetterQueue.url,
        EVENT_ARCHIVE_BUCKET: eventArchive.name,
      },
      link: [database, redis, eventQueue, deadLetterQueue, eventArchive],
    });

    // ============================================================
    // 8. Frontend: Static site on CloudFront
    // ============================================================

    const web = new sst.aws.StaticSite("Web", {
      // Points to your Vite app
      path: "apps/web",
      build: {
        command: "npm run build",
        output: "dist",      // Vite's default output directory
      },
      domain: "app.yourapp.com",  // Custom domain with auto SSL
      environment: {
        // These become available as VITE_* env vars in your React code
        VITE_API_URL: api.url,
        VITE_WS_URL: api.url.apply(url => url.replace("https://", "wss://")),
      },
    });

    // ============================================================
    // 9. Scheduled Jobs: cron via EventBridge + Lambda
    // ============================================================

    // Daily schedule optimization (runs at 3 AM ET)
    new sst.aws.Cron("DailyScheduleOptimizer", {
      schedule: "cron(0 8 * * ? *)",  // 8 AM UTC = 3 AM ET
      job: {
        handler: "packages/copilot/src/jobs/daily-schedule.handler",
        timeout: "5 minutes",
        link: [database, redis],
        environment: {
          DATABASE_URL: database.host,
          REDIS_URL: redis.host,
        },
      },
    });

    // Hourly inventory check
    new sst.aws.Cron("HourlyInventoryCheck", {
      schedule: "rate(1 hour)",
      job: {
        handler: "packages/copilot/src/jobs/inventory-check.handler",
        timeout: "2 minutes",
        link: [database, redis],
        environment: {
          DATABASE_URL: database.host,
          REDIS_URL: redis.host,
        },
      },
    });

    // Nightly S3 archival compaction (merge small Parquet files)
    new sst.aws.Cron("NightlyArchiveCompact", {
      schedule: "cron(0 10 * * ? *)",  // 10 AM UTC = 5 AM ET
      job: {
        handler: "packages/shared/src/jobs/compact-archive.handler",
        timeout: "10 minutes",
        memory: "1 GB",
        link: [eventArchive],
      },
    });

    // ============================================================
    // 10. Monitoring: CloudWatch alarms
    // ============================================================

    // You can add CloudWatch alarms through SST or directly in AWS
    // Key alarms to set up:
    // - API server 5xx rate > 1% → critical alert
    // - SQS dead letter queue depth > 0 → warning alert
    // - RDS CPU > 80% → warning alert
    // - Redis memory > 80% → warning alert
    // - Fargate task count = 0 (service crashed) → critical alert

    // ============================================================
    // Output: what you get after deploy
    // ============================================================

    return {
      api: api.url,           // https://api.yourapp.com
      web: web.url,           // https://app.yourapp.com
      database: database.host,
      redis: redis.host,
    };
  },
});


// ================================================================
// What this gives you:
// ================================================================
//
// `sst dev`
//   → Starts local dev with live AWS resources (real RDS, real Redis)
//   → Live reload on code changes
//   → Best DX for development
//
// `sst deploy --stage staging`
//   → Creates a COMPLETE separate environment: staging DB, staging Redis,
//     staging Fargate tasks, staging S3 bucket, staging domain
//   → Isolated from production
//   → Costs another ~$120/mo
//
// `sst deploy --stage prod`
//   → Updates production in-place (rolling update, zero downtime)
//
// `sst remove --stage staging`
//   → Tears down the entire staging environment
//   → Stops all costs immediately
//
// What SST handles that you don't have to think about:
//   - VPC, subnets, security groups, NAT gateway
//   - IAM roles and permissions (Fargate → RDS, Fargate → SQS, etc.)
//   - SSL certificates for your domains
//   - CloudFront distribution for static site
//   - Container image build and push to ECR
//   - ECS task definitions, service configs, load balancer
//   - Auto-scaling policies
//
// What you still manage manually (for now):
//   - DNS records (point your domain to the CloudFront/ALB endpoints)
//   - CloudWatch alarm configuration (can add in SST later)
//   - Secrets in AWS Secrets Manager (for customer API keys)
