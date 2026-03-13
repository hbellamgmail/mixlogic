import type { CopilotDecision, SuggestionViewModel } from "@dcop/types";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toneToBadgeVariant } from "@/lib/tone";

function RecommendationActions({
  itemId,
  onDecision,
}: {
  itemId: string;
  onDecision: (itemId: string, action: CopilotDecision) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => onDecision(itemId, "approve")} size="sm">
        Approve
      </Button>
      <Button onClick={() => onDecision(itemId, "edit")} size="sm" variant="outline">
        Edit
      </Button>
      <Button onClick={() => onDecision(itemId, "dismiss")} size="sm" variant="ghost">
        Dismiss
      </Button>
    </div>
  );
}

export function RecommendationCard({
  item,
  onDecision,
}: {
  item: SuggestionViewModel;
  onDecision?: (itemId: string, action: CopilotDecision) => void;
}) {
  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{item.category}</p>
            <CardTitle className="mt-2 text-xl">{item.title}</CardTitle>
            <CardDescription className="mt-2">Job {item.jobCode}</CardDescription>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Badge variant={toneToBadgeVariant(item.priorityTone)}>{item.priorityTone}</Badge>
            <Badge variant="secondary">{item.confidenceLabel} confidence</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-sm font-medium text-foreground">Reason</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.reasoning}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">Impact</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.impact}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">Recommended action</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.recommendedAction}</p>
        </div>
        {onDecision ? <RecommendationActions itemId={item.id} onDecision={onDecision} /> : null}
      </CardContent>
    </Card>
  );
}
