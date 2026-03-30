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

interface GenerateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerate: (templateIds: string[], startDate: string, endDate: string) => Promise<unknown>;
  isGenerating: boolean;
}

export function GenerateDialog({ open, onOpenChange, onGenerate, isGenerating }: GenerateDialogProps) {
  const [templateIds, setTemplateIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const templatesQuery = trpc.schedule.listTemplates.useQuery(undefined, { enabled: open });
  const templates = templatesQuery.data ?? [];

  const handleSubmit = async () => {
    if (templateIds.length === 0 || !startDate || !endDate) return;
    await onGenerate(templateIds, startDate, endDate);
    onOpenChange(false);
    setTemplateIds([]);
    setStartDate("");
    setEndDate("");
  };

  const toggleTemplate = (templateId: string, checked: boolean) => {
    setTemplateIds((prev) =>
      checked ? Array.from(new Set([...prev, templateId])) : prev.filter((id) => id !== templateId),
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apply Roster Templates</DialogTitle>
          <DialogDescription>
            Apply roster templates across the selected week without overwriting manual schedule edits.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Roster Templates</Label>
            <div className="max-h-48 space-y-2 overflow-y-auto rounded-md border p-3">
              {templates.map((template) => (
                <label key={template.id} className="flex items-center justify-between gap-3 text-sm">
                  <span>{template.name}</span>
                  <input
                    type="checkbox"
                    checked={templateIds.includes(template.id)}
                    onChange={(event) => toggleTemplate(template.id, event.target.checked)}
                  />
                </label>
              ))}
              {templates.length === 0 && (
                <p className="text-xs text-muted-foreground">No active roster templates available.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Date</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>End Date</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>

          {startDate && endDate && startDate <= endDate && (
            <p className="text-xs text-muted-foreground">
              Will generate assignments for {Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1} day(s).
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={isGenerating || templateIds.length === 0 || !startDate || !endDate || startDate > endDate}
            onClick={handleSubmit}
          >
            {isGenerating ? "Applying..." : "Apply"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
