import type { Customer, CustomerConfigViewModel, CustomerCreateInput, CustomerUpdateInput, Plant } from "@dcop/types";

import { trpc } from "@/lib/trpc";
import { formatLastUpdate, formatAddress } from "@/lib/format";

const customerTypeLabels: Record<string, string> = {
  general_contractor: "General Contractor",
  subcontractor: "Subcontractor",
  homeowner: "Homeowner",
  government: "Government",
  developer: "Developer",
  commercial_other: "Commercial Other",
};

const statusToneMap: Record<string, "success" | "warning" | "neutral" | "info"> = {
  active: "success",
  hold: "warning",
  inactive: "neutral",
  prospect: "info",
};

const creditStatusToneMap: Record<string, "success" | "info" | "danger" | "warning"> = {
  approved: "success",
  cod_only: "info",
  hold: "danger",
  pending: "warning",
};

const paymentTermsLabels: Record<string, string> = {
  cod: "COD",
  net_7: "Net 7",
  net_10: "Net 10",
  net_15: "Net 15",
  net_30: "Net 30",
  net_45: "Net 45",
  net_60: "Net 60",
};

const priorityTierLabels: Record<string, string> = {
  strategic: "Strategic",
  key: "Key",
  standard: "Standard",
  small: "Small",
};

function mapCustomerToViewModel(
  customer: Customer,
  plantLookup: Map<string, Plant>,
  jobCountMap: Map<string, number>,
): CustomerConfigViewModel {
  const defaultPlant = customer.defaultPlantId ? plantLookup.get(customer.defaultPlantId) : null;

  return {
    id: customer.id,
    externalId: customer.externalId,
    code: customer.code,
    name: customer.name,
    dba: customer.dba,
    status: customer.status,
    statusTone: statusToneMap[customer.status] ?? "neutral",
    customerType: customer.customerType,
    customerTypeLabel: customerTypeLabels[customer.customerType] ?? customer.customerType,
    creditStatus: customer.creditStatus,
    creditStatusTone: creditStatusToneMap[customer.creditStatus] ?? "neutral",
    paymentTerms: customer.paymentTerms,
    paymentTermsLabel: paymentTermsLabels[customer.paymentTerms] ?? customer.paymentTerms,
    priorityTier: customer.priorityTier,
    priorityTierLabel: priorityTierLabels[customer.priorityTier] ?? customer.priorityTier,
    creditLimit: customer.creditLimit,
    creditUsed: customer.creditUsed,
    overdueAmount: customer.overdueAmount,
    taxExempt: customer.taxExempt,
    poRequired: customer.poRequired,
    phone: customer.phone,
    email: customer.email,
    website: customer.website,
    billingAddress: customer.billingAddress,
    billingAddressLabel: formatAddress(customer.billingAddress),
    mailingAddress: customer.mailingAddress,
    defaultPlantId: customer.defaultPlantId,
    defaultPlantName: defaultPlant?.name ?? null,
    salesRepId: customer.salesRepId,
    parentCustomerId: customer.parentCustomerId,
    taxExemptCertNo: customer.taxExemptCertNo,
    taxExemptExpiry: customer.taxExemptExpiry,
    ytdVolumeYd: customer.ytdVolumeYd,
    lifetimeVolumeYd: customer.lifetimeVolumeYd,
    avgMarginPct: customer.avgMarginPct,
    avgSiteWaitMin: customer.avgSiteWaitMin,
    jobCount: jobCountMap.get(customer.id) ?? 0,
    notes: customer.notes,
    lastUpdateLabel: formatLastUpdate(customer.updatedAt),
  };
}

export function useCustomers() {
  const utils = trpc.useUtils();

  const customersQuery = trpc.customer.list.useQuery();
  const plantsQuery = trpc.plant.list.useQuery();
  const jobsQuery = trpc.job.list.useQuery();

  const createCustomerMut = trpc.customer.create.useMutation({
    onSuccess: () => utils.customer.list.invalidate(),
  });
  const updateCustomerMut = trpc.customer.update.useMutation({
    onSuccess: () => utils.customer.list.invalidate(),
  });
  const deleteCustomerMut = trpc.customer.delete.useMutation({
    onSuccess: () => utils.customer.list.invalidate(),
  });

  // Plant lookup
  const plantLookup = new Map<string, Plant>();
  for (const plant of plantsQuery.data ?? []) {
    plantLookup.set(plant.id, plant);
  }

  // Job count per customer
  const jobCountMap = new Map<string, number>();
  for (const job of jobsQuery.data ?? []) {
    jobCountMap.set(job.customerId, (jobCountMap.get(job.customerId) ?? 0) + 1);
  }

  const customers: CustomerConfigViewModel[] = (customersQuery.data ?? []).map((c) =>
    mapCustomerToViewModel(c, plantLookup, jobCountMap),
  );

  return {
    customers,
    plants: plantsQuery.data ?? [],
    isLoading: customersQuery.isLoading || plantsQuery.isLoading || jobsQuery.isLoading,
    error: customersQuery.error || plantsQuery.error || jobsQuery.error,
    addCustomer: (input: CustomerCreateInput) => createCustomerMut.mutateAsync(input),
    updateCustomer: (customerId: string, input: CustomerUpdateInput) =>
      updateCustomerMut.mutateAsync({ customerId, ...input }),
    deleteCustomer: (customerId: string) => deleteCustomerMut.mutateAsync({ customerId }),
  };
}
