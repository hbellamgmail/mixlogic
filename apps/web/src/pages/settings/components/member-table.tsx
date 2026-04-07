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
}

export function MemberTable({
  members,
  canManagePeople,
  onSelectMember,
  onCopyLoginUrl,
}: MemberTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Person</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="hidden md:table-cell">Roles</TableHead>
          <TableHead className="hidden lg:table-cell">Plant Access</TableHead>
          <TableHead className="hidden lg:table-cell">Invited</TableHead>
          <TableHead className="hidden xl:table-cell">Accepted</TableHead>
          <TableHead className="w-[56px]" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((member) => (
          <TableRow key={member.membershipId}>
            <TableCell>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => onSelectMember(member.membershipId)}
                  className="text-left font-medium hover:underline"
                >
                  {member.name}
                </button>
                <p className="text-xs text-muted-foreground">{member.email}</p>
              </div>
            </TableCell>
            <TableCell>
              <MembershipStatusBadge label={member.statusLabel} tone={member.statusTone} />
            </TableCell>
            <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
              {member.rolesLabel}
            </TableCell>
            <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
              {member.plantScopeLabel}
            </TableCell>
            <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">{member.invitedAtLabel}</TableCell>
            <TableCell className="hidden xl:table-cell text-sm text-muted-foreground">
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
