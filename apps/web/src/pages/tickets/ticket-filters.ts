import type { TicketListViewModel } from "@dcop/types";

import { matchesFilter } from "@/components/filter-bar";
import type { FilterDimension, FilterState } from "@/components/faceted-filter";

const PHASE_OPTIONS = [
  { value: "pre_dispatch", label: "Pre-Dispatch" },
  { value: "at_plant", label: "At Plant" },
  { value: "in_transit", label: "In Transit" },
  { value: "on_site", label: "On Site" },
  { value: "returning", label: "Returning" },
  { value: "terminal", label: "Terminal" },
] as const;

const STATUS_OPTIONS = [
  { value: "scheduled", label: "Scheduled" },
  { value: "assigned", label: "Assigned" },
  { value: "batching", label: "Batching" },
  { value: "loaded", label: "Loaded" },
  { value: "in_transit", label: "In Transit" },
  { value: "at_site", label: "At Site" },
  { value: "pouring", label: "Pouring" },
  { value: "washing", label: "Washing" },
  { value: "returning", label: "Returning" },
  { value: "at_plant", label: "At Plant" },
  { value: "completed", label: "Completed" },
] as const;

const BILLING_OPTIONS = [
  { value: "unbilled", label: "Unbilled" },
  { value: "ready_to_bill", label: "Ready to Bill" },
  { value: "billed", label: "Billed" },
  { value: "partially_billed", label: "Partially Billed" },
  { value: "credit_issued", label: "Credit Issued" },
  { value: "not_billable", label: "Not Billable" },
  { value: "write_off", label: "Write Off" },
  { value: "review_required", label: "Review Required" },
] as const;

export function buildTicketFilterDimensions(tickets: TicketListViewModel[]): FilterDimension[] {
  const plantNames = [...new Set(tickets.map((ticket) => ticket.plantName))].sort();
  const truckNumbers = [...new Set(tickets.map((ticket) => ticket.truckNumber).filter(Boolean) as string[])].sort();
  const driverNames = [...new Set(tickets.map((ticket) => ticket.driverName).filter(Boolean) as string[])].sort();

  return [
    { key: "phase", label: "Phase", options: [...PHASE_OPTIONS] },
    { key: "status", label: "Status", options: [...STATUS_OPTIONS] },
    {
      key: "plant",
      label: "Plant",
      options: plantNames.map((name) => ({ value: name, label: name })),
      searchable: plantNames.length > 6,
    },
    {
      key: "truck",
      label: "Truck",
      options: truckNumbers.map((number) => ({ value: number, label: number })),
      searchable: truckNumbers.length > 6,
    },
    {
      key: "driver",
      label: "Driver",
      options: driverNames.map((name) => ({ value: name, label: name })),
      searchable: driverNames.length > 6,
    },
    { key: "billing", label: "Billing", options: [...BILLING_OPTIONS] },
  ];
}

export function filterTickets(
  tickets: TicketListViewModel[],
  filters: FilterState,
  searchQuery: string,
): TicketListViewModel[] {
  let result = tickets.filter(
    (ticket) =>
      matchesFilter(filters.phase, ticket.statusPhase) &&
      matchesFilter(filters.status, ticket.status) &&
      matchesFilter(filters.plant, ticket.plantName) &&
      matchesFilter(filters.truck, ticket.truckNumber ?? "") &&
      matchesFilter(filters.driver, ticket.driverName ?? "") &&
      matchesFilter(filters.billing, ticket.billingStatus),
  );

  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase();
    result = result.filter((ticket) => matchesTicketSearch(ticket, query));
  }

  return result;
}

function matchesTicketSearch(ticket: TicketListViewModel, query: string): boolean {
  return (
    ticket.ticketNumber.toLowerCase().includes(query) ||
    ticket.orderNumber.toLowerCase().includes(query) ||
    ticket.customerName.toLowerCase().includes(query) ||
    (ticket.projectCode ?? "").toLowerCase().includes(query) ||
    ticket.plantName.toLowerCase().includes(query) ||
    ticket.mixName.toLowerCase().includes(query) ||
    (ticket.truckNumber ?? "").toLowerCase().includes(query) ||
    (ticket.driverName ?? "").toLowerCase().includes(query)
  );
}
