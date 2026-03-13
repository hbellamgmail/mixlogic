export const appMetadata = {
  name: "dcop",
  displayName: "Dcop",
  wsPath: "/ws",
} as const;

export const defaultPorts = {
  api: 3000,
} as const;

export const roleRoutes = {
  dispatcher: "/dispatcher",
  admin: "/admin",
  gm: "/gm",
} as const;
