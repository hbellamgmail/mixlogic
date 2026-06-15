import { Navigate, Route, Routes } from "react-router-dom";
import { RequirePermission } from "@/components/require-permission";
import { RequirePlatformAdmin } from "@/components/require-platform-admin";
import { LandingPage } from "@/pages/landing/landing-page";

import { CopilotPage } from "@/pages/copilot/copilot-page";
import { DispatchPage } from "@/pages/dispatch/dispatch-page";
import { TrackingPage } from "@/pages/tracking/tracking-page";
import { OverviewPage } from "@/pages/overview/overview-page";
import { SettingsPage } from "@/pages/settings/settings-page";

/* Operations */
import { PlantOpsPage } from "@/pages/plant-ops/plant-ops-page";
import { PlantDashboardPage } from "@/pages/plant-ops/plant-dashboard-page";

import { DriverSchedulePage } from "@/pages/driver-schedule/driver-schedule-page";

/* Management */
import { OrdersPage } from "@/pages/orders/orders-page";
import { OrderDetailPage } from "@/pages/orders/order-detail-page";
import { ProjectsPage } from "@/pages/projects/projects-page";
import { ProjectDetailPage } from "@/pages/projects/project-detail-page";
import { TicketsPage } from "@/pages/tickets/tickets-page";
import { TicketDetailPage } from "@/pages/tickets/ticket-detail-page";
import { CustomersPage } from "@/pages/customers/customers-page";
import { CustomerDetailPage } from "@/pages/customers/customer-detail-page";

/* Configuration */
import { PlantsPage } from "@/pages/plants/plants-page";
import { FleetPage } from "@/pages/fleet/fleet-page";
import { WorkforcePage } from "@/pages/workforce/workforce-page";
import { MixDesignsPage } from "@/pages/mix-designs/mix-designs-page";
import { MixDetailPage } from "@/pages/mix-designs/mix-detail-page";
import { MaterialsPage } from "@/pages/materials/materials-page";
import { MaterialDetailPage } from "@/pages/materials/material-detail-page";
import { ExtrasPage } from "@/pages/extras/extras-page";
import { AdditivesPage } from "@/pages/additives/additives-page";
import { PricingPage } from "@/pages/pricing/pricing-page";

/* Connectors & Data Flow */
import { ConnectorsPage } from "@/pages/connectors/connectors-page";
import { DataSourcesPage } from "@/pages/data-flow/data-sources-page";
import { DataExportsPage } from "@/pages/data-flow/data-exports-page";
import { PlatformTenantsPage } from "@/pages/platform-tenants/platform-tenants-page";
import { PlatformTenantDetailPage } from "@/pages/platform-tenant-detail/platform-tenant-detail-page";

