import type { AreaConfigViewModel, AreaCreateInput } from "@dcop/types";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SheetFooter } from "@/components/ui/sheet";

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

interface AreaFormProps {
  area?: AreaConfigViewModel;
  onSubmit: (values: AreaCreateInput) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export function AreaForm({ area, onSubmit, onCancel, isSubmitting }: AreaFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<AreaCreateInput>({
    defaultValues: {
      name: area?.name ?? "",
      externalId: area?.externalId ?? "",
      status: area?.status ?? "active",
      description: area?.description ?? "",
      sortOrder: area?.sortOrder ?? 0,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
      <div className="space-y-2">
        <Label htmlFor="area-name">Area Name</Label>
        <Input id="area-name" placeholder="e.g. Chicago Metro" {...register("name", { required: "Name is required" })} />
        {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="area-externalId">External ID</Label>
        <Input id="area-externalId" placeholder="e.g. CHI-METRO" {...register("externalId", { required: "External ID is required" })} />
        {errors.externalId && <p className="text-sm text-destructive">{errors.externalId.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="area-status">Status</Label>
        <Controller
          name="status"
          control={control}
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="area-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="area-description">Description</Label>
        <Textarea
          id="area-description"
          placeholder="Optional description of coverage area"
          className="resize-none"
          rows={2}
          {...register("description")}
        />
      </div>
      </div>

      <SheetFooter>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : area ? "Save Changes" : "Add Area"}
        </Button>
      </SheetFooter>
    </form>
  );
}
