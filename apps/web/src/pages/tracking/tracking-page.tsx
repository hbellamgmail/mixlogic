import { Radar } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export function TrackingPage() {
  const { trackingCode } = useParams();

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <Radar className="h-4 w-4" />
          Customer tracking preview
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl">Load {trackingCode ?? "unknown"}</CardTitle>
            <CardDescription>
              Public tracking page for customer visibility into delivery status.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border bg-muted/20 p-4">
                <p className="text-sm font-medium text-foreground">ETA</p>
                <p className="mt-2 text-2xl font-semibold text-foreground">10:03 AM</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Truck 214 is on the way to Meadow Tower Core.
                </p>
              </div>
              <div className="rounded-lg border bg-muted/20 p-4">
                <p className="text-sm font-medium text-foreground">Driver</p>
                <div className="mt-3 flex items-center gap-3">
                  <Avatar>
                    <AvatarFallback>MO</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium text-foreground">M. Ortega</p>
                    <p className="text-sm text-muted-foreground">Truck 214</p>
                  </div>
                </div>
              </div>
            </div>
            <Separator />
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <Link to="/dispatch">Return to app</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
