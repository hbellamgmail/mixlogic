import type { PriceConfigViewModel } from "@dcop/types";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { priceStatusBadgeVariant } from "@/lib/status-maps";

/* ------------------------------------------------------------------ */
/*  Props                                                              */
/* ------------------------------------------------------------------ */

interface PricingTableProps {
  prices: PriceConfigViewModel[];
  showScope?: boolean;
  onEdit: (price: PriceConfigViewModel) => void;
  onDelete: (price: PriceConfigViewModel) => void;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function PricingTable({ prices, showScope = true, onEdit, onDelete }: PricingTableProps) {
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
          <TableHead>Type</TableHead>
          {showScope && <TableHead>Scope</TableHead>}
          <TableHead>Price / Rate</TableHead>
          <TableHead className="hidden sm:table-cell">Min Qty</TableHead>
          <TableHead className="hidden md:table-cell">Effective</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="w-12" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {prices.map((p) => (
          <TableRow key={p.id}>
            <TableCell className="font-medium">{p.productName}</TableCell>
            <TableCell>
              <Badge variant="secondary">{p.productTypeLabel}</Badge>
            </TableCell>
            {showScope && (
              <TableCell>
                <span className="font-medium">{p.scopeLabel}</span>
                {p.scopeEntityName && (
                  <span className="ml-1 text-muted-foreground">— {p.scopeEntityName}</span>
                )}
              </TableCell>
            )}
            <TableCell>
              {p.waived ? (
                <Badge variant="secondary">Waived</Badge>
              ) : p.pricePerUnitLabel ? (
                p.pricePerUnitLabel
              ) : p.calcRateLabel ? (
                <span>
                  {p.calcRateLabel}
                  {p.calcMethodLabel && (
                    <span className="ml-1 text-xs text-muted-foreground">({p.calcMethodLabel})</span>
                  )}
                </span>
              ) : (
                "—"
              )}
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              {p.minQuantityLabel ?? "—"}
            </TableCell>
            <TableCell className="hidden md:table-cell">
              <span>{p.effectiveFromLabel}</span>
              {p.effectiveToLabel && (
                <span className="text-muted-foreground"> – {p.effectiveToLabel}</span>
              )}
            </TableCell>
            <TableCell>
              <Badge variant={priceStatusBadgeVariant[p.status] ?? "secondary"}>
                {p.status}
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
                  <DropdownMenuItem onClick={() => onEdit(p)}>
                    <Pencil className="mr-2 h-4 w-4" /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive"
                    onClick={() => onDelete(p)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" /> Delete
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
