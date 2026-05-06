import { TRPCError } from "@trpc/server";

import type {
  OrderLineCreateInput,
  ProjectLine,
  ProjectLineType,
} from "@dcop/types";

import type { Context } from "../context";

/**
 * Phase 1: order lines must reference an existing active project_line.
 *
 * Resolves the project_line matching `(projectId, lineType, productId)` and
 * returns it along with its `committed_unit_price` snapshot. Throws
 * BAD_REQUEST when no matching active line exists — operators must add the
 * product to the project's bid (Sold Products tab) before drawing it onto an
 * order.
 *
 * Phase 2 will introduce inline bid amendment with explicit confirmation;
 * walk-up Spot Sales orders with no bid will get a separate flow there.
 */
export interface ResolveOrderLineResult {
  projectLine: ProjectLine;
  /** Frozen unit_price snapshot for the order_line. */
  unitPrice: number;
}

const ORDER_LINE_TYPE_TO_PROJECT_LINE_TYPE: Record<
  OrderLineCreateInput["lineType"],
  ProjectLineType
> = {
  primary: "mix",
  extra: "extra",
  additive: "additive",
};

export async function resolveOrCreateProjectLine(
  ctx: Context,
  args: {
    projectId: string;
    customerId: string;
    plantId: string;
    plantAreaId: string | null;
    deliveryDate: Date;
    line: OrderLineCreateInput;
  },
): Promise<ResolveOrderLineResult> {
  const projectLineType = ORDER_LINE_TYPE_TO_PROJECT_LINE_TYPE[args.line.lineType];

  const existing = await ctx.repositories.projectLine.findActiveByProduct(
    args.projectId,
    ctx.tenantId,
    projectLineType,
    args.line.productId,
  );

  if (!existing) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message:
        `No active ${args.line.lineType} '${args.line.productId}' on this project's bid. ` +
        `Add it via Projects → Sold Products before creating an order line for it.`,
    });
  }

  return { projectLine: existing, unitPrice: existing.committedUnitPrice };
}
