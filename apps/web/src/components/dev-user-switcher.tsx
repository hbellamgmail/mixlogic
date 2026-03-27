import { ChevronDown, Check } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";

const DEV_USERS = [
  { email: "admin@demo.dcop.dev", name: "Maria Santos", role: "Admin", initials: "MS" },
  { email: "dispatch@demo.dcop.dev", name: "Jake Morrison", role: "Dispatcher", initials: "JM" },
  { email: "plant@demo.dcop.dev", name: "Ray Chen", role: "Plant Mgr", initials: "RC" },
  { email: "driver@demo.dcop.dev", name: "Carlos Rivera", role: "Driver", initials: "CR" },
  { email: "viewer@demo.dcop.dev", name: "Sarah Kim", role: "Viewer", initials: "SK" },
] as const;

/** Dev-mode user switcher — shown in sidebar footer during local development. */
export function DevUserSwitcher({ collapsed }: { collapsed: boolean }) {
  const { devEmail, switchDevUser, user } = useAuth();

  const current = DEV_USERS.find((u) => u.email === devEmail) ?? DEV_USERS[0];
  const displayName = user?.name ?? current.name;
  const initials = displayName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {collapsed ? (
          <button className="flex justify-center py-2 w-full hover:bg-secondary/60 rounded-md transition-colors" title={`${displayName} (${current.role})`}>
            <Avatar className="h-7 w-7">
              <AvatarFallback className="text-xs">{initials}</AvatarFallback>
            </Avatar>
          </button>
        ) : (
          <button className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-secondary/60 transition-colors">
            <Avatar className="h-7 w-7">
              <AvatarFallback className="text-xs">{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{displayName}</p>
              <p className="truncate text-[11px] text-muted-foreground">{current.role}</p>
            </div>
            <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
          </button>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-64">
        <div className="px-2 py-1.5">
          <p className="text-xs font-medium text-muted-foreground">Switch dev user</p>
        </div>
        {DEV_USERS.map((u) => (
          <DropdownMenuItem
            key={u.email}
            onClick={() => switchDevUser(u.email)}
            className="flex items-center gap-3"
          >
            <Avatar className="h-6 w-6">
              <AvatarFallback className="text-[10px]">{u.initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-sm">{u.name}</p>
              <p className="text-[11px] text-muted-foreground">{u.email}</p>
            </div>
            <Badge variant="secondary" className="text-[10px]">{u.role}</Badge>
            {u.email === devEmail && <Check className="h-3.5 w-3.5 text-success" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
