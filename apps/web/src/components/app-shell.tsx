import { type ReactNode, useCallback, useEffect, useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import {
  Bell,
  Blocks,
  Bot,
  Building2,
  ArrowDownToLine,
  ArrowUpFromLine,
  Cable,
  CalendarClock,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Factory,
  BadgeDollarSign,
  Beaker,
  FlaskConical,
  Gauge,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Truck,
  LogOut,
  UserCog,
} from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";

import type { Resource, Action } from "@dcop/types";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { DevUserSwitcher } from "@/components/dev-user-switcher";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Navigation definitions                                            */
/* ------------------------------------------------------------------ */

interface NavDef {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  /** If set, nav item is hidden when user lacks this permission. */
  permission?: { resource: Resource; action: Action };
}

interface NavGroup {
  title: string;
  items: NavDef[];
}

const navGroups: NavGroup[] = [
  {
    title: "Operations",
    items: [
      { label: "Overview", to: "/", icon: LayoutDashboard },
      { label: "Dispatch", to: "/dispatch", icon: Gauge, permission: { resource: "dispatch", action: "read" } },
      { label: "Plant Ops", to: "/plant-ops", icon: Factory, permission: { resource: "plant_ops", action: "read" } },
      { label: "Scheduling", to: "/scheduling", icon: CalendarClock, permission: { resource: "dispatch", action: "write" } },
      { label: "Copilot", to: "/copilot", icon: Bot, permission: { resource: "copilot", action: "read" } },
    ],
  },
  {
    title: "Management",
    items: [
      { label: "Customers", to: "/customers", icon: Building2, permission: { resource: "customers", action: "read" } },
      { label: "Projects", to: "/projects", icon: ClipboardList, permission: { resource: "customers", action: "read" } },
      { label: "Orders", to: "/orders", icon: Package, permission: { resource: "orders", action: "read" } },
      { label: "Tickets", to: "/tickets", icon: Receipt, permission: { resource: "dispatch", action: "read" } },
    ],
  },
  {
    title: "Configuration",
    items: [
      { label: "Plants", to: "/plants", icon: Factory, permission: { resource: "plant_ops", action: "read" } },
      { label: "Fleet", to: "/fleet", icon: Truck, permission: { resource: "fleet", action: "read" } },
      { label: "Workforce", to: "/workforce", icon: UserCog, permission: { resource: "drivers", action: "read" } },
      { label: "Connectors", to: "/connectors", icon: Cable, permission: { resource: "settings", action: "read" } },
    ],
  },
  {
    title: "Products",
    items: [
      { label: "Mixes", to: "/mix-designs", icon: FlaskConical, permission: { resource: "mix_designs", action: "read" } },
      { label: "Materials", to: "/materials", icon: Blocks, permission: { resource: "materials", action: "read" } },
      { label: "Extras", to: "/extras", icon: CircleDollarSign, permission: { resource: "pricing", action: "read" } },
      { label: "Additives", to: "/additives", icon: Beaker, permission: { resource: "materials", action: "read" } },
      { label: "Pricing", to: "/pricing", icon: BadgeDollarSign, permission: { resource: "pricing", action: "read" } },
    ],
  },
  {
    title: "Data Flow",
    items: [
      { label: "Data Sources", to: "/data-sources", icon: ArrowDownToLine, permission: { resource: "settings", action: "read" } },
      { label: "Data Exports", to: "/data-exports", icon: ArrowUpFromLine, permission: { resource: "settings", action: "read" } },
    ],
  },
];

const bottomNav: NavDef[] = [
  { label: "Settings", to: "/settings", icon: Settings, permission: { resource: "settings", action: "read" } },
];

/* ------------------------------------------------------------------ */
/*  Route → breadcrumb label mapping                                   */
/* ------------------------------------------------------------------ */

const routeLabels: Record<string, string> = {
  "/": "Overview",
  "/dispatch": "Dispatch",
  "/plant-ops": "Plant Ops",

  "/scheduling": "Scheduling",
  "/orders": "Orders",
  "/projects": "Projects",
  "/tickets": "Tickets",
  "/customers": "Customers",
  "/plants": "Plants",
  "/fleet": "Fleet",
  "/workforce": "Workforce",
  "/mix-designs": "Mixes",
  "/materials": "Materials",
  "/extras": "Extras",
  "/additives": "Additives",
  "/pricing": "Pricing",
  "/connectors": "Connectors",
  "/data-sources": "Data Sources",
  "/data-exports": "Data Exports",
  "/copilot": "Copilot",
  "/settings": "Settings",
};

/* ------------------------------------------------------------------ */
/*  Sidebar collapse persistence                                       */
/* ------------------------------------------------------------------ */

const SIDEBAR_KEY = "dcop-sidebar";

function getInitialCollapsed(): boolean {
  return localStorage.getItem(SIDEBAR_KEY) === "true";
}

/* ------------------------------------------------------------------ */
/*  Shared sidebar link                                                */
/* ------------------------------------------------------------------ */

function SidebarLink({ item, collapsed }: { item: NavDef; collapsed: boolean }) {
  return (
    <NavLink end={item.to === "/"} to={item.to}>
      {({ isActive }) => (
        <span
          className={cn(
            "flex items-center rounded-md transition-colors",
            collapsed ? "justify-center p-2" : "gap-3 px-3 py-2",
            isActive
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
          )}
          title={collapsed ? item.label : undefined}
        >
          <item.icon className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="text-sm font-medium">{item.label}</span>}
        </span>
      )}
    </NavLink>
  );
}

