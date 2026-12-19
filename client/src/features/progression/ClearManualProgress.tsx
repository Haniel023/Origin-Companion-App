import { useState } from "react";
import { Eraser, Loader2 } from "lucide-react";

import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useClearManualProgress } from "./use-progression";

/** Deletes every manual mastery, Star Chart and quest entry after confirmation. */
export function ClearManualProgressButton() {
  const [open, setOpen] = useState(false);
  const [removed, setRemoved] = useState<number | null>(null);
  const clear = useClearManualProgress();

  return (
    <div className="space-y-2 pt-1">
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) clear.reset();
        }}
      >
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Eraser aria-hidden="true" />
            Clear manual progress…
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear manual progress?</DialogTitle>
            <DialogDescription>
              This deletes every mastery, Star Chart and quest entry you marked by hand. Evidence from your profile is not
              affected.
            </DialogDescription>
          </DialogHeader>
          {clear.isError && <InlineAlert tone="error">{clear.error.message}</InlineAlert>}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={clear.isPending}
              onClick={() =>
                clear.mutate(undefined, {
                  onSuccess: (result) => {
                    setRemoved(result.removed);
                    setOpen(false);
                  },
                })
              }
            >
              {clear.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
              Clear entries
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {removed !== null && (
        <InlineAlert tone="success">
          Cleared {removed} manual {removed === 1 ? "entry" : "entries"}.
        </InlineAlert>
      )}
    </div>
  );
}
