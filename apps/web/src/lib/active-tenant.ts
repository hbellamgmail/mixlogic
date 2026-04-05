const STORAGE_KEY = "dcop-active-tenant-map";

let currentActiveTenantId: string | null = null;

type ActiveTenantMap = Record<string, string>;

function readActiveTenantMap(): ActiveTenantMap {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as ActiveTenantMap;
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function writeActiveTenantMap(map: ActiveTenantMap) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

export function getCurrentActiveTenant() {
  return currentActiveTenantId;
}

export function setCurrentActiveTenant(tenantId: string | null) {
  currentActiveTenantId = tenantId;
}

export function clearCurrentActiveTenant() {
  currentActiveTenantId = null;
}

export function getStoredActiveTenant(userId: string): string | null {
  return readActiveTenantMap()[userId] ?? null;
}

export function rememberActiveTenant(userId: string, tenantId: string) {
  const map = readActiveTenantMap();
  map[userId] = tenantId;
  writeActiveTenantMap(map);
  currentActiveTenantId = tenantId;
}