/* ------------------------------------------------------------------ */
/*  Mobile sidebar link (always expanded, closes sheet)                */
/* ------------------------------------------------------------------ */

function MobileSidebarLink({ item, onClose }: { item: NavDef; onClose: () => void }) {
  return (
    <NavLink end={item.to === "/"} to={item.to} onClick={onClose}>
      {({ isActive }) => (
        <span
          className={cn(
            "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
            isActive
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
          )}
        >
          <item.icon className="h-4 w-4" />
          <span>{item.label}</span>
        </span>
      )}
    </NavLink>
  );
}

/* ------------------------------------------------------------------ */
/*  AppShell                                                           */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  Production user display (non-interactive)                          */
/* ------------------------------------------------------------------ */

function UserDisplay({ collapsed }: { collapsed: boolean }) {
  const { user, session, logout } = useAuth();
  const name = user?.name ?? "User";
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const roleName = session?.roles[0]?.name ?? "Member";

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-1 py-2">
        <div title={`${name} (${roleName})`}>
          <Avatar className="h-7 w-7">
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
        </div>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={logout} title="Sign out">
          <LogOut className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 px-3 py-2">
      <Avatar className="h-7 w-7">
        <AvatarFallback className="text-xs">{initials}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-[11px] text-muted-foreground">{roleName}</p>
      </div>
      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={logout} title="Sign out">
        <LogOut className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  AppShell                                                           */
/* ------------------------------------------------------------------ */

interface AppShellProps {
  children: ReactNode;
  /** When true, main area has no padding and overflow-hidden (for full-bleed pages like dispatch). */
  flush?: boolean;
}

export function AppShell({ children, flush }: AppShellProps) {
  const { theme, toggle } = useTheme();
  const { can, user } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(getInitialCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  const resolvedBottomNav = user?.platformRole === "platform_admin"
    ? [...bottomNav, { label: "Platform Admin", to: "/platform/tenants", icon: ShieldCheck }]
    : bottomNav;

  // Filter nav items by permission
  const filteredNavGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.permission || can(item.permission.resource, item.permission.action),
      ),
    }))
    .filter((group) => group.items.length > 0);

  const filteredBottomNav = resolvedBottomNav.filter(
    (item) => !item.permission || can(item.permission.resource, item.permission.action),
  );

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      localStorage.setItem(SIDEBAR_KEY, String(!c));
      return !c;
    });
  }, []);

  // Close mobile nav on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Build breadcrumb: for child routes like /plant-ops/:id, show parent as link
  const isPlantDashboard = location.pathname.startsWith("/plant-ops/") && location.pathname !== "/plant-ops";
  const isCustomerDetail = location.pathname.startsWith("/customers/") && location.pathname !== "/customers";
  const isProjectDetail = location.pathname.startsWith("/projects/") && location.pathname !== "/projects";

  let pageLabel = routeLabels[location.pathname] ?? "Page";
  let parentLabel: string | null = null;
  let parentTo: string | null = null;

  if (isPlantDashboard) {
    pageLabel = "Plant Dashboard";
    parentLabel = "Plant Ops";
    parentTo = "/plant-ops";
  } else if (isCustomerDetail) {
    pageLabel = "Customer";
    parentLabel = "Customers";
    parentTo = "/customers";
  } else if (isProjectDetail) {
    pageLabel = "Project";
    parentLabel = "Projects";
    parentTo = "/projects";
  }
  const notificationCount = 0; // TODO: wire to a real notifications source (no backend yet)

  return (
    <div className="app-shell flex bg-background text-foreground">
      {/* ── Desktop sidebar ── */}
      <aside
        className={cn(
          "hidden flex-col border-r bg-card transition-[width] duration-200 lg:flex",
          collapsed ? "w-14" : "app-sidebar",
        )}
      >
        {/* Logo */}
        <div className={cn("flex h-14 items-center", collapsed ? "justify-center px-2" : "gap-2.5 px-5")}>
          <BrandMark className="h-7 w-7 shrink-0" />
          {!collapsed && (
            <Link className="text-sm font-semibold tracking-tight" to="/">
              DispatchIQ
            </Link>
          )}
        </div>

        {/* Nav groups */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-4">
          {filteredNavGroups.map((group) => (
            <div key={group.title}>
              {!collapsed && (
                <p className="mb-1 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  {group.title}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <SidebarLink key={item.to} item={item} collapsed={collapsed} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom */}
        <div className="space-y-0.5 border-t px-2 py-3">
          {filteredBottomNav.map((item) => (
            <SidebarLink key={item.to} item={item} collapsed={collapsed} />
          ))}
          {import.meta.env.DEV ? (
            <DevUserSwitcher collapsed={collapsed} />
          ) : (
            <UserDisplay collapsed={collapsed} />
          )}
        </div>
      </aside>

      {/* ── Main area ── */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="app-topbar flex items-center gap-3 border-b bg-background px-4 md:px-6 lg:px-10 xl:px-12">
          {/* Mobile hamburger */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8 lg:hidden">
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent className="max-w-sm">
              <div className="flex h-full flex-col">
                <div className="flex h-14 items-center gap-2.5 px-5">
                  <BrandMark className="h-7 w-7" />
                  <span className="text-sm font-semibold tracking-tight">DispatchIQ</span>
                </div>
                <nav className="flex-1 space-y-4 px-3 py-4">
                  {filteredNavGroups.map((group) => (
                    <div key={group.title}>
                      <p className="mb-1 px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        {group.title}
                      </p>
                      <div className="space-y-0.5">
                        {group.items.map((item) => (
                          <MobileSidebarLink key={item.to} item={item} onClose={() => setMobileOpen(false)} />
                        ))}
                      </div>
                    </div>
                  ))}
                </nav>
                <div className="border-t px-3 py-3">
                  {filteredBottomNav.map((item) => (
                    <MobileSidebarLink key={item.to} item={item} onClose={() => setMobileOpen(false)} />
                  ))}
                </div>
              </div>
            </SheetContent>
          </Sheet>

          {/* Collapse toggle (desktop) */}
          <Button
            onClick={toggleCollapsed}
            size="icon"
            variant="ghost"
            className="hidden h-8 w-8 lg:inline-flex"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </Button>

          {/* Breadcrumb */}
          <div className="hidden items-center gap-1.5 text-sm text-muted-foreground lg:flex">
            <Link to="/" className="hover:text-foreground transition-colors">DispatchIQ</Link>
            <ChevronRight className="h-3 w-3" />
            {parentLabel && parentTo ? (
              <>
                <Link to={parentTo} className="hover:text-foreground transition-colors">{parentLabel}</Link>
                <ChevronRight className="h-3 w-3" />
              </>
            ) : null}
            <span className="font-medium text-foreground">{pageLabel}</span>
          </div>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Search */}
          <div className="relative w-full max-w-xs sm:max-w-sm lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-8 pl-9 pr-12 text-sm"
              placeholder="Search..."
              readOnly
              value=""
            />
            <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
              ⌘K
            </kbd>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1">
            <Button onClick={toggle} size="icon" variant="ghost" className="h-8 w-8">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button size="icon" variant="ghost" className="relative h-8 w-8">
              <Bell className="h-4 w-4" />
              {notificationCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-[10px] font-medium text-danger-foreground">
                  {notificationCount}
                </span>
              )}
            </Button>
          </div>
        </header>

        {/* Page content */}
        <main className={cn("flex-1", flush ? "overflow-hidden" : "overflow-auto px-4 py-6 md:px-6 lg:px-10 xl:px-12")}>
          {children}
        </main>
      </div>
    </div>
  );
}
