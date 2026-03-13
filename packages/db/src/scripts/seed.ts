import "dotenv/config";

import { createDemoDispatchScenario, defaultRulesEngine } from "@dcop/copilot";

import { closeDatabaseClients, createDatabaseClients, requireDatabase, type DatabaseClients } from "../client";
import { copilotSuggestions, plants, tenants, tickets, trucks } from "../schema";

const DEMO_TENANT_TIMEZONE = "America/Chicago";

async function seedDemoTenant(clients: DatabaseClients, now = new Date()) {
  const db = requireDatabase(clients);
  const scenario = createDemoDispatchScenario(now);
  const suggestions = defaultRulesEngine.evaluate(scenario);

  await db.delete(copilotSuggestions);
  await db.delete(tickets);
  await db.delete(trucks);
  await db.delete(plants);
  await db.delete(tenants);

  await db.insert(tenants).values({
    id: scenario.tenantId,
    slug: scenario.tenantId,
    name: "Dcop Demo Tenant",
    timezone: DEMO_TENANT_TIMEZONE,
  });

  await db.insert(plants).values(
    scenario.plants.map((plant) => ({
      id: plant.id,
      tenantId: plant.tenantId,
      externalId: plant.externalId,
      name: plant.name,
      lat: plant.lat,
      lng: plant.lng,
      status: plant.status,
      cementSiloPct: plant.cementSiloPct,
      aggBinLevels: plant.aggBinLevels,
      batchQueueCount: plant.batchQueueCount,
      currentBatchTicketId: plant.currentBatchTicketId,
      avgBatchCycleMin: plant.avgBatchCycleMin,
      trucksOnYard: plant.trucksOnYard,
      lastUpdate: plant.lastUpdate,
    })),
  );

  await db.insert(trucks).values(
    scenario.trucks.map((truck) => ({
      id: truck.id,
      tenantId: truck.tenantId,
      externalId: truck.externalId,
      name: truck.name,
      lat: truck.lat,
      lng: truck.lng,
      speed: truck.speed,
      heading: truck.heading,
      status: truck.status,
      currentTicketId: truck.currentTicketId,
      drumLoadedYd: truck.drumLoadedYd,
      drumTimeMin: truck.drumTimeMin,
      driverId: truck.driverId,
      driverHoursRemaining: truck.driverHoursRemaining,
      homePlantId: truck.homePlantId,
      lastGpsUpdate: truck.lastGpsUpdate,
      lastDispatchUpdate: truck.lastDispatchUpdate,
    })),
  );

  await db.insert(tickets).values(
    scenario.tickets.map((ticket) => ({
      id: ticket.id,
      tenantId: ticket.tenantId,
      externalId: ticket.externalId,
      orderId: ticket.orderId,
      customerId: ticket.customerId,
      plantId: ticket.plantId,
      truckId: ticket.truckId,
      mixId: ticket.mixId,
      quantityYd: ticket.quantityYd,
      status: ticket.status,
      scheduledTime: ticket.scheduledTime,
      batchStartTime: ticket.batchStartTime,
      batchEndTime: ticket.batchEndTime,
      departPlantTime: ticket.departPlantTime,
      arriveAtSiteTime: ticket.arriveAtSiteTime,
      startPourTime: ticket.startPourTime,
      endPourTime: ticket.endPourTime,
      departSiteTime: ticket.departSiteTime,
      returnPlantTime: ticket.returnPlantTime,
      actualWeights: ticket.actualWeights,
      waterAdded: ticket.waterAdded,
      slump: ticket.slump,
      createdBy: ticket.createdBy,
      copilotReasoning: ticket.copilotReasoning,
      copilotConfidence: ticket.copilotConfidence,
      dispatcherOverride: ticket.dispatcherOverride,
      overrideDetails: ticket.overrideDetails,
      predictedEtaToSite: ticket.predictedEtaToSite,
      predictedDrumTime: ticket.predictedDrumTime,
      predictedWaitAtSite: ticket.predictedWaitAtSite,
      predictedRoundTrip: ticket.predictedRoundTrip,
    })),
  );

  await db.insert(copilotSuggestions).values(
    suggestions.map((suggestion) => ({
      id: suggestion.id,
      tenantId: suggestion.tenantId,
      timestamp: suggestion.timestamp,
      type: suggestion.type,
      severity: suggestion.severity,
      title: suggestion.title,
      description: suggestion.description,
      reasoning: suggestion.reasoning,
      confidence: suggestion.confidence,
      suggestedAction: suggestion.suggestedAction,
      relatedEntities: suggestion.relatedEntities,
      dispatcherResponse: suggestion.dispatcherResponse,
      dispatcherModification: suggestion.dispatcherModification,
      respondedAt: suggestion.respondedAt,
    })),
  );

  return {
    tenantId: scenario.tenantId,
    tickets: scenario.tickets.length,
    trucks: scenario.trucks.length,
    plants: scenario.plants.length,
    suggestions: suggestions.length,
  };
}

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
