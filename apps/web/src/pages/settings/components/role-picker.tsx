import type { Role } from "@dcop/types";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface RolePickerProps {
  roles: Role[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  error?: string;
}

export function RolePicker({ roles, value, onChange, disabled, error }: RolePickerProps) {
  function toggleRole(roleId: string, checked: boolean) {
    if (checked) {
      onChange(Array.from(new Set([...value, roleId])));
      return;
    }

    onChange(value.filter((current) => current !== roleId));
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border bg-card p-4">
        {roles.length === 0 ? (
          <p className="text-sm text-muted-foreground">No roles are available for this tenant yet.</p>
        ) : (
          <div className="space-y-3">
            {roles.map((role) => (
              <label key={role.id} className="flex items-start gap-3">
                <Checkbox
                  checked={value.includes(role.id)}
                  disabled={disabled}
                  onCheckedChange={(checked) => toggleRole(role.id, checked === true)}
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Label className="text-sm font-medium">{role.name}</Label>
                    <span className="text-xs text-muted-foreground">{role.slug}</span>
                  </div>
                  {role.description && (
                    <p className="text-xs text-muted-foreground">{role.description}</p>
                  )}
                </div>
              </label>
            ))}
          </div>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
