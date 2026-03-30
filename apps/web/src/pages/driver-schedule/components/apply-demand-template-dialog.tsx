import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";

interface ApplyDemandTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (templateId: string, startDate: string, endDate: string) => Promise<unknown>;
  isApplying: boolean;
}

export function ApplyDemandTemplateDialog({
  open,
  onOpenChange,
  onApply,
  isApplying,
}: ApplyDemandTemplateDialogProps) {
  const [templateId, setTemplateId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const templatesQuery = trpc.schedule.listDemandTemplates.useQuery(undefined, { enabled: open });
  const templates = templatesQuery.data ?? [];

  const handleSubmit = async () => {
    if (!templateId || !startDate || !endDate) return;
    await onApply(templateId, startDate, endDate);
    onOpenChange(false);
    setTemplateId("");
    setStartDate("");
    setEndDate("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Apply Demand Template</DialogTitle>
          <DialogDescription>
            Apply a recurring plant demand template to the selected week without overwriting manual demand changes.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Demand Template</Label>
            <select
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
            >
              <option value="">Select a template...</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>{template.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Date</Label>
              <Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>End Date</Label>
              <Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={isApplying || !templateId || !startDate || !endDate || startDate > endDate}
            onClick={handleSubmit}
          >
            {isApplying ? "Applying..." : "Apply"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
