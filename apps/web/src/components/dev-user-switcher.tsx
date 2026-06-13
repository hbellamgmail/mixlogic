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
import { cn } from "@/lib/utils";

const DEV_USERS = [
  { email: "admin@demo.dcop.dev", name: "Maria Santos", role: "Admin", initials: "MS" },
  { email: "dispatch@demo.dcop.dev", name: "Jake Morrison", role: "Dispatcher", initials: "JM" },
  { email: "plant@demo.dcop.dev", name: "Ray Chen", role: "Plant Mgr", initials: "RC" },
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
              <p className="truncate text-xs text-muted-foreground">{current.role}</p>
            </div>
            <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
          </button>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-72">
        <div className="px-2 py-1.5">
          <p className="text-xs font-medium text-muted-foreground">Switch dev user</p>
        </div>
        {DEV_USERS.map((u) => (
          <DropdownMenuItem
            key={u.email}
            onClick={() => switchDevUser(u.email)}
            className="flex items-center gap-2.5"
          >
            <Avatar className="h-7 w-7 shrink-0">
              <AvatarFallback className="text-xs">{u.initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{u.name}</p>
              <p className="truncate text-xs text-muted-foreground">{u.email}</p>
            </div>
            <Badge variant="secondary" className="shrink-0 text-xs">{u.role}</Badge>
            <Check
              className={cn(
                "h-4 w-4 shrink-0 text-success",
                u.email === devEmail ? "opacity-100" : "opacity-0",
              )}
            />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
