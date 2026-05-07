import type {
  Additive,
  AuditLogEntry,
  Extra,
  Mix,
  PriceSourceScope,
  ProjectLineCreateInput,
  ProjectLineType,
  ProjectLineUpdateInput,
  ProjectLineViewModel,
} from "@dcop/types";
import { useEffect, useMemo, useState } from "react";
import { History, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import { trpc } from "@/lib/trpc";
import { Checkbox } from "@/components/ui/checkbox";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";

interface ProductOption { id: string; code?: string | null; name: string }

interface Props {
  lines: ProjectLineViewModel[];
  lineHistory?: AuditLogEntry[];
  mixes: Mix[];
  extras: Extra[];
  additives: Additive[];
  /** Used for auto-filling price from the rate book on product selection. */
  customerId: string | null;
  /** Used as effective_from when calling pricing.resolve. */
  projectStartDate?: string | null;
  onAdd: (line: ProjectLineCreateInput, reason?: string) => Promise<unknown>;
  onUpdate: (lineId: string, changes: ProjectLineUpdateInput) => Promise<unknown>;
  onCancel: (lineId: string, reason: string) => Promise<unknown>;
  canWrite: boolean;
}

/** Pull a sensible default unit from a product (mix.unitOfMeasure, additive.unitOfMeasure, etc.) */
function unitForProduct(lineType: ProjectLineType, product: Mix | Extra | Additive | undefined): string {
  if (!product) return defaultUnitForType(lineType);
  if (lineType === "mix") return (product as Mix).unitOfMeasure ?? "yd";
  if (lineType === "additive") return (product as Additive).unitOfMeasure ?? "yd";
  return "load"; // extras: per-load is the common default
}

function defaultUnitForType(t: ProjectLineType): string {
  return t === "extra" ? "load" : "yd";
}

function statusBadgeVariant(status: string): "success" | "secondary" | "danger" {
  if (status === "active") return "success";
  if (status === "fulfilled") return "secondary";
  return "danger";
}

export function SoldProductsTab({ lines, lineHistory = [], mixes, extras, additives, customerId, projectStartDate, onAdd, onUpdate, onCancel, canWrite }: Props) {
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectLineViewModel | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const totalCommitted = useMemo(
    () => lines.reduce((sum, l) => sum + (l.committedTotal ?? 0), 0),
    [lines],
  );
  const totalDeliveredValue = useMemo(
    () => lines.reduce((sum, l) => sum + l.deliveredQty * l.committedUnitPrice, 0),
    [lines],
  );
  const fillPct = totalCommitted > 0 ? Math.round((totalDeliveredValue / totalCommitted) * 100) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {lines.length === 0
            ? "No committed products yet."
            : `${lines.length} committed product${lines.length !== 1 ? "s" : ""} · ${formatCurrency(totalCommitted)} committed value.`}
        </p>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
            <History className="mr-2 h-4 w-4" />
            Change History ({lineHistory.length})
          </Button>
          {canWrite && (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Product
            </Button>
          )}
        </div>
      </div>

      {lines.length > 0 && (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Committed</TableHead>
                <TableHead className="text-right">Delivered</TableHead>
                <TableHead className="text-right">Unit Price</TableHead>
                <TableHead className="text-right">Committed Value</TableHead>
                <TableHead>Status</TableHead>
                {canWrite && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((line) => (
                <TableRow key={line.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{line.lineNo}</TableCell>
                  <TableCell><Badge variant="secondary" className="capitalize">{line.lineType}</Badge></TableCell>
                  <TableCell>
                    <div className="space-y-0.5">
                      {line.productCode && (
                        <p className="text-xs text-muted-foreground">{line.productCode}</p>
                      )}
                      <p>{line.productName}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {line.committedQty != null ? `${line.committedQty.toLocaleString()} ${line.committedUnit}` : "open"}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">{line.deliveredQtyLabel}</TableCell>
                  <TableCell className="text-right">
                    <div>
                      <p>{line.committedUnitPriceLabel}</p>
                      {line.sourceBadgeLabel && (
                        <p className="text-xs text-muted-foreground">{line.sourceBadgeLabel}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">{line.committedTotalLabel}</TableCell>
                  <TableCell>
                    <Badge variant={statusBadgeVariant(line.status)} className="capitalize">{line.status}</Badge>
                  </TableCell>
                  {canWrite && (
                    <TableCell>
                      <div className="flex justify-end">
                        {line.status === "active" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8"
                            onClick={() => setEditing(line)}
                            title="Edit or cancel this line"
                          >
                            <Pencil className="mr-1 h-4 w-4" />
                            Edit
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-col gap-1 border-t px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span className="text-muted-foreground">
              Total committed value: <span className="font-medium text-foreground">{formatCurrency(totalCommitted)}</span>
            </span>
            <span className="text-muted-foreground">
              Delivered to date: <span className="font-medium text-foreground">{formatCurrency(totalDeliveredValue)}</span>
              {fillPct != null && ` (${fillPct}%)`}
            </span>
          </div>
        </Card>
      )}

      <AddLineDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        mixes={mixes}
        extras={extras}
        additives={additives}
        customerId={customerId}
        projectStartDate={projectStartDate ?? null}
        onSubmit={async (input, reason) => {
          try {
            await onAdd(input, reason);
            toast.success("Line added.");
            setAddOpen(false);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to add line.");
          }
        }}
      />

      <EditLineDialog
        line={editing}
        onClose={() => setEditing(null)}
        onSubmit={async (lineId, changes) => {
          try {
            await onUpdate(lineId, changes);
            toast.success("Line updated.");
            setEditing(null);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to update line.");
          }
        }}
        onCancelLine={async (lineId, reason) => {
          try {
            await onCancel(lineId, reason);
            toast.success("Line cancelled.");
            setEditing(null);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to cancel line.");
          }
        }}
      />

      <ChangeHistoryDialog open={historyOpen} onClose={() => setHistoryOpen(false)} entries={lineHistory} />
    </div>
  );
}

/* ---------------- Change History Dialog ---------------- */

interface ChangeDetail {
  changeType?: string;
  reason?: string | null;
  before?: { committedQty?: number | null; committedUnitPrice?: number; status?: string; notes?: string | null } | null;
  after?: { committedQty?: number | null; committedUnitPrice?: number; status?: string; notes?: string | null; productId?: string; lineNo?: number } | null;
}

function summarizeChange(detail: ChangeDetail): string {
  const t = detail.changeType ?? "update";
  if (t === "add") return `Added line ${detail.after?.lineNo ?? ""}`;
  if (t === "cancel") return `Cancelled line`;
  // update — diff a couple meaningful fields
  const diffs: string[] = [];
  if (detail.before && detail.after) {
    if (detail.before.committedQty !== detail.after.committedQty) {
      diffs.push(`qty ${detail.before.committedQty ?? "open"} → ${detail.after.committedQty ?? "open"}`);
    }
    if (detail.before.committedUnitPrice !== detail.after.committedUnitPrice) {
      diffs.push(`price $${detail.before.committedUnitPrice} → $${detail.after.committedUnitPrice}`);
    }
    if (detail.before.status !== detail.after.status) {
      diffs.push(`status ${detail.before.status} → ${detail.after.status}`);
    }
  }
  return diffs.length > 0 ? `Updated: ${diffs.join(", ")}` : "Updated line";
}

function ChangeHistoryDialog({
  open, onClose, entries,
}: { open: boolean; onClose: () => void; entries: AuditLogEntry[] }) {
  const sorted = useMemo(
    () => [...entries].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [entries],
  );

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Change History</DialogTitle>
          <DialogDescription>
            All amendments to project lines, with the reason captured at change time.
          </DialogDescription>
        </DialogHeader>
        {sorted.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No amendments yet.</p>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((entry) => {
                  const detail = (entry.detail ?? {}) as ChangeDetail;
                  const date = new Date(entry.createdAt);
                  return (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {date.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-sm">
                        {summarizeChange(detail)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {detail.reason ?? "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
        <DialogFooter>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Add Product Dialog ---------------- */

function AddLineDialog({
  open, onOpenChange, mixes, extras, additives, customerId, projectStartDate, onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  mixes: Mix[];
  extras: Extra[];
  additives: Additive[];
  customerId: string | null;
  projectStartDate: string | null;
  onSubmit: (input: ProjectLineCreateInput, reason?: string) => Promise<void>;
}) {
  const utils = trpc.useUtils();

  const [lineType, setLineType] = useState<ProjectLineType>("mix");
  const [productId, setProductId] = useState("");
  const [isOpenQty, setIsOpenQty] = useState(false);
  const [committedQty, setCommittedQty] = useState("");
  const [committedUnit, setCommittedUnit] = useState("yd");
  const [committedUnitPrice, setCommittedUnitPrice] = useState("");
  const [sourceScope, setSourceScope] = useState<PriceSourceScope | null>(null);
  const [autofilling, setAutofilling] = useState(false);
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function reset() {
    setLineType("mix");
    setProductId("");
    setIsOpenQty(false);
    setCommittedQty("");
    setCommittedUnit("yd");
    setCommittedUnitPrice("");
    setSourceScope(null);
    setAutofilling(false);
    setNotes("");
    setReason("");
  }

  function handleTypeChange(t: ProjectLineType) {
    setLineType(t);
    setProductId("");
    setIsOpenQty(t !== "mix");
    setCommittedUnit(defaultUnitForType(t));
    setCommittedUnitPrice("");
    setSourceScope(null);
  }

  const productList: (Mix | Extra | Additive)[] =
    lineType === "mix" ? mixes : lineType === "extra" ? extras : additives;

  const selectedProduct = useMemo(
    () => productList.find((p) => p.id === productId),
    [productList, productId],
  );

  // Auto-fill unit + price from rate book when product selected.
  useEffect(() => {
    if (!productId) {
      setCommittedUnitPrice("");
      setSourceScope(null);
      return;
    }
    // Unit: use product's natural unit
    setCommittedUnit(unitForProduct(lineType, selectedProduct));

    let cancelled = false;
    setAutofilling(true);
    const scopeChain = customerId
      ? [{ scope: "customer" as const, scopeId: customerId }, { scope: "base" as const, scopeId: null }]
      : [{ scope: "base" as const, scopeId: null }];
    const orderDate = projectStartDate ? new Date(projectStartDate) : new Date();

    utils.pricing.resolve
      .fetch({ productType: lineType, productId, scopeChain, orderDate })
      .then((resolved) => {
        if (cancelled) return;
        const resolvedRate = lineType === "extra"
          ? resolved?.price?.calcRate ?? null
          : resolved?.price?.pricePerUnit ?? null;
        if (resolvedRate != null) {
          setCommittedUnitPrice(String(resolvedRate));
          const matched = resolved!.matchedScope;
          // Map "base"|"area"|"plant"|"customer" → PriceSourceScope (project not in chain)
          if (matched === "base" || matched === "area" || matched === "plant" || matched === "customer") {
            setSourceScope(matched);
          } else {
            setSourceScope(null);
          }
        } else {
          // No price found — leave empty for manual entry
          setCommittedUnitPrice("");
          setSourceScope(null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setCommittedUnitPrice("");
        setSourceScope(null);
      })
      .finally(() => {
        if (!cancelled) setAutofilling(false);
      });

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, lineType, customerId, projectStartDate]);

  function handlePriceChange(v: string) {
    setCommittedUnitPrice(v);
    setSourceScope("override");
  }

  // Live computed line total
  const linePreview = useMemo(() => {
    if (isOpenQty) return null;
    const qty = parseFloat(committedQty);
    const price = parseFloat(committedUnitPrice);
    if (!Number.isFinite(qty) || !Number.isFinite(price)) return null;
    return qty * price;
  }, [isOpenQty, committedQty, committedUnitPrice]);

  const sourceLabel = sourceScope === "override"
    ? "Manually overridden"
    : sourceScope
      ? `Auto-filled from ${sourceScope} rate`
      : autofilling ? "Looking up rate…" : null;

  const canSubmit = !!productId && !!committedUnit && committedUnitPrice.trim() !== "" && !submitting;

  async function handleSubmit() {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await onSubmit(
        {
          lineType,
          productId,
          committedQty: isOpenQty ? null : (() => {
            const n = parseFloat(committedQty);
            return Number.isFinite(n) ? n : null;
          })(),
          committedUnit,
          committedUnitPrice: parseFloat(committedUnitPrice),
          sourcePriceScope: sourceScope ?? "override",
          notes: notes.trim() === "" ? null : notes,
        },
        reason.trim() === "" ? undefined : reason,
      );
      reset();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Product</DialogTitle>
          <DialogDescription>Commit a new product to this project. Price defaults from the rate book; override anytime.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Type + Product */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Type *</Label>
              <Select value={lineType} onValueChange={(v) => handleTypeChange(v as ProjectLineType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mix">Mix</SelectItem>
                  <SelectItem value="extra">Extra</SelectItem>
                  <SelectItem value="additive">Additive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Product *</Label>
              <Select value={productId || "__none"} onValueChange={(v) => setProductId(v === "__none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none" disabled>Select…</SelectItem>
                  {productList.length === 0 ? (
                    <SelectItem value="__empty" disabled>(no {lineType}s in catalog)</SelectItem>
                  ) : productList.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code ? `${p.code} — ${p.name}` : p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Open / committed toggle */}
          <div className="flex items-center gap-2">
            <Checkbox
              id="open-qty"
              checked={isOpenQty}
              onCheckedChange={(checked) => {
                const v = checked === true;
                setIsOpenQty(v);
                if (v) setCommittedQty("");
              }}
            />
            <Label htmlFor="open-qty" className="cursor-pointer text-sm font-normal text-muted-foreground">
              Open / as-needed (no quantity commitment)
            </Label>
          </div>

          {/* Qty + Unit + Price */}
          <div className="grid gap-3 sm:grid-cols-[1fr_90px_1.2fr]">
            <div className="space-y-1.5">
              <Label className="text-xs">Quantity {!isOpenQty && "*"}</Label>
              <Input
                type="number"
                min={0}
                step="any"
                placeholder={isOpenQty ? "—" : "0"}
                value={isOpenQty ? "" : committedQty}
                onChange={(e) => setCommittedQty(e.target.value)}
                disabled={isOpenQty}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Unit</Label>
              <Input
                value={committedUnit}
                onChange={(e) => setCommittedUnit(e.target.value)}
                placeholder="yd"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Unit Price *</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  placeholder="0.00"
                  className="pl-7"
                  value={committedUnitPrice}
                  onChange={(e) => handlePriceChange(e.target.value)}
                />
              </div>
              {sourceLabel && (
                <p className={`text-xs ${sourceScope === "override" ? "text-warning" : "text-muted-foreground"}`}>
                  {sourceLabel}
                </p>
              )}
            </div>
          </div>

          {/* Live total preview */}
          {linePreview != null && (
            <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
              <span className="text-muted-foreground">Line total: </span>
              <span className="font-medium">${linePreview.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs">Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Foundation pour, waived for first 5 loads…"
              rows={2}
            />
          </div>

          {/* Audit reason */}
          <div className="space-y-1.5">
            <Label className="text-xs">Change reason <span className="text-muted-foreground">(optional)</span></Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this line being added? Captured in the change-history audit trail."
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {submitting ? "Adding…" : "Add Product"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Edit Line Dialog ---------------- */

function EditLineDialog({
  line, onClose, onSubmit, onCancelLine,
}: {
  line: ProjectLineViewModel | null;
  onClose: () => void;
  onSubmit: (lineId: string, changes: ProjectLineUpdateInput) => Promise<void>;
  onCancelLine: (lineId: string, reason: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<"active" | "cancelled">("active");
  const [committedQty, setCommittedQty] = useState("");
  const [isOpenQty, setIsOpenQty] = useState(false);
  const [committedUnitPrice, setCommittedUnitPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Re-initialize whenever the user opens the dialog for a different line.
  useEffect(() => {
    if (line) {
      setStatus("active");
      setCommittedQty(line.committedQty != null ? String(line.committedQty) : "");
      setIsOpenQty(line.committedQty == null);
      setCommittedUnitPrice(String(line.committedUnitPrice));
      setNotes(line.notes ?? "");
      setReason("");
    }
  }, [line?.id]);

  // Live total preview
  const linePreview = useMemo(() => {
    if (isOpenQty || committedQty.trim() === "") return null;
    const qty = parseFloat(committedQty);
    const price = parseFloat(committedUnitPrice);
    if (!Number.isFinite(qty) || !Number.isFinite(price)) return null;
    return qty * price;
  }, [isOpenQty, committedQty, committedUnitPrice]);

  // Diff hint — what's actually changing vs. the saved line.
  // IMPORTANT: declare ALL hooks before any conditional return to satisfy Rules of Hooks.
  const diffNote = useMemo(() => {
    if (!line) return null;
    if (status === "cancelled") return null; // shown via destructive footer instead
    const changes: string[] = [];
    const newQty = isOpenQty ? null : (() => {
      const n = parseFloat(committedQty);
      return Number.isFinite(n) ? n : line.committedQty;
    })();
    const newPrice = parseFloat(committedUnitPrice);
    if (newQty !== line.committedQty) {
      changes.push(`qty ${line.committedQty ?? "open"} → ${newQty ?? "open"}`);
    }
    if (Number.isFinite(newPrice) && newPrice !== line.committedUnitPrice) {
      changes.push(`price $${line.committedUnitPrice} → $${newPrice}`);
    }
    if ((notes ?? "") !== (line.notes ?? "")) {
      changes.push("notes");
    }
    return changes.length === 0 ? null : `Changing: ${changes.join(", ")}`;
  }, [line, status, committedQty, isOpenQty, committedUnitPrice, notes]);

  if (!line) return null;

  const isCancelling = status === "cancelled";
  const canSubmit =
    reason.trim() !== "" &&
    (isCancelling || committedUnitPrice.trim() !== "") &&
    !submitting;

  async function handleSubmit() {
    if (!canSubmit || !line) return;
    setSubmitting(true);
    try {
      if (isCancelling) {
        await onCancelLine(line.id, reason);
      } else {
        await onSubmit(line.id, {
          committedQty: isOpenQty
            ? null
            : (() => {
                const n = parseFloat(committedQty);
                return Number.isFinite(n) ? n : line.committedQty;
              })(),
          committedUnitPrice: parseFloat(committedUnitPrice),
          notes: notes.trim() === "" ? null : notes,
          reason,
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={!!line} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Line {line.lineNo} — {line.productName}</DialogTitle>
          <DialogDescription>
            Reason is required for the audit trail. Changes apply to future tickets only — already-snapshotted prices on tickets are preserved.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Status — primary axis. Choosing Cancelled converts this from an amendment to a soft-cancel. */}
          <div className="space-y-1.5">
            <Label className="text-xs">Status *</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as "active" | "cancelled")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="cancelled">Cancelled (retire this line)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isCancelling ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              Cancelling line {line.lineNo} ({line.productName}). The matching project-scope rate will be retired. Already-delivered tickets are not affected.
            </div>
          ) : (
            <>
              {/* Open quantity toggle */}
              <div className="flex items-center gap-2">
                <Checkbox
                  id="edit-open-qty"
                  checked={isOpenQty}
                  onCheckedChange={(checked) => {
                    const v = checked === true;
                    setIsOpenQty(v);
                    if (v) setCommittedQty("");
                  }}
                />
                <Label htmlFor="edit-open-qty" className="cursor-pointer text-sm font-normal text-muted-foreground">
                  Open / as-needed (no quantity commitment)
                </Label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    Committed quantity ({line.committedUnit}) {!isOpenQty && "*"}
                  </Label>
                  <Input
                    type="number"
                    min={line.deliveredQty}
                    step="any"
                    placeholder={isOpenQty ? "—" : "0"}
                    value={isOpenQty ? "" : committedQty}
                    onChange={(e) => setCommittedQty(e.target.value)}
                    disabled={isOpenQty}
                  />
                  {!isOpenQty && line.deliveredQty > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Cannot go below {line.deliveredQty} (already delivered).
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Unit price *</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      className="pl-7"
                      value={committedUnitPrice}
                      onChange={(e) => setCommittedUnitPrice(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {linePreview != null && (
                <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                  <span className="text-muted-foreground">Line total: </span>
                  <span className="font-medium">${linePreview.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs">Notes</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Foundation pour…"
                  rows={2}
                />
              </div>

              {diffNote && (
                <p className="text-xs italic text-muted-foreground">{diffNote}</p>
              )}
            </>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">
              {isCancelling ? "Cancellation reason *" : "Change reason *"}
            </Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                isCancelling
                  ? "Required. Why is this line being cancelled?"
                  : "Required. Captured in the change-history audit trail (e.g. typo correction, customer renegotiated rate)."
              }
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>Close</Button>
          <Button
            variant={isCancelling ? "destructive" : "default"}
            onClick={handleSubmit}
            disabled={!canSubmit}
          >
            {submitting
              ? (isCancelling ? "Cancelling…" : "Saving…")
              : (isCancelling ? "Cancel Line" : "Save Changes")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
