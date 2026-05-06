import type { OrderUpdateInput } from "@dcop/types";
import { ExternalLink, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useOrderDetail } from "@/hooks/use-order-detail";
import { OrderForm } from "@/pages/orders/components/order-form";

interface OrderSidebarProps {
  orderId: string | null;
  onClose: () => void;
}

export function OrderSidebar({ orderId, onClose }: OrderSidebarProps) {
  const {
    order,
    customers,
    projects,
    mixes,
    additives,
    plants,
    isLoading,
    updateOrder,
  } = useOrderDetail(orderId ?? "");

  async function handleUpdate(values: OrderUpdateInput) {
    try {
      await updateOrder(values);
      toast.success("Order updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update order.");
    }
  }

  return (
    <Sheet open={!!orderId} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        <SheetHeader>
          <div className="flex items-center gap-2">
            <SheetTitle>{order ? `Order ${order.orderNumber}` : "Order"}</SheetTitle>
            {orderId && (
              <Link
                to={`/orders/${orderId}`}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="h-3 w-3" />
                Full page
              </Link>
            )}
          </div>
          <SheetDescription>View or edit order details.</SheetDescription>
        </SheetHeader>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : order ? (
          <OrderForm
            key={order.id}
            order={order}
            customers={customers}
            projects={projects}
            mixes={mixes}
            additives={additives}
            plants={plants}
            onSubmit={handleUpdate}
            onCancel={onClose}
          />
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">Order not found.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}
