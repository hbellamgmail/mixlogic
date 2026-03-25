import type {
  Price,
  PriceActivationPreview,
  PriceCreateInput,
} from "@dcop/types";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency, formatDateOnly } from "@/lib/format";

function formatCommercialValue(price: Price): string {
  if (price.waived) return "Waived";
  if (price.pricePerUnit != null) return formatCurrency(price.pricePerUnit);
  if (price.calcRate != null) {
    if (price.calcMethod === "percentage") return `${price.calcRate}%`;
    if (price.calcMethod === "multiplier") return `${price.calcRate}x`;
    return formatCurrency(price.calcRate);
  }
  return "—";
}

function formatWindow(price: Price): string {
  return `${formatDateOnly(price.effectiveFrom)} → ${price.effectiveTo ? formatDateOnly(price.effectiveTo) : "Open"}`;
}

interface PriceActivationDialogProps {
  preview: PriceActivationPreview | null;
  pendingValues: PriceCreateInput | null;
  isSubmitting: boolean;
  onConfirmReplace: () => void;
  onClose: () => void;
}

export function PriceActivationDialog({
  preview,
  pendingValues,
  isSubmitting,
  onConfirmReplace,
  onClose,
}: PriceActivationDialogProps) {
  const isOpen = !!preview && preview.outcome !== "none";
  if (!preview || preview.outcome === "none") {
    return null;
  }

  const newEffectiveFromLabel = pendingValues ? formatDateOnly(pendingValues.effectiveFrom) : null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-lg">
        {preview.outcome === "replaceable" ? (
          <>
            <DialogHeader>
              <DialogTitle>Replace Active Price?</DialogTitle>
              <DialogDescription>
                A current active rule already covers this product and scope. Confirm replacement to close the existing rule automatically.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-sm">
              <div className="rounded-lg border px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium">Current Active Rule</p>
                  <Badge variant="success">Active</Badge>
                </div>
                <div className="mt-2 space-y-1 text-muted-foreground">
                  <p>Row: <span className="font-medium text-foreground">{preview.existingPrice.id}</span></p>
                  <p>Commercial: <span className="font-medium text-foreground">{formatCommercialValue(preview.existingPrice)}</span></p>
                  <p>Window: <span className="font-medium text-foreground">{formatWindow(preview.existingPrice)}</span></p>
                  {preview.existingPrice.notes && (
                    <p>Note: <span className="font-medium text-foreground">{preview.existingPrice.notes}</span></p>
                  )}
                </div>
              </div>

              <div className="rounded-lg border bg-muted/40 px-4 py-3 text-muted-foreground">
                <p>
                  The existing rule will end on{" "}
                  <span className="font-medium text-foreground">{formatDateOnly(preview.closesOn)}</span>.
                </p>
                {newEffectiveFromLabel && (
                  <p className="mt-1">
                    The new rule will start on{" "}
                    <span className="font-medium text-foreground">{newEffectiveFromLabel}</span>.
                  </p>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button onClick={onConfirmReplace} disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Replace And Save"}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Pricing Rule Needs Cleanup</DialogTitle>
              <DialogDescription>{preview.message}</DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-sm">
              {preview.conflictingPrices.map((price) => (
                <div key={price.id} className="rounded-lg border px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium">{price.id}</p>
                    <Badge variant={price.status === "active" ? "success" : "secondary"}>
                      {price.status}
                    </Badge>
                  </div>
                  <div className="mt-2 space-y-1 text-muted-foreground">
                    <p>Commercial: <span className="font-medium text-foreground">{formatCommercialValue(price)}</span></p>
                    <p>Window: <span className="font-medium text-foreground">{formatWindow(price)}</span></p>
                    {price.minQuantity != null && (
                      <p>Legacy tier: <span className="font-medium text-foreground">{price.minQuantity}</span></p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <DialogFooter>
              <Button onClick={onClose}>Close</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
