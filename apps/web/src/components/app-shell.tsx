import type { ReactNode } from "react";
import {
  Bell,
  Bot,
  Building2,
  ClipboardList,
  Factory,
  Gauge,
  LayoutDashboard,
  Search,
  Settings,
  Truck,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { ScenarioId } from "@/mocks/workspace";

type AppNavKey = "overview" | "dispatch" | "jobs" | "plants" | "fleet" | "copilot" | "settings";

interface AppShellProps {
  activeNav: AppNavKey;
  children: ReactNode;
  dateLabel: string;
  description: string;
  environmentLabel: string;
  onScenarioChange: (scenario: ScenarioId) => void;
  pageActions?: ReactNode;
  pendingApprovals: number;
  scenario: ScenarioId;
  scenarioOptions: Array<{ id: ScenarioId; label: string }>;
  tenantName: string;
  title: string;
  workspaceName: string;
}

const navItems: Array<{
  key: AppNavKey;
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
}> = [
  { key: "overview", label: "Overview", to: "/", icon: LayoutDashboard },
  { key: "dispatch", label: "Dispatch", to: "/dispatch", icon: Gauge },
  { key: "jobs", label: "Jobs", to: "/jobs", icon: ClipboardList },
  { key: "plants", label: "Plants", to: "/plants", icon: Factory },
  { key: "fleet", label: "Fleet", to: "/fleet", icon: Truck },
  { key: "copilot", label: "Copilot", to: "/copilot", icon: Bot },
  { key: "settings", label: "Settings", to: "/settings", icon: Settings },
];

function NavItem({
  active,
  icon: Icon,
  label,
}: {
  active: boolean;
  icon: typeof LayoutDashboard;
  label: string;
}) {
  return (
    <span
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="h-4 w-4" />
      <span>{label}</span>
    </span>
  );
}

export function AppShell({
  activeNav,
  children,
  dateLabel,
  description,
  environmentLabel,
  onScenarioChange,
  pageActions,
  pendingApprovals,
  scenario,
  scenarioOptions,
  tenantName,
  title,
  workspaceName,
}: AppShellProps) {
  return (
    <div className="app-shell bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-[1800px]">
        <aside className="app-sidebar hidden border-r bg-card/80 px-5 py-6 lg:flex lg:flex-col">
          <Link className="flex items-center gap-3" to="/">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-lg font-semibold">Dcop</p>
              <p className="text-sm text-muted-foreground">AI dispatch SaaS</p>
            </div>
          </Link>

          <div className="mt-8 rounded-xl border bg-accent/60 p-4">
            <p className="text-xs font-medium uppercase tracking-eyebrow text-accent-foreground">Workspace</p>
            <p className="mt-3 text-sm font-medium text-foreground">{workspaceName}</p>
            <p className="mt-1 text-sm text-muted-foreground">{tenantName}</p>
          </div>

          <nav className="mt-8 space-y-1">
            {navItems.map((item) => (
              <NavLink key={item.key} end={item.to === "/"} to={item.to}>
                {({ isActive }) => <NavItem active={isActive || activeNav === item.key} icon={item.icon} label={item.label} />}
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto rounded-xl border bg-muted/40 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">Copilot review</p>
                <p className="text-sm text-muted-foreground">Pending decisions for the current scenario.</p>
              </div>
              <Badge variant={pendingApprovals > 0 ? "warning" : "success"}>{pendingApprovals}</Badge>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="app-topbar sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
            <div className="flex h-full flex-col gap-3 px-4 py-4 lg:px-8">
              <div className="flex flex-wrap items-center gap-3">
                <Button className="gap-2" size="sm" variant="outline">
                  <Building2 className="h-4 w-4" />
                  <span>{tenantName}</span>
                </Button>

                <div className="relative min-w-[260px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search jobs, tickets, customers" readOnly value="" />
                </div>

                <Badge variant="info">{environmentLabel}</Badge>
                <Badge variant={pendingApprovals > 0 ? "warning" : "success"}>
                  {pendingApprovals > 0 ? `${pendingApprovals} approvals` : "No approvals waiting"}
                </Badge>

                <div className="ml-auto flex items-center gap-2">
                  <Button size="icon" variant="ghost">
                    <Bell className="h-4 w-4" />
                  </Button>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button className="gap-3 px-2" variant="ghost">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback>DW</AvatarFallback>
                        </Avatar>
                        <span className="hidden text-left sm:block">
                          <span className="block text-sm font-medium">Dispatch Lead</span>
                          <span className="block text-xs text-muted-foreground">Operations</span>
                        </span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuLabel>Account</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem>Profile</DropdownMenuItem>
                      <DropdownMenuItem>Workspace settings</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem>Sign out</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium uppercase tracking-eyebrow text-muted-foreground">Mock scenarios</span>
                {scenarioOptions.map((option) => (
                  <Button
                    key={option.id}
                    onClick={() => onScenarioChange(option.id)}
                    size="sm"
                    variant={option.id === scenario ? "default" : "outline"}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 lg:px-8">
            <div className="page-canvas mx-auto space-y-6">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-eyebrow text-muted-foreground">{dateLabel}</p>
                  <h1 className="font-display text-3xl font-semibold text-foreground lg:text-4xl">{title}</h1>
                  <p className="max-w-3xl text-sm leading-7 text-muted-foreground">{description}</p>
                </div>
                {pageActions ? <div className="flex flex-wrap items-center gap-3">{pageActions}</div> : null}
              </div>

              <Separator />

              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
