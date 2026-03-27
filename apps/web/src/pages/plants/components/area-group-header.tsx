import type { AreaConfigViewModel } from "@dcop/types";
import { ChevronRight, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const statusBadgeVariant = {
  active: "success",
  inactive: "secondary",
} as const;

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

interface AreaGroupHeaderProps {
  area: AreaConfigViewModel;
  isOpen: boolean;
  canWrite?: boolean;
  canDelete?: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onAddPlant: () => void;
}

export function AreaGroupHeader({ area, isOpen, canWrite = true, canDelete = true, onEdit, onDelete, onAddPlant }: AreaGroupHeaderProps) {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0">
          <ChevronRight className={cn("h-4 w-4 transition-transform", isOpen && "rotate-90")} />
        </Button>
      </CollapsibleTrigger>

      <CollapsibleTrigger asChild>
        <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="truncate text-sm font-semibold">{area.name}</span>
          <Badge variant={statusBadgeVariant[area.status] ?? "secondary"}>
            {capitalize(area.status)}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {area.plantCount} {area.plantCount === 1 ? "plant" : "plants"}
          </span>
        </button>
      </CollapsibleTrigger>

      {canWrite && (
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={onAddPlant}>
            <Plus className="h-3 w-3" />
            Plant
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit Area
              </DropdownMenuItem>
              {canDelete && <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={onDelete}>
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Area
              </DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
}
