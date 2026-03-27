import { useRegisterSW } from "virtual:pwa-register/react";

/**
 * Shows a toast-style prompt when a new version of the app is available.
 * The service worker auto-updates on reload, but this nudges the user
 * if they've been on the same tab for a while.
 */
export function PwaReloadPrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      // Check for updates every 30 minutes
      if (registration) {
        setInterval(() => registration.update(), 30 * 60 * 1000);
      }
    },
  });

  if (!needRefresh) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-lg border bg-card px-4 py-3 shadow-lg">
      <span className="text-sm">New version available.</span>
      <button
        className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
        onClick={() => updateServiceWorker(true)}
      >
        Reload
      </button>
    </div>
  );
}
