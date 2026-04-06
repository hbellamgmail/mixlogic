import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  Building2,
  ChevronRight,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  Sun,
  Users,
  ScrollText,
  LogOut,
} from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DevUserSwitcher } from "@/components/dev-user-switcher";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

interface PlatformShellProps {
  children: ReactNode;
}

interface PlatformNavItem {
  label: string;
  to?: string;
  icon: typeof LayoutDashboard;
  disabled?: boolean;
  badge?: string;
}

const platformNavItems: PlatformNavItem[] = [
  { label: "Tenants", to: "/platform/tenants", icon: Building2 },
  { label: "Users", icon: Users, disabled: true, badge: "Soon" },
  { label: "Audit", icon: ScrollText, disabled: true, badge: "Soon" },
];

const SIDEBAR_KEY = "dcop-platform-sidebar";

function getInitialCollapsed() {
  return localStorage.getItem(SIDEBAR_KEY) === "true";
}

function PlatformSidebarItem({
  item,
  collapsed,
  onSelect,
}: {
  item: PlatformNavItem;
  collapsed: boolean;
  onSelect?: () => void;
}) {
  if (item.disabled || !item.to) {
    return (
      <div
        className={cn(
          "flex items-center rounded-md text-muted-foreground",
          collapsed ? "justify-center p-2" : "gap-3 px-3 py-2",
        )}
        title={collapsed ? item.label : undefined}
      >
        <item.icon className="h-4 w-4 shrink-0" />
        {!collapsed && (
          <>
            <span className="text-sm font-medium">{item.label}</span>
            {item.badge && <Badge variant="secondary" className="ml-auto text-xs">{item.badge}</Badge>}
          </>
        )}
      </div>
    );
  }

  return (
    <NavLink end to={item.to} onClick={onSelect}>
      {({ isActive }) => (
        <span
          className={cn(
            "flex items-center rounded-md transition-colors",
            collapsed ? "justify-center p-2" : "gap-3 px-3 py-2",
            isActive
              ? "bg-secondary text-foreground"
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

function UserDisplay({ collapsed }: { collapsed: boolean }) {
  const { user, logout } = useAuth();
  const name = user?.name ?? "Platform User";
  const initials = name.split(" ").map((word) => word[0]).join("").slice(0, 2).toUpperCase();

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-1 py-2">
        <div title={`${name} (Platform Admin)`}>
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
        <p className="truncate text-xs text-muted-foreground">Platform Admin</p>
      </div>
      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={logout} title="Sign out">
        <LogOut className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

export function PlatformShell({ children }: PlatformShellProps) {
  const location = useLocation();
  const { theme, toggle } = useTheme();
  const { membership } = useAuth();
  const [collapsed, setCollapsed] = useState(getInitialCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  const breadcrumbLabel = useMemo(() => {
    if (location.pathname.startsWith("/platform/tenants/")) {
      return "Tenant Detail";
    }

    return "Tenants";
  }, [location.pathname]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((current) => {
      localStorage.setItem(SIDEBAR_KEY, String(!current));
      return !current;
    });
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-shell flex bg-background text-foreground">
      <aside
        className={cn(
          "hidden flex-col border-r bg-card transition-[width] duration-200 lg:flex",
          collapsed ? "w-14" : "app-sidebar",
        )}
      >
        <div className={cn("flex h-14 items-center", collapsed ? "justify-center px-2" : "gap-2.5 px-5")}>
          <img src="/dispatchiq-logo.png" alt="DispatchIQ" className="h-7 w-7 shrink-0 rounded-md" />
          {!collapsed && (
            <Link className="text-sm font-semibold tracking-tight" to="/platform/tenants">
              Platform Admin
            </Link>
          )}
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-4">
          <div>
            {!collapsed && (
              <p className="mb-1 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Control Plane
              </p>
            )}
            <div className="space-y-0.5">
              {platformNavItems.map((item) => (
                <PlatformSidebarItem key={item.label} item={item} collapsed={collapsed} />
              ))}
            </div>
          </div>
        </nav>

        <div className="space-y-2 border-t px-2 py-3">
          {!collapsed && membership && (
            <Button asChild variant="outline" size="sm" className="w-full justify-start">
              <Link to="/">Back to App</Link>
            </Button>
          )}
          {import.meta.env.DEV ? (
            <DevUserSwitcher collapsed={collapsed} />
          ) : (
            <UserDisplay collapsed={collapsed} />
          )}
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="app-topbar flex items-center gap-3 border-b bg-background px-4 md:px-6 lg:px-10 xl:px-12">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8 lg:hidden">
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent className="max-w-sm">
              <div className="flex h-full flex-col">
                <div className="flex h-14 items-center gap-2.5 px-5">
                  <img src="/dispatchiq-logo.png" alt="DispatchIQ" className="h-7 w-7 rounded-md" />
                  <span className="text-sm font-semibold tracking-tight">Platform Admin</span>
                </div>
                <nav className="flex-1 space-y-4 px-3 py-4">
                  <div className="space-y-0.5">
                    {platformNavItems.map((item) => (
                      <PlatformSidebarItem
                        key={item.label}
                        item={item}
                        collapsed={false}
                        onSelect={() => setMobileOpen(false)}
                      />
                    ))}
                  </div>
                </nav>
                {membership && (
                  <div className="border-t px-3 py-3">
                    <Button asChild variant="outline" size="sm" className="w-full justify-start">
                      <Link to="/">Back to App</Link>
                    </Button>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>

          <Button
            onClick={toggleCollapsed}
            size="icon"
            variant="ghost"
            className="hidden h-8 w-8 lg:inline-flex"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </Button>

          <div className="hidden items-center gap-1.5 text-sm text-muted-foreground lg:flex">
            <Link to="/platform/tenants" className="hover:text-foreground transition-colors">
              Platform Admin
            </Link>
            <ChevronRight className="h-3 w-3" />
            <span className="font-medium text-foreground">{breadcrumbLabel}</span>
          </div>

          <div className="flex-1" />

          <div className="relative w-full max-w-xs sm:max-w-sm lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-8 pl-9 pr-12 text-sm" placeholder="Search tenants..." readOnly value="" />
          </div>

          <div className="flex items-center gap-1">
            <Button onClick={toggle} size="icon" variant="ghost" className="h-8 w-8">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button size="icon" variant="ghost" className="relative h-8 w-8">
              <Bell className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <main className="flex-1 overflow-auto px-4 py-6 md:px-6 lg:px-10 xl:px-12">
          <div className="space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
