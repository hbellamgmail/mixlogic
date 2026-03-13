import { Navigate, Route, Routes } from "react-router-dom";

import { CopilotPage } from "@/pages/copilot/copilot-page";
import { DispatchPage } from "@/pages/dispatch/dispatch-page";
import { FleetPage } from "@/pages/fleet/fleet-page";
import { JobsPage } from "@/pages/jobs/jobs-page";
import { OverviewPage } from "@/pages/overview/overview-page";
import { PlantsPage } from "@/pages/plants/plants-page";
import { SettingsPage } from "@/pages/settings/settings-page";
import { TrackingPage } from "@/pages/tracking/tracking-page";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<OverviewPage />} />
      <Route path="/dispatch" element={<DispatchPage />} />
      <Route path="/copilot" element={<CopilotPage />} />
      <Route path="/jobs" element={<JobsPage />} />
      <Route path="/plants" element={<PlantsPage />} />
      <Route path="/fleet" element={<FleetPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/dispatcher" element={<Navigate replace to="/dispatch" />} />
      <Route path="/admin" element={<Navigate replace to="/settings" />} />
      <Route path="/gm" element={<Navigate replace to="/" />} />
      <Route path="/tracking" element={<Navigate replace to="/track/demo-load-4829" />} />
      <Route path="/track/:trackingCode" element={<TrackingPage />} />
    </Routes>
  );
}