export function App() {
  return (
    <Routes>
      {/* Public — landing page preview (also served by auth provider on failure) */}
      <Route path="/landing" element={<LandingPage />} />
      {/* Public — always accessible */}
      <Route path="/" element={<OverviewPage />} />
      <Route path="/track/:trackingCode" element={<TrackingPage />} />
      <Route path="/platform" element={<RequirePlatformAdmin><Navigate replace to="/platform/tenants" /></RequirePlatformAdmin>} />
      <Route path="/platform/tenants" element={<RequirePlatformAdmin><PlatformTenantsPage /></RequirePlatformAdmin>} />
      <Route path="/platform/tenants/:tenantId" element={<RequirePlatformAdmin><PlatformTenantDetailPage /></RequirePlatformAdmin>} />

      {/* Operations */}
      <Route path="/dispatch" element={<RequirePermission resource="dispatch" action="read" redirect><DispatchPage /></RequirePermission>} />
      <Route path="/plant-ops" element={<RequirePermission resource="plant_ops" action="read" redirect><PlantOpsPage /></RequirePermission>} />
      <Route path="/plant-ops/:id" element={<RequirePermission resource="plant_ops" action="read" redirect><PlantDashboardPage /></RequirePermission>} />
      <Route path="/scheduling" element={<RequirePermission resource="dispatch" action="write" redirect><DriverSchedulePage /></RequirePermission>} />
      <Route path="/copilot" element={<RequirePermission resource="copilot" action="read" redirect><CopilotPage /></RequirePermission>} />

      {/* Management */}
      <Route path="/orders" element={<RequirePermission resource="orders" action="read" redirect><OrdersPage /></RequirePermission>} />
      <Route path="/orders/:id" element={<RequirePermission resource="orders" action="read" redirect><OrderDetailPage /></RequirePermission>} />
      <Route path="/projects" element={<RequirePermission resource="customers" action="read" redirect><ProjectsPage /></RequirePermission>} />
      <Route path="/projects/:id" element={<RequirePermission resource="customers" action="read" redirect><ProjectDetailPage /></RequirePermission>} />
      <Route path="/tickets" element={<RequirePermission resource="dispatch" action="read" redirect><TicketsPage /></RequirePermission>} />
      <Route path="/tickets/:id" element={<RequirePermission resource="dispatch" action="read" redirect><TicketDetailPage /></RequirePermission>} />
      <Route path="/customers" element={<RequirePermission resource="customers" action="read" redirect><CustomersPage /></RequirePermission>} />
      <Route path="/customers/:id" element={<RequirePermission resource="customers" action="read" redirect><CustomerDetailPage /></RequirePermission>} />

      {/* Configuration */}
      <Route path="/plants" element={<RequirePermission resource="plant_ops" action="read" redirect><PlantsPage /></RequirePermission>} />
      <Route path="/fleet" element={<RequirePermission resource="fleet" action="read" redirect><FleetPage /></RequirePermission>} />
      {/* 'drivers' resource powers Workforce — all workers (drivers, mechanics, yard), not just truck drivers. */}
      <Route path="/workforce" element={<RequirePermission resource="drivers" action="read" redirect><WorkforcePage /></RequirePermission>} />
      <Route path="/mix-designs" element={<RequirePermission resource="mix_designs" action="read" redirect><MixDesignsPage /></RequirePermission>} />
      <Route path="/mix-designs/:id" element={<RequirePermission resource="mix_designs" action="read" redirect><MixDetailPage /></RequirePermission>} />
      <Route path="/materials" element={<RequirePermission resource="materials" action="read" redirect><MaterialsPage /></RequirePermission>} />
      <Route path="/materials/:id" element={<RequirePermission resource="materials" action="read" redirect><MaterialDetailPage /></RequirePermission>} />
      {/* Catalog permission mapping is intentional, not an oversight: extras are commercial
          fees → "pricing" (sales/accounting); additives are batch admixtures → "materials"
          (plant_manager/batch_operator). Each rides an existing resource rather than adding a
          dedicated one. Keep route guard and the matching router procedures in sync per entity. */}
      <Route path="/extras" element={<RequirePermission resource="pricing" action="read" redirect><ExtrasPage /></RequirePermission>} />
      <Route path="/additives" element={<RequirePermission resource="materials" action="read" redirect><AdditivesPage /></RequirePermission>} />
      <Route path="/pricing" element={<RequirePermission resource="pricing" action="read" redirect><PricingPage /></RequirePermission>} />

      {/* Connectors & Data Flow */}
      <Route path="/connectors" element={<RequirePermission resource="settings" action="read" redirect><ConnectorsPage /></RequirePermission>} />
      <Route path="/data-sources" element={<RequirePermission resource="settings" action="read" redirect><DataSourcesPage /></RequirePermission>} />
      <Route path="/data-exports" element={<RequirePermission resource="settings" action="read" redirect><DataExportsPage /></RequirePermission>} />

      {/* Settings */}
      <Route path="/settings" element={<RequirePermission resource="settings" action="read" redirect><SettingsPage /></RequirePermission>} />

      {/* Legacy redirects */}
      <Route path="/products" element={<Navigate replace to="/materials" />} />
      <Route path="/adapters" element={<Navigate replace to="/connectors" />} />
      <Route path="/driver-schedule" element={<Navigate replace to="/scheduling" />} />
      <Route path="/dispatcher" element={<Navigate replace to="/dispatch" />} />
      <Route path="/admin" element={<Navigate replace to="/settings" />} />
      <Route path="/gm" element={<Navigate replace to="/" />} />
      <Route path="/tracking" element={<Navigate replace to="/track/demo-load-4829" />} />
    </Routes>
  );
}
