import type { OrderDetailViewModel } from "@dcop/types";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { capitalize } from "@/lib/format";

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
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
          <DetailField label="Site Contact" value={order.siteContactName ?? "\u2014"} />
          <DetailField label="Site Phone" value={order.siteContactPhone ?? "\u2014"} />
        </div>
      </Card>

      {/* Product */}
      <Card className="p-6">
        <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Product
        </p>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <DetailField label="Mix Design" value={order.primaryMixName ?? "—"} />
          <DetailField label="Business Line" value={capitalize(order.businessLine)} />
          <DetailField label="Pour Type" value={order.pourTypeLabel ?? "\u2014"} />
          <DetailField label="Placement Method" value={order.placementMethodLabel ?? "\u2014"} />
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
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-left">Unit</th>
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
                      <td className="px-3 py-2">{l.productLabel}</td>
                      <td className="px-3 py-2 text-right">{l.orderQty ?? "—"}</td>
                      <td className="px-3 py-2 text-muted-foreground">{l.unit}</td>
                      <td className="px-3 py-2 text-right">${l.unitPrice.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">${l.lineTotal.toFixed(2)}</td>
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
