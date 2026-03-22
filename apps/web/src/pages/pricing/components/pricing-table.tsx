import type { PriceConfigViewModel } from "@dcop/types";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { priceStatusBadgeVariant } from "@/lib/status-maps";

interface PricingTableProps {
  prices: PriceConfigViewModel[];
  showScope?: boolean;
  onEdit: (price: PriceConfigViewModel) => void;
  onDelete: (price: PriceConfigViewModel) => void;
}

export function PricingTable({
  prices,
  showScope = true,
  onEdit,
  onDelete,
}: PricingTableProps) {
  if (prices.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        No prices configured.
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Product</TableHead>
          {showScope && <TableHead>Scope</TableHead>}
          <TableHead>Commercial</TableHead>
          <TableHead className="hidden sm:table-cell">Tier</TableHead>
          <TableHead className="hidden md:table-cell">Effective</TableHead>
          <TableHead className="hidden lg:table-cell">Notes</TableHead>
          <TableHead className="hidden xl:table-cell">Updated</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="w-12" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {prices.map((price) => (
          <TableRow key={price.id}>
            <TableCell>
              <div className="space-y-1">
                <p className="font-medium">{price.productName}</p>
                <Badge variant="secondary">{price.productTypeLabel}</Badge>
              </div>
            </TableCell>

            {showScope && (
              <TableCell>
                <div className="space-y-1">
                  <p className="font-medium">{price.scopeLabel}</p>
                  <p className="text-sm text-muted-foreground">
                    {price.scopeEntityName ?? "Applies to all"}
                  </p>
                </div>
              </TableCell>
            )}

            <TableCell>
              {price.waived ? (
                <div className="space-y-1">
                  <Badge variant="secondary">Waived</Badge>
                  <p className="text-sm text-muted-foreground">Fee suppressed at this scope.</p>
                </div>
              ) : price.pricePerUnitLabel ? (
                <div className="space-y-1">
                  <p className="font-medium">{price.pricePerUnitLabel}</p>
                  <p className="text-sm text-muted-foreground">Unit price</p>
                </div>
              ) : price.calcRateLabel ? (
                <div className="space-y-1">
                  <p className="font-medium">{price.calcRateLabel}</p>
                  <p className="text-sm text-muted-foreground">
                    {price.calcMethodLabel ?? "Calculated"}
                    {price.calcThresholdLabel ? ` · ${price.calcThresholdLabel}` : ""}
                  </p>
                </div>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </TableCell>

            <TableCell className="hidden sm:table-cell">
              <span>{price.minQuantityLabel ?? "Default tier"}</span>
            </TableCell>

            <TableCell className="hidden md:table-cell">
              <div className="space-y-1">
                <p>{price.effectiveFromLabel}</p>
                <p className="text-sm text-muted-foreground">
                  {price.effectiveToLabel ? `through ${price.effectiveToLabel}` : "Open-ended"}
                </p>
              </div>
            </TableCell>

            <TableCell className="hidden max-w-[18rem] lg:table-cell">
              <span className="block truncate text-sm text-muted-foreground">
                {price.notes ?? "—"}
              </span>
            </TableCell>

            <TableCell className="hidden xl:table-cell">
              <span className="text-sm text-muted-foreground">{price.lastUpdateLabel}</span>
            </TableCell>

            <TableCell>
              <Badge variant={priceStatusBadgeVariant[price.status] ?? "secondary"}>
                {price.status}
              </Badge>
            </TableCell>

            <TableCell className="w-12">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => onEdit(price)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive" onClick={() => onDelete(price)}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
