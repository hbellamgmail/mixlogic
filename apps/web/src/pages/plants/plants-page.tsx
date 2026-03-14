import type { PlantConfigViewModel, PlantCreateInput } from "@dcop/types";
import { useState } from "react";
import { Factory, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePlants } from "@/hooks/use-plants";
import { PlantForm } from "./components/plant-form";

const statusBadgeVariant = {
  online: "success",
  maintenance: "warning",
  offline: "danger",
} as const;

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function PlantsPage() {
  const { plants, addPlant, updatePlant } = usePlants();
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<PlantConfigViewModel | null>(null);

  function handleAdd(values: PlantCreateInput) {
    addPlant(values);
    setAddOpen(false);
    toast.success("Plant added.");
  }

  function handleUpdate(values: PlantCreateInput) {
    if (!editing) return;
    updatePlant(editing.id, values);
    setEditing(null);
    toast.success("Plant updated.");
  }

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Plants</h1>
            <p className="text-sm text-muted-foreground">
              Manage your batch plant registry.
            </p>
          </div>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Plant
          </Button>
        </div>

        {/* Empty state */}
        {plants.length === 0 && (
          <Card className="flex flex-col items-center justify-center py-16 text-center">
            <Factory className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">No plants yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your first batch plant to get started.
            </p>
          </Card>
        )}

        {/* Table */}
        {plants.length > 0 && (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>External ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Last Updated</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {plants.map((plant) => (
                  <TableRow key={plant.id}>
                    <TableCell className="font-medium">{plant.name}</TableCell>
                    <TableCell className="text-muted-foreground">{plant.externalId}</TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant[plant.status]}>
                        {capitalize(plant.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{plant.locationLabel}</TableCell>
                    <TableCell className="text-muted-foreground">{plant.lastUpdateLabel}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(plant)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      {/* Add dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Plant</DialogTitle>
            <DialogDescription>Register a new batch plant.</DialogDescription>
          </DialogHeader>
          <PlantForm onSubmit={handleAdd} onCancel={() => setAddOpen(false)} />
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Plant</DialogTitle>
            <DialogDescription>Update plant details.</DialogDescription>
          </DialogHeader>
          {editing && (
            <PlantForm
              key={editing.id}
              plant={editing}
              onSubmit={handleUpdate}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
