import { Navigate, Route, Routes } from "react-router-dom";

import { CopilotPage } from "@/pages/copilot/copilot-page";
import { DispatchPage } from "@/pages/dispatch/dispatch-page";
import { TrackingPage } from "@/pages/tracking/tracking-page";
import { OverviewPage } from "@/pages/overview/overview-page";
import { SettingsPage } from "@/pages/settings/settings-page";

/* Operations */
import { PlantOpsPage } from "@/pages/plant-ops/plant-ops-page";
import { PlantDashboardPage } from "@/pages/plant-ops/plant-dashboard-page";

import { DriverSchedulePage } from "@/pages/driver-schedule/driver-schedule-page";
import { DispatchBoardPage } from "@/pages/dispatch-board/dispatch-board-page";

/* Management */
import { OrdersPage } from "@/pages/orders/orders-page";
import { OrderDetailPage } from "@/pages/orders/order-detail-page";
import { JobsPage } from "@/pages/jobs/jobs-page";
import { JobDetailPage } from "@/pages/jobs/job-detail-page";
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
import { ProductsPage } from "@/pages/products/products-page";
import { ExtrasPage } from "@/pages/extras/extras-page";
import { AdditivesPage } from "@/pages/additives/additives-page";
import { PricingPage } from "@/pages/pricing/pricing-page";

/* Connectors & Data Flow */
import { ConnectorsPage } from "@/pages/connectors/connectors-page";
import { DataSourcesPage } from "@/pages/data-flow/data-sources-page";
import { DataExportsPage } from "@/pages/data-flow/data-exports-page";

export function App() {
  return (
    <Routes>
      {/* Operations */}
      <Route path="/" element={<OverviewPage />} />
      <Route path="/dispatch" element={<DispatchPage />} />
      <Route path="/dispatch-board" element={<DispatchBoardPage />} />
      <Route path="/plant-ops" element={<PlantOpsPage />} />
      <Route path="/plant-ops/:id" element={<PlantDashboardPage />} />

      <Route path="/driver-schedule" element={<DriverSchedulePage />} />

      {/* Management */}
      <Route path="/orders" element={<OrdersPage />} />
      <Route path="/orders/:id" element={<OrderDetailPage />} />
      <Route path="/jobs" element={<JobsPage />} />
      <Route path="/jobs/:id" element={<JobDetailPage />} />
      <Route path="/tickets" element={<TicketsPage />} />
      <Route path="/tickets/:id" element={<TicketDetailPage />} />
      <Route path="/customers" element={<CustomersPage />} />
      <Route path="/customers/:id" element={<CustomerDetailPage />} />

      {/* Configuration */}
      <Route path="/plants" element={<PlantsPage />} />
      <Route path="/fleet" element={<FleetPage />} />
      <Route path="/workforce" element={<WorkforcePage />} />
      <Route path="/mix-designs" element={<MixDesignsPage />} />
      <Route path="/mix-designs/:id" element={<MixDetailPage />} />
      <Route path="/materials" element={<MaterialsPage />} />
      <Route path="/materials/:id" element={<MaterialDetailPage />} />
      <Route path="/products" element={<Navigate replace to="/materials" />} />
      <Route path="/extras" element={<ExtrasPage />} />
      <Route path="/additives" element={<AdditivesPage />} />
      <Route path="/pricing" element={<PricingPage />} />

      {/* Connectors & Data Flow */}
      <Route path="/connectors" element={<ConnectorsPage />} />
      <Route path="/data-sources" element={<DataSourcesPage />} />
      <Route path="/data-exports" element={<DataExportsPage />} />
      <Route path="/adapters" element={<Navigate replace to="/connectors" />} />

      {/* Intelligence */}
      <Route path="/copilot" element={<CopilotPage />} />

      {/* Settings */}
      <Route path="/settings" element={<SettingsPage />} />

      {/* Tracking (public) */}
      <Route path="/track/:trackingCode" element={<TrackingPage />} />

      {/* Legacy redirects */}
      <Route path="/dispatcher" element={<Navigate replace to="/dispatch" />} />
      <Route path="/admin" element={<Navigate replace to="/settings" />} />
      <Route path="/gm" element={<Navigate replace to="/" />} />
      <Route path="/tracking" element={<Navigate replace to="/track/demo-load-4829" />} />
    </Routes>
  );
}
