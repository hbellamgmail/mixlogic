import "dotenv/config";

import { closeDatabaseClients, createDatabaseClients } from "../client";
import { seedDemoTenant } from "../seed";

async function main() {
  const clients = createDatabaseClients();

  try {
    const summary = await seedDemoTenant(clients, new Date());
    console.log(`Seeded tenant ${summary.tenantId}: ${summary.tickets} ticket(s), ${summary.trucks} truck(s), ${summary.plants} plant(s), ${summary.suggestions} suggestion(s).`);
  } finally {
    await closeDatabaseClients(clients);
  }
}

await main();
