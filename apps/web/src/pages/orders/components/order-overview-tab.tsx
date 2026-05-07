import type { OrderDetailViewModel } from "@dcop/types";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { capitalize, formatCurrency } from "@/lib/format";

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}

function formatQty(value: number | null | undefined, unit: string) {
  return value == null ? "\u2014" : `${value} ${unit}`;
}

interface OrderOverviewTabProps {
  order: OrderDetailViewModel;
}

export function OrderOverviewTab({ order }: OrderOverviewTabProps) {
  return (
    <div className="space-y-4">
      {/* Customer, Project & Plant */}
      <Card className="p-6">
        <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Customer, Project & Plant
        </p>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium uppercase text-muted-foreground">Customer</p>
            <p className="mt-1 text-sm">
              <Link to={`/customers/${order.customerId}`} className="hover:underline">
                {order.customerName}
              </Link>
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase text-muted-foreground">Project</p>
            <p className="mt-1 text-sm">
              <Link to={`/projects/${order.projectId}`} className="hover:underline">
                {order.projectName} ({order.projectCode})
              </Link>
            </p>
          </div>
          <DetailField label="Plant" value={order.plantName ?? "\u2014"} />
          <DetailField label="Order Type" value={capitalize(order.orderType)} />
          <DetailField label="Site Contact" value={order.dispatchSiteContactName ?? "\u2014"} />
          <DetailField label="Site Phone" value={order.dispatchSiteContactPhone ?? "\u2014"} />
          <DetailField label="Site Address" value={order.siteAddressLabel ?? "\u2014"} />
          <DetailField label="Max Truck Size" value={order.maxTruckSize ? capitalize(order.maxTruckSize) : "Standard"} />
          <DetailField label="Travel Time" value={order.travelTimeMin != null ? `${order.travelTimeMin} min` : "\u2014"} />
        </div>
        {order.accessNotes && (
          <div className="mt-4">
            <p className="text-xs font-medium uppercase text-muted-foreground">Access Notes</p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{order.accessNotes}</p>
          </div>
        )}
      </Card>

      {/* Product */}
      <Card className="p-6">
        <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Product
        </p>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <DetailField label="Mix Design" value={order.primaryMixName ?? "—"} />
          <DetailField label="Business Line" value={capitalize(order.businessLine)} />
          <DetailField label="Pour Type" value={order.dispatchPourTypeLabel ?? "\u2014"} />
          <DetailField label="Placement Method" value={order.dispatchPlacementMethodLabel ?? "\u2014"} />
          {order.additiveNames.length > 0 && (
            <DetailField label="Additives" value={order.additiveNames.join(", ")} />
          )}
          {order.extraNames.length > 0 && (
            <DetailField label="Extras" value={order.extraNames.join(", ")} />
          )}
        </div>

        {order.lines && order.lines.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Order Lines
            </p>
            <div className="overflow-hidden rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left">#</th>
                    <th className="px-3 py-2 text-left">Type</th>
                    <th className="px-3 py-2 text-left">Product</th>
                    <th className="px-3 py-2 text-right">Ordered</th>
                    <th className="px-3 py-2 text-right">Delivered</th>
                    <th className="px-3 py-2 text-right">Remaining</th>
                    <th className="px-3 py-2 text-right">Unit Price</th>
                    <th className="px-3 py-2 text-right">Line Total</th>
                    <th className="px-3 py-2 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {order.lines.map((l) => (
                    <tr key={l.id} className="border-t">
                      <td className="px-3 py-2 text-muted-foreground">{l.lineNo}</td>
                      <td className="px-3 py-2 capitalize">{l.lineType}</td>
                      <td className="px-3 py-2">
                        <div>{l.productLabel}</div>
                        {l.parentProductLabel && (
                          <div className="text-xs text-muted-foreground">
                            With {l.parentProductLabel}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">{formatQty(l.orderQty, l.unit)}</td>
                      <td className="px-3 py-2 text-right">{formatQty(l.deliveredQty, l.unit)}</td>
                      <td className="px-3 py-2 text-right">{formatQty(l.remainingQty, l.unit)}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(l.unitPrice)}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(l.lineTotal)}</td>
                      <td className="px-3 py-2 capitalize">{l.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      {/* Quantity & Scheduling */}
      <Card className="p-6">
        <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Quantity & Scheduling
        </p>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <DetailField
            label="Quantity Ordered"
            value={`${order.quantityOrdered} ${order.quantityUnit}`}
          />
          <DetailField
            label="Quantity Fulfilled"
            value={`${order.quantityDelivered} ${order.quantityUnit}`}
          />
          <DetailField label="Fill %" value={order.fillPctLabel} />
          <DetailField label="Load Size" value={order.loadSize != null ? `${order.loadSize} ${order.quantityUnit}` : "\u2014"} />
          <DetailField label="Load Spacing" value={order.loadSpacingMin != null ? `${order.loadSpacingMin} min` : "\u2014"} />
          <DetailField label="Delivery Date" value={order.deliveryDate} />
          <DetailField label="Requested Time" value={order.requestedTimeLabel} />
          <DetailField label="Priority" value={capitalize(order.priority)} />
        </div>
      </Card>

      {/* Commercial */}
      <Card className="p-6">
        <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Commercial
        </p>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <DetailField label="PO Number" value={order.poNumber ?? "\u2014"} />
          <DetailField label="Quote ID" value={order.quoteId ?? "\u2014"} />
          <DetailField label="Created By" value={capitalize(order.createdBy)} />
        </div>
        {order.specialInstructions && (
          <div className="mt-4">
            <p className="text-xs font-medium uppercase text-muted-foreground">Special Instructions</p>
            <p className="mt-1 text-sm whitespace-pre-wrap">{order.specialInstructions}</p>
          </div>
        )}
        {order.notes && (
          <div className="mt-4">
            <p className="text-xs font-medium uppercase text-muted-foreground">Notes</p>
            <p className="mt-1 text-sm whitespace-pre-wrap">{order.notes}</p>
          </div>
        )}
      </Card>

      {/* Lifecycle (if applicable) */}
      {(order.cancelReason || order.holdReason || order.copilotReasoning) && (
        <Card className="p-6">
          <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Lifecycle
          </p>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
            {order.cancelReason && <DetailField label="Cancel Reason" value={order.cancelReason} />}
            {order.holdReason && <DetailField label="Hold Reason" value={order.holdReason} />}
            {order.copilotReasoning && <DetailField label="Copilot Reasoning" value={order.copilotReasoning} />}
            {order.copilotConfidence != null && (
              <DetailField label="Copilot Confidence" value={`${(order.copilotConfidence * 100).toFixed(0)}%`} />
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
