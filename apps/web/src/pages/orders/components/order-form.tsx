import type {
  Additive,
  Customer,
  Extra,
  Mix,
  OrderCreateInput,
  OrderDetailViewModel,
  OrderLineViewModel,
  OrderListViewModel,
  OrderUpdateInput,
  Plant,
  PriceSourceScope,
  Project,
  ProjectLine,
  ProjectLineCreateInput,
  ProjectLineType,
} from "@dcop/types";
import { computeLoadPlan } from "@dcop/types";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, PackagePlus, Plus, Search, Trash2, X } from "lucide-react";
import { useForm, Controller, useFieldArray, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { emptyToNull } from "@/lib/form-utils";
import { datetimeLocalToUtc, formatCurrency, formatPricePerUnit, offsetDateStr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useTenantSettings } from "@/hooks/use-tenant-settings";
import { trpc } from "@/lib/trpc";

const orderTypeOptions = [
  { value: "standard", label: "Standard" },
  { value: "will_call", label: "Will Call" },
];

const priorityOptions = [
  { value: "normal", label: "Normal" },
  { value: "rush", label: "Rush" },
  { value: "hot_load", label: "Hot Load" },
];

const pourTypeOptions = [
  { value: "", label: "None" },
  { value: "flatwork", label: "Flatwork" },
  { value: "structural", label: "Structural" },
  { value: "foundation", label: "Foundation" },
  { value: "walls", label: "Walls" },
  { value: "paving", label: "Paving" },
  { value: "grout", label: "Grout" },
  { value: "other", label: "Other" },
];

const placementMethodOptions = [
  { value: "", label: "None" },
  { value: "direct", label: "Direct" },
  { value: "boom_pump", label: "Boom Pump" },
  { value: "line_pump", label: "Line Pump" },
  { value: "conveyor", label: "Conveyor" },
  { value: "bucket", label: "Bucket" },
  { value: "other", label: "Other" },
];

type LineTypeKey = "primary" | "extra" | "additive";

interface LineFormRow {
  lineType: LineTypeKey;
  productId: string;
  orderQty: number | "";
  unit: string;
  parentRef: string;
}

interface OrderFormValues {
  customerId: string;
  projectId: string;
  plantId: string;
  lines: LineFormRow[];
  orderType: string;
  quantityOrdered: number;
  loadSize: number;
  loadSpacingMin: number;
  pourType: string;
  placementMethod: string;
  deliveryDate: string;
  requestedTime: string;
  priority: string;
  siteContactName: string;
  siteContactPhone: string;
  poNumber: string;
  quoteId: string;
  specialInstructions: string;
  notes: string;
}

type SubmitResult = Promise<void> | void;

interface OrderFormBaseProps {
  customers: Customer[];
  projects: Project[];
  mixes: Mix[];
  additives: Additive[];
  extras?: Extra[];
  plants: Plant[];
  onCancel: () => void;
}

type OrderFormProps =
  | (OrderFormBaseProps & {
      order?: undefined;
      onSubmit: (values: OrderCreateInput) => SubmitResult;
    })
  | (OrderFormBaseProps & {
      order: OrderListViewModel | OrderDetailViewModel;
      onSubmit: (values: OrderUpdateInput) => SubmitResult;
    });

interface LineMeta {
  fieldId: string;
  index: number;
  row: LineFormRow;
}

interface PickerOption {
  id: string;
  label: string;
  description?: string;
  meta?: string;
}

interface AddProductTarget {
  lineIndex: number;
  lineType: LineTypeKey;
}

const DEFAULT_UNIT_BY_TYPE: Record<LineTypeKey, string> = {
  primary: "yd",
  extra: "load",
  additive: "yd",
};

function defaultLine(lineType: LineTypeKey, parentRef = ""): LineFormRow {
  return {
    lineType,
    productId: "",
    orderQty: "",
    unit: DEFAULT_UNIT_BY_TYPE[lineType],
    parentRef,
  };
}

function utcToTimeStr(date: Date, timezone?: string | null): string {
  const opts: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...(timezone ? { timeZone: timezone } : {}),
  };
  const parts = new Intl.DateTimeFormat("en-US", opts).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${hour}:${get("minute")}`;
}

function asProjectLineType(lineType: LineTypeKey): ProjectLineType {
  return lineType === "primary" ? "mix" : lineType;
}

function parseQty(value: number | "" | undefined | null): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function productLabel(product: Mix | Extra | Additive | undefined): string {
  if (!product) return "Unknown product";
  return product.code ? `${product.code} - ${product.name}` : product.name;
}

function defaultUnitForProjectLineType(lineType: ProjectLineType): string {
  return lineType === "extra" ? "load" : "yd";
}

function unitForProduct(lineType: ProjectLineType, product: Mix | Extra | Additive | undefined): string {
  if (!product) return defaultUnitForProjectLineType(lineType);
  if (lineType === "mix") return (product as Mix).unitOfMeasure ?? "yd";
  if (lineType === "additive") return (product as Additive).unitOfMeasure ?? "yd";
  return "load";
}

function priceSourceLabel(scope: PriceSourceScope | null | undefined): string {
  if (!scope) return "Price source unknown";
  if (scope === "override") return "Override price";
  return `${scope} rate`;
}

function lineTypeLabel(lineType: LineTypeKey): string {
  if (lineType === "primary") return "Mix";
  return lineType === "additive" ? "Additive" : "Extra";
}

function SearchablePicker({
  value,
  options,
  placeholder,
  disabled,
  addLabel,
  onChange,
  onAddMissing,
}: {
  value: string;
  options: PickerOption[];
  placeholder: string;
  disabled?: boolean;
  addLabel?: string;
  onChange: (value: string) => void;
  onAddMissing?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selected = options.find((option) => option.id === value);
  const normalized = search.trim().toLowerCase();
  const filtered = normalized
    ? options.filter((option) =>
        `${option.label} ${option.description ?? ""} ${option.meta ?? ""}`.toLowerCase().includes(normalized),
      )
    : options;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="w-full justify-between text-left font-normal"
        >
          <span className="truncate">{selected?.label ?? placeholder}</span>
          <ChevronDown className="ml-2 size-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-2">
        <div className="relative mb-2">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search"
            className="pl-8"
          />
        </div>
        <div className="max-h-64 overflow-y-auto">
          {filtered.length > 0 ? (
            filtered.map((option) => (
              <button
                key={option.id}
                type="button"
                className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
                onClick={() => {
                  onChange(option.id);
                  setOpen(false);
                  setSearch("");
                }}
              >
                <Check className={cn("mt-0.5 size-4 shrink-0", option.id === value ? "opacity-100" : "opacity-0")} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{option.label}</span>
                  {option.description && (
                    <span className="block truncate text-xs text-muted-foreground">{option.description}</span>
                  )}
                  {option.meta && (
                    <span className="block truncate text-xs text-muted-foreground">{option.meta}</span>
                  )}
                </span>
              </button>
            ))
          ) : (
            <div className="px-2 py-3 text-sm text-muted-foreground">No matches.</div>
          )}
        </div>
        {onAddMissing && (
          <div className="mt-2 border-t pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-start"
              onClick={() => {
                setOpen(false);
                setSearch("");
                onAddMissing();
              }}
            >
              <PackagePlus className="mr-2 size-4" />
              {addLabel ?? "Add product"}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function InlineSoldProductForm({
  lineType,
  customerId,
  deliveryDate,
  initialQty,
  mixes,
  additives,
  extras,
  isSubmitting,
  onCancel,
  onSubmit,
}: {
  lineType: LineTypeKey;
  customerId: string | null;
  deliveryDate: string;
  initialQty: number | "";
  mixes: Mix[];
  additives: Additive[];
  extras: Extra[];
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (line: ProjectLineCreateInput) => Promise<void>;
}) {
  const utils = trpc.useUtils();
  const projectLineType = asProjectLineType(lineType);
  const productList = useMemo<(Mix | Extra | Additive)[]>(() => {
    if (projectLineType === "mix") return mixes.filter((mix) => mix.status === "active");
    if (projectLineType === "additive") return additives.filter((additive) => additive.status === "active");
    return extras.filter((extra) => extra.status === "active");
  }, [additives, extras, mixes, projectLineType]);

  const [productId, setProductId] = useState("");
  const [committedQty, setCommittedQty] = useState(initialQty === "" ? "" : String(initialQty));
  const [committedUnit, setCommittedUnit] = useState(defaultUnitForProjectLineType(projectLineType));
  const [committedUnitPrice, setCommittedUnitPrice] = useState("");
  const [sourceScope, setSourceScope] = useState<PriceSourceScope | null>(null);
  const [notes, setNotes] = useState("");
  const [autofilling, setAutofilling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedProduct = useMemo(
    () => productList.find((product) => product.id === productId),
    [productId, productList],
  );

  const catalogOptions = useMemo(
    () => productList.map((product) => ({
      id: product.id,
      label: productLabel(product),
    })),
    [productList],
  );

  useEffect(() => {
    if (!productId) {
      setCommittedUnit(defaultUnitForProjectLineType(projectLineType));
      setCommittedUnitPrice("");
      setSourceScope(null);
      return;
    }

    let cancelled = false;
    setCommittedUnit(unitForProduct(projectLineType, selectedProduct));
    setCommittedUnitPrice("");
    setSourceScope(null);
    setAutofilling(true);

    const scopeChain = customerId
      ? [{ scope: "customer" as const, scopeId: customerId }, { scope: "base" as const, scopeId: null }]
      : [{ scope: "base" as const, scopeId: null }];
    const orderDate = deliveryDate ? new Date(`${deliveryDate}T00:00:00`) : new Date();

    utils.pricing.resolve
      .fetch({ productType: projectLineType, productId, scopeChain, orderDate })
      .then((resolved) => {
        if (cancelled) return;
        const resolvedRate = projectLineType === "extra"
          ? resolved?.price?.calcRate ?? null
          : resolved?.price?.pricePerUnit ?? null;
        if (resolvedRate != null) {
          setCommittedUnitPrice(String(resolvedRate));
          const matched = resolved?.matchedScope;
          setSourceScope(
            matched === "base" || matched === "area" || matched === "plant" || matched === "customer"
              ? matched
              : null,
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCommittedUnitPrice("");
          setSourceScope(null);
        }
      })
      .finally(() => {
        if (!cancelled) setAutofilling(false);
      });

    return () => {
      cancelled = true;
    };
  }, [customerId, deliveryDate, productId, projectLineType, selectedProduct]);

  async function handleSubmit() {
    setError(null);
    if (!productId) {
      setError("Select a product first.");
      return;
    }
    const price = Number(committedUnitPrice);
    if (!Number.isFinite(price) || price < 0) {
      setError("Enter a valid unit price.");
      return;
    }
    if (!committedUnit.trim()) {
      setError("Enter a unit.");
      return;
    }

    const qty = committedQty.trim() === "" ? null : Number(committedQty);
    if (qty != null && (!Number.isFinite(qty) || qty < 0)) {
      setError("Enter a valid committed quantity.");
      return;
    }

    await onSubmit({
      lineType: projectLineType,
      productId,
      committedQty: qty,
      committedUnit: committedUnit.trim(),
      committedUnitPrice: price,
      sourcePriceScope: sourceScope ?? "override",
      notes: emptyToNull(notes),
    });
  }

  const sourceLabel = autofilling
    ? "Looking up rate"
    : sourceScope
      ? priceSourceLabel(sourceScope)
      : committedUnitPrice
        ? "Manual price"
        : null;

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Add sold {lineTypeLabel(lineType).toLowerCase()}</p>
        </div>
        <Button type="button" variant="ghost" size="icon" onClick={onCancel} aria-label="Cancel add product">
          <X className="size-4" />
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Product *</Label>
          <SearchablePicker
            value={productId}
            options={catalogOptions}
            placeholder={`Select ${lineTypeLabel(lineType).toLowerCase()}`}
            onChange={setProductId}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Bid qty</Label>
            <Input
              type="number"
              min={0}
              step="any"
              value={committedQty}
              onChange={(event) => setCommittedQty(event.target.value)}
              placeholder="Optional"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Unit</Label>
            <Input
              value={committedUnit}
              onChange={(event) => setCommittedUnit(event.target.value)}
              placeholder={defaultUnitForProjectLineType(projectLineType)}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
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
              onChange={(event) => {
                setCommittedUnitPrice(event.target.value);
                setSourceScope("override");
              }}
              placeholder="0.00"
            />
          </div>
          {sourceLabel && <p className="text-xs text-muted-foreground">{sourceLabel}</p>}
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Notes</Label>
          <Textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Optional"
            rows={2}
          />
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="button" onClick={handleSubmit} disabled={isSubmitting || autofilling}>
          {isSubmitting ? "Adding..." : "Add to Project"}
        </Button>
      </div>
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}

export function OrderForm({ order, customers, projects, mixes, additives, extras = [], plants, onSubmit, onCancel }: OrderFormProps) {
  const utils = trpc.useUtils();
  const { tenantSettings } = useTenantSettings();
  const tz = tenantSettings?.timezone ?? null;
  const isEditing = Boolean(order);
  const orderDetail = order as Partial<OrderDetailViewModel> | undefined;
  const [advancedOpen, setAdvancedOpen] = useState(isEditing);
  const [formError, setFormError] = useState<string | null>(null);
  const [addProductTarget, setAddProductTarget] = useState<AddProductTarget | null>(null);
  const previousProjectIdRef = useRef<string | null>(null);

  const initialLines: LineFormRow[] = useMemo(() => {
    if (orderDetail?.lines && orderDetail.lines.length > 0) {
      return orderDetail.lines.map((line) => ({
        lineType: line.lineType,
        productId: line.productId,
        orderQty: line.orderQty ?? "",
        unit: line.unit,
        parentRef: "",
      }));
    }
    return [defaultLine("primary")];
  }, [orderDetail?.lines]);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<OrderFormValues>({
    defaultValues: {
      customerId: order?.customerId ?? "",
      projectId: order?.projectId ?? "",
      plantId: order?.plantId ?? "",
      lines: initialLines,
      orderType: order?.orderType ?? "standard",
      quantityOrdered: order?.quantityOrdered ?? 10,
      loadSize: order?.loadSize ?? 10,
      loadSpacingMin: order?.loadSpacingMin ?? 15,
      pourType: order?.pourType ?? "",
      placementMethod: order?.placementMethod ?? "",
      deliveryDate: order?.deliveryDate ?? offsetDateStr(1, tz),
      requestedTime: order?.requestedTime ? utcToTimeStr(order.requestedTime, tz) : "06:00",
      priority: order?.priority ?? "normal",
      siteContactName: order?.siteContactName ?? "",
      siteContactPhone: order?.siteContactPhone ?? "",
      poNumber: order?.poNumber ?? "",
      quoteId: order?.quoteId ?? "",
      specialInstructions: order?.specialInstructions ?? "",
      notes: order?.notes ?? "",
    },
  });

  const {
    fields: lineFields,
    append: appendLine,
    remove: removeLine,
    replace: replaceLines,
  } = useFieldArray({ control, name: "lines" });

  const selectedCustomerId = watch("customerId");
  const selectedProjectId = watch("projectId");
  const selectedDeliveryDate = watch("deliveryDate");
  const watchedLines = useWatch({ control, name: "lines" }) ?? [];
  const watchedLoadSize = useWatch({ control, name: "loadSize" });
  const watchedSpacing = useWatch({ control, name: "loadSpacingMin" });

  const filteredProjects = useMemo(
    () => (selectedCustomerId ? projects.filter((project) => project.customerId === selectedCustomerId) : projects),
    [projects, selectedCustomerId],
  );

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId),
    [projects, selectedProjectId],
  );

  const activeMixes = useMemo(() => mixes.filter((mix) => mix.status === "active"), [mixes]);
  const activeAdditives = useMemo(() => additives.filter((additive) => additive.status === "active"), [additives]);
  const activeExtras = useMemo(() => extras.filter((extra) => extra.status === "active"), [extras]);

  const mixById = useMemo(() => {
    const map = new Map<string, Mix>();
    for (const mix of mixes) map.set(mix.id, mix);
    return map;
  }, [mixes]);

  const additiveById = useMemo(() => {
    const map = new Map<string, Additive>();
    for (const additive of additives) map.set(additive.id, additive);
    return map;
  }, [additives]);

  const extraById = useMemo(() => {
    const map = new Map<string, Extra>();
    for (const extra of extras) map.set(extra.id, extra);
    return map;
  }, [extras]);

  const projectLinesQuery = trpc.project.listLines.useQuery(
    { projectId: selectedProjectId },
    { enabled: !isEditing && !!selectedProjectId },
  );
  const projectLines = projectLinesQuery.data ?? [];

  const addProjectLineMut = trpc.project.addLine.useMutation({
    onSuccess: () => {
      if (selectedProjectId) {
        void utils.project.listLines.invalidate({ projectId: selectedProjectId });
      }
    },
  });

  const lineMetas: LineMeta[] = lineFields.map((field, index) => ({
    fieldId: field.id,
    index,
    row: watchedLines[index] ?? defaultLine("primary"),
  }));

  const primaryMetas = lineMetas.filter((meta) => meta.row.lineType === "primary");
  const standaloneExtras = lineMetas.filter((meta) => meta.row.lineType === "extra" && !meta.row.parentRef);

  const primaryTotal = lineMetas
    .filter((meta) => meta.row.lineType === "primary")
    .reduce((sum, meta) => sum + parseQty(meta.row.orderQty), 0);

  const loadSize = parseQty(watchedLoadSize);
  const spacing = parseQty(watchedSpacing);
  const primaryLineInputs = primaryMetas
    .map((meta, index) => {
      const line = selectedProjectLine(meta.row);
      const quantityOrdered = parseQty(meta.row.orderQty);
      return {
        primaryOrderLineId: meta.fieldId,
        mixId: meta.row.productId || null,
        mixLabel: line ? getProjectLineOption(line).label : null,
        quantityOrdered,
        fulfilledQuantity: 0,
        sortOrder: index + 1,
      };
    })
    .filter((line) => line.quantityOrdered > 0);
  const creationLoadPlan = !isEditing && primaryTotal > 0 && loadSize > 0
    ? computeLoadPlan(
        {
          quantityOrdered: primaryTotal,
          fulfilledQuantity: 0,
          loadSize,
          loadSpacingMin: spacing > 0 ? spacing : null,
          requestedTime: new Date(0),
          primaryLines: primaryLineInputs,
        },
        [],
      )
    : null;
  const loadCount = creationLoadPlan?.loads.length ?? 0;
  const lastLoadSize = creationLoadPlan?.loads.at(-1)?.quantityYd ?? 0;
  const durationMin = loadCount > 1 && spacing > 0 ? (loadCount - 1) * spacing : 0;

  useEffect(() => {
    if (!isEditing) {
      setValue("quantityOrdered", primaryTotal);
    }
  }, [isEditing, primaryTotal, setValue]);

  useEffect(() => {
    if (isEditing) return;
    const previous = previousProjectIdRef.current;
    if (previous && previous !== selectedProjectId) {
      replaceLines([defaultLine("primary")]);
      setAddProductTarget(null);
      setFormError(null);
    }
    previousProjectIdRef.current = selectedProjectId || null;
  }, [isEditing, replaceLines, selectedProjectId]);

  function getProjectLineOption(line: ProjectLine): PickerOption {
    const product =
      line.lineType === "mix"
        ? mixById.get(line.productId)
        : line.lineType === "additive"
          ? additiveById.get(line.productId)
          : extraById.get(line.productId);
    return {
      id: line.productId,
      label: productLabel(product),
      description: formatPricePerUnit(line.committedUnitPrice, line.committedUnit),
      meta: priceSourceLabel(line.sourcePriceScope),
    };
  }

  function projectLineOptions(lineType: LineTypeKey): PickerOption[] {
    const projectLineType = asProjectLineType(lineType);
    return projectLines
      .filter((line) => line.status === "active" && line.lineType === projectLineType)
      .map(getProjectLineOption);
  }

  function selectedProjectLine(row: LineFormRow): ProjectLine | undefined {
    const projectLineType = asProjectLineType(row.lineType);
    return projectLines.find(
      (line) => line.status === "active" && line.lineType === projectLineType && line.productId === row.productId,
    );
  }

  function handleProductChange(index: number, lineType: LineTypeKey, productId: string) {
    setValue(`lines.${index}.productId`, productId);
    const line = projectLines.find(
      (candidate) => candidate.lineType === asProjectLineType(lineType) && candidate.productId === productId,
    );
    setValue(`lines.${index}.unit`, line?.committedUnit ?? DEFAULT_UNIT_BY_TYPE[lineType]);
  }

  function addMixLine() {
    appendLine(defaultLine("primary"));
  }

  function addChildLine(parentRef: string, lineType: "additive" | "extra") {
    appendLine(defaultLine(lineType, parentRef));
  }

  function addStandaloneExtra() {
    appendLine(defaultLine("extra"));
  }

  function removePrimaryGroup(primary: LineMeta) {
    const indexes = lineMetas
      .filter((meta) => meta.index === primary.index || meta.row.parentRef === primary.fieldId)
      .map((meta) => meta.index);
    removeLine(indexes);
  }

  async function handleAddSoldProduct(line: ProjectLineCreateInput) {
    if (!selectedProjectId || !addProductTarget) return;
    const created = await addProjectLineMut.mutateAsync({
      projectId: selectedProjectId,
      line,
      reason: "Added during order creation",
    });
    await projectLinesQuery.refetch();
    setValue(`lines.${addProductTarget.lineIndex}.productId`, created.productId);
    setValue(`lines.${addProductTarget.lineIndex}.unit`, created.committedUnit);
    setAddProductTarget(null);
  }

  async function handleFormSubmit(values: OrderFormValues) {
    setFormError(null);
    const datetimeLocal = `${values.deliveryDate}T${values.requestedTime}`;
    const derivedQuantityOrdered = isEditing ? values.quantityOrdered : primaryTotal;
    const headerValues: OrderUpdateInput = {
      customerId: values.customerId,
      projectId: values.projectId || undefined,
      plantId: values.plantId,
      orderType: values.orderType as OrderUpdateInput["orderType"],
      quantityOrdered: derivedQuantityOrdered,
      quantityUnit: "yd",
      loadSize: values.loadSize,
      loadSpacingMin: values.loadSpacingMin,
      pourType: (emptyToNull(values.pourType) as OrderUpdateInput["pourType"]) ?? undefined,
      placementMethod: (emptyToNull(values.placementMethod) as OrderUpdateInput["placementMethod"]) ?? undefined,
      deliveryDate: values.deliveryDate,
      requestedTime: datetimeLocalToUtc(datetimeLocal, tz),
      priority: values.priority as OrderUpdateInput["priority"],
      siteContactName: emptyToNull(values.siteContactName),
      siteContactPhone: emptyToNull(values.siteContactPhone),
      poNumber: emptyToNull(values.poNumber),
      quoteId: emptyToNull(values.quoteId),
      specialInstructions: emptyToNull(values.specialInstructions),
      notes: emptyToNull(values.notes),
    };

    if (isEditing) {
      await (onSubmit as (values: OrderUpdateInput) => SubmitResult)(headerValues);
      return;
    }

    const filtered = values.lines
      .map((row, originalIdx) => ({ row, fieldId: lineFields[originalIdx]?.id ?? "" }))
      .filter((entry) => entry.row.productId);
    const fieldIdToIndex = new Map<string, number>();
    filtered.forEach((entry, finalIdx) => fieldIdToIndex.set(entry.fieldId, finalIdx));

    const cleanedLines = filtered.map((entry) => ({
      lineType: entry.row.lineType,
      productId: entry.row.productId,
      orderQty: parseQty(entry.row.orderQty),
      unit: entry.row.unit || DEFAULT_UNIT_BY_TYPE[entry.row.lineType],
      parentLineRef: entry.row.parentRef ? fieldIdToIndex.get(entry.row.parentRef) ?? null : null,
    }));

    if (cleanedLines.length === 0 || !cleanedLines.some((line) => line.lineType === "primary")) {
      setFormError("Add at least one mix before creating the order.");
      return;
    }
    if (primaryTotal <= 0) {
      setFormError("Enter a quantity greater than zero for at least one mix.");
      return;
    }
    for (const line of cleanedLines) {
      if (line.lineType === "additive" && (line.parentLineRef == null || cleanedLines[line.parentLineRef]?.lineType !== "primary")) {
        setFormError("Each additive must be attached to a mix.");
        return;
      }
      if (line.lineType === "extra" && line.parentLineRef != null && cleanedLines[line.parentLineRef]?.lineType !== "primary") {
        setFormError("Extras can only attach to a mix.");
        return;
      }
    }

    await (onSubmit as (values: OrderCreateInput) => SubmitResult)({
      ...headerValues,
      quantityOrdered: primaryTotal,
      lines: cleanedLines,
    } as OrderCreateInput);
  }

  function renderReadOnlyLine(line: OrderLineViewModel) {
    return (
      <div key={line.id} className="grid gap-2 border-b px-3 py-2 text-sm last:border-b-0 md:grid-cols-6">
        <span className="text-muted-foreground">#{line.lineNo}</span>
        <span className="capitalize">{line.lineType}</span>
        <span className="md:col-span-2">{line.productLabel}</span>
        <span className="text-right">{line.orderQty ?? "-"} {line.unit}</span>
        <span className="text-right capitalize">{line.status}</span>
      </div>
    );
  }

  function renderLineSummary() {
    if (orderDetail?.lines && orderDetail.lines.length > 0) {
      return (
        <div className="overflow-hidden rounded-lg border">
          <div className="hidden border-b px-3 py-2 text-xs font-medium uppercase tracking-wider text-muted-foreground md:grid md:grid-cols-6">
            <span>#</span>
            <span>Type</span>
            <span className="md:col-span-2">Product</span>
            <span className="text-right">Qty</span>
            <span className="text-right">Status</span>
          </div>
          {orderDetail.lines.map(renderReadOnlyLine)}
        </div>
      );
    }

    const summaryRows = [
      { label: "Primary", value: order?.primaryMixName ?? "-" },
      ...(order?.additiveNames ?? []).map((value) => ({ label: "Additive", value })),
      ...(order?.extraNames ?? []).map((value) => ({ label: "Extra", value })),
    ];

    return (
      <div className="rounded-lg border">
        {summaryRows.map((row, index) => (
          <div key={`${row.label}-${index}`} className="flex items-center gap-3 border-b px-3 py-2 text-sm last:border-b-0">
            <span className="w-20 shrink-0 text-muted-foreground">{row.label}</span>
            <span>{row.value}</span>
          </div>
        ))}
      </div>
    );
  }

  function renderEditableLine(meta: LineMeta, options: { removable?: boolean } = {}) {
    const line = selectedProjectLine(meta.row);
    const lineTotal = line ? parseQty(meta.row.orderQty) * line.committedUnitPrice : null;

    return (
      <div className="grid gap-3 md:grid-cols-12">
        <div className="space-y-1.5 md:col-span-6">
          <Label className="text-xs">{lineTypeLabel(meta.row.lineType)}</Label>
          <Controller
            name={`lines.${meta.index}.productId`}
            control={control}
            rules={{ required: meta.row.lineType === "primary" ? "Required" : false }}
            render={({ field }) => (
              <SearchablePicker
                value={field.value}
                options={projectLineOptions(meta.row.lineType)}
                placeholder={selectedProjectId ? `Select ${lineTypeLabel(meta.row.lineType).toLowerCase()}` : "Select project first"}
                disabled={!selectedProjectId}
                addLabel={`Add sold ${lineTypeLabel(meta.row.lineType).toLowerCase()}`}
                onChange={(productId) => {
                  field.onChange(productId);
                  handleProductChange(meta.index, meta.row.lineType, productId);
                }}
                onAddMissing={selectedProjectId ? () => setAddProductTarget({ lineIndex: meta.index, lineType: meta.row.lineType }) : undefined}
              />
            )}
          />
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label className="text-xs">Qty</Label>
          <Input
            type="number"
            min={0}
            step="any"
            placeholder="0"
            {...register(`lines.${meta.index}.orderQty`, { valueAsNumber: true })}
          />
        </div>
        <div className="space-y-1.5 md:col-span-3">
          <Label className="text-xs">Price</Label>
          <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
            {line ? (
              <>
                <div className="font-medium">{formatPricePerUnit(line.committedUnitPrice, line.committedUnit)}</div>
                <div className="text-xs text-muted-foreground">
                  {priceSourceLabel(line.sourcePriceScope)}
                  {lineTotal != null ? ` - ${formatCurrency(lineTotal)}` : ""}
                </div>
              </>
            ) : (
              <span className="text-muted-foreground">Select product</span>
            )}
          </div>
        </div>
        <div className="flex items-end justify-end md:col-span-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => removeLine(meta.index)}
            disabled={!options.removable}
            aria-label={`Remove ${lineTypeLabel(meta.row.lineType).toLowerCase()}`}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>
    );
  }

  function renderPrimaryGroup(primary: LineMeta) {
    const children = lineMetas.filter((meta) => meta.row.parentRef === primary.fieldId);
    const childAdditives = children.filter((meta) => meta.row.lineType === "additive");
    const childExtras = children.filter((meta) => meta.row.lineType === "extra");
    const canRemovePrimary = primaryMetas.length > 1;

    return (
      <div key={primary.fieldId} className="space-y-3 rounded-lg border p-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Mix group {primaryMetas.findIndex((meta) => meta.fieldId === primary.fieldId) + 1}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => removePrimaryGroup(primary)}
            disabled={!canRemovePrimary}
          >
            <Trash2 className="mr-2 size-4" />
            Remove
          </Button>
        </div>

        {renderEditableLine(primary, { removable: false })}

        {(childAdditives.length > 0 || childExtras.length > 0) && (
          <div className="space-y-3 border-l pl-4">
            {childAdditives.map((child) => (
              <div key={child.fieldId}>{renderEditableLine(child, { removable: true })}</div>
            ))}
            {childExtras.map((child) => (
              <div key={child.fieldId}>{renderEditableLine(child, { removable: true })}</div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => addChildLine(primary.fieldId, "additive")}>
            <Plus className="mr-2 size-4" />
            Add Additive
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => addChildLine(primary.fieldId, "extra")}>
            <Plus className="mr-2 size-4" />
            Add Extra
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
        {formError && (
          <div className="rounded-lg border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {formError}
          </div>
        )}

        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Basics</h3>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ord-customer">Customer *</Label>
              <Controller
                name="customerId"
                control={control}
                rules={{ required: "Required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-customer"><SelectValue placeholder="Select customer" /></SelectTrigger>
                    <SelectContent>
                      {customers.map((customer) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          {customer.name} ({customer.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.customerId && <p className="text-sm text-destructive">{errors.customerId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-project">Project *</Label>
              <Controller
                name="projectId"
                control={control}
                rules={{ required: "Required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-project"><SelectValue placeholder="Select project" /></SelectTrigger>
                    <SelectContent>
                      {filteredProjects.map((project) => (
                        <SelectItem key={project.id} value={project.id}>
                          {project.name} ({project.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.projectId && <p className="text-sm text-destructive">{errors.projectId.message}</p>}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ord-plant">Plant *</Label>
              <Controller
                name="plantId"
                control={control}
                rules={{ required: "Required" }}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-plant"><SelectValue placeholder="Select plant" /></SelectTrigger>
                    <SelectContent>
                      {plants.map((plant) => (
                        <SelectItem key={plant.id} value={plant.id}>{plant.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.plantId && <p className="text-sm text-destructive">{errors.plantId.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-date">Delivery Date *</Label>
              <Input id="ord-date" type="date" {...register("deliveryDate", { required: "Required" })} />
              {errors.deliveryDate && <p className="text-sm text-destructive">{errors.deliveryDate.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-time">Requested Time *</Label>
              <Input id="ord-time" type="time" {...register("requestedTime", { required: "Required" })} />
              {errors.requestedTime && <p className="text-sm text-destructive">{errors.requestedTime.message}</p>}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ord-order-type">Order Type</Label>
              <Controller
                name="orderType"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-order-type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {orderTypeOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-priority">Priority</Label>
              <Controller
                name="priority"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ord-priority"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {priorityOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Products</h3>
              {selectedProject && (
                <p className="mt-1 text-xs text-muted-foreground">{selectedProject.name} committed products</p>
              )}
            </div>
            {!isEditing && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={addMixLine}>
                  <Plus className="mr-2 size-4" />
                  Mix
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={addStandaloneExtra}>
                  <Plus className="mr-2 size-4" />
                  Standalone Extra
                </Button>
              </div>
            )}
          </div>

          {isEditing ? (
            renderLineSummary()
          ) : (
            <>
              {!selectedProjectId && (
                <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
                  Select a project before choosing products.
                </div>
              )}
              <div className="space-y-4">
                {primaryMetas.map(renderPrimaryGroup)}
                {standaloneExtras.length > 0 && (
                  <div className="space-y-3 rounded-lg border p-3">
                    <p className="text-sm font-medium">Standalone extras</p>
                    {standaloneExtras.map((meta) => (
                      <div key={meta.fieldId}>{renderEditableLine(meta, { removable: true })}</div>
                    ))}
                  </div>
                )}
              </div>
              {addProductTarget && selectedProjectId && (
                <InlineSoldProductForm
                  lineType={addProductTarget.lineType}
                  customerId={selectedCustomerId || null}
                  deliveryDate={selectedDeliveryDate}
                  initialQty={watchedLines?.[addProductTarget.lineIndex]?.orderQty ?? ""}
                  mixes={activeMixes}
                  additives={activeAdditives}
                  extras={activeExtras}
                  isSubmitting={addProjectLineMut.isPending}
                  onCancel={() => setAddProductTarget(null)}
                  onSubmit={handleAddSoldProduct}
                />
              )}
            </>
          )}
        </section>

        <section className="space-y-4 rounded-lg border bg-card p-4">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Load Plan</h3>
          <div className="grid gap-4 md:grid-cols-3">
            {isEditing ? (
              <div className="space-y-2">
                <Label htmlFor="ord-qty">Qty Ordered (yd) *</Label>
                <Input
                  id="ord-qty"
                  type="number"
                  min={0}
                  step="any"
                  {...register("quantityOrdered", { required: "Required", valueAsNumber: true })}
                />
                {errors.quantityOrdered && <p className="text-sm text-destructive">{errors.quantityOrdered.message}</p>}
              </div>
            ) : (
              <DetailField label="Total Quantity" value={`${primaryTotal.toFixed(2)} yd`} />
            )}
            <div className="space-y-2">
              <Label htmlFor="ord-load-size">Load Size (yd) *</Label>
              <Input
                id="ord-load-size"
                type="number"
                min={1}
                max={12}
                step="any"
                {...register("loadSize", { required: "Required", valueAsNumber: true })}
              />
              {errors.loadSize && <p className="text-sm text-destructive">{errors.loadSize.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-spacing">Spacing (min) *</Label>
              <Input
                id="ord-spacing"
                type="number"
                min={5}
                max={240}
                {...register("loadSpacingMin", { required: "Required", valueAsNumber: true })}
              />
              {errors.loadSpacingMin && <p className="text-sm text-destructive">{errors.loadSpacingMin.message}</p>}
            </div>
          </div>
          {!isEditing && (
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Loads</p>
                <p className="mt-1 text-lg font-semibold">{loadCount || "-"}</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Last Load</p>
                <p className="mt-1 text-lg font-semibold">{lastLoadSize > 0 ? `${lastLoadSize} yd` : "-"}</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Duration</p>
                <p className="mt-1 text-lg font-semibold">{durationMin > 0 ? `${durationMin} min` : "-"}</p>
              </div>
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-lg border bg-card p-4">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Site</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ord-site-contact">Site Contact</Label>
              <Input id="ord-site-contact" placeholder="Contact name" {...register("siteContactName")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ord-site-phone">Site Phone</Label>
              <Input id="ord-site-phone" placeholder="(555) 123-4567" {...register("siteContactPhone")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ord-instructions">Driver Instructions</Label>
            <Textarea
              id="ord-instructions"
              placeholder="Gate code, washout, site notes..."
              rows={2}
              {...register("specialInstructions")}
            />
          </div>
        </section>

        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <section className="space-y-4 rounded-lg border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Advanced</h3>
              <CollapsibleTrigger asChild>
                <Button type="button" variant="ghost" size="sm">
                  <ChevronRight className={cn("mr-2 size-4 transition-transform", advancedOpen && "rotate-90")} />
                  {advancedOpen ? "Hide" : "Show"}
                </Button>
              </CollapsibleTrigger>
            </div>
            <CollapsibleContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="ord-pour-type">Pour Type</Label>
                  <Controller
                    name="pourType"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value || "__none"}
                        onValueChange={(value) => field.onChange(value === "__none" ? "" : value)}
                      >
                        <SelectTrigger id="ord-pour-type"><SelectValue placeholder="None" /></SelectTrigger>
                        <SelectContent>
                          {pourTypeOptions.map((option) => (
                            <SelectItem key={option.value || "__none"} value={option.value || "__none"}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ord-placement">Placement Method</Label>
                  <Controller
                    name="placementMethod"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value || "__none"}
                        onValueChange={(value) => field.onChange(value === "__none" ? "" : value)}
                      >
                        <SelectTrigger id="ord-placement"><SelectValue placeholder="None" /></SelectTrigger>
                        <SelectContent>
                          {placementMethodOptions.map((option) => (
                            <SelectItem key={option.value || "__none"} value={option.value || "__none"}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="ord-po">PO Number</Label>
                  <Input id="ord-po" placeholder="Purchase order #" {...register("poNumber")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ord-quote">Quote ID</Label>
                  <Input id="ord-quote" placeholder="Quote reference" {...register("quoteId")} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="ord-notes">Internal Notes</Label>
                <Textarea id="ord-notes" placeholder="Internal notes..." rows={2} {...register("notes")} />
              </div>
            </CollapsibleContent>
          </section>
        </Collapsible>
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting || addProjectLineMut.isPending}>
          {isSubmitting
            ? (order ? "Saving..." : "Creating...")
            : (order ? "Save Changes" : "Create Order")}
        </Button>
      </SheetFooter>
    </form>
  );
}
