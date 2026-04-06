import { MoreHorizontal } from "lucide-react";

import type { TenantMemberViewModel } from "@dcop/types";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MembershipStatusBadge } from "./membership-status-badge";

interface MemberTableProps {
  members: TenantMemberViewModel[];
  canManagePeople: boolean;
  onSelectMember: (membershipId: string) => void;
  onCopyLoginUrl: (member: TenantMemberViewModel) => void;
  emptyTitle: string;
  emptyMessage: string;
}

export function MemberTable({
  members,
  canManagePeople,
  onSelectMember,
  onCopyLoginUrl,
  emptyTitle,
  emptyMessage,
}: MemberTableProps) {
  if (members.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <h3 className="text-base font-semibold">{emptyTitle}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Person</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Roles</TableHead>
          <TableHead>Plant Access</TableHead>
          <TableHead>Invited</TableHead>
          <TableHead>Accepted</TableHead>
          <TableHead className="w-[56px]" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((member) => (
          <TableRow key={member.membershipId}>
            <TableCell>
              <div className="space-y-1">
                <p className="font-medium">{member.name}</p>
                <p className="text-xs text-muted-foreground">{member.email}</p>
              </div>
            </TableCell>
            <TableCell>
              <MembershipStatusBadge label={member.statusLabel} tone={member.statusTone} />
            </TableCell>
            <TableCell className="max-w-[240px] text-sm text-muted-foreground">
              {member.rolesLabel}
            </TableCell>
            <TableCell className="max-w-[260px] text-sm text-muted-foreground">
              {member.plantScopeLabel}
            </TableCell>
            <TableCell className="text-sm text-muted-foreground">{member.invitedAtLabel}</TableCell>
            <TableCell className="text-sm text-muted-foreground">
              {member.acceptedAtLabel ?? "Not yet"}
            </TableCell>
            <TableCell className="text-right">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Open actions for ${member.name}`}>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => onSelectMember(member.membershipId)}>
                    View details
                  </DropdownMenuItem>
                  {canManagePeople && member.status === "pending" && (
                    <DropdownMenuItem onSelect={() => onCopyLoginUrl(member)}>
                      Copy login URL
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
