import { useId, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSetInventoryItem } from "./use-inventory";

interface QuantityEditorProps {
  uniqueName: string;
  name: string;
  /** Current recorded quantity; null when not tracked. */
  quantity: number | null;
}

/** Records how many you have of one item. 0 removes it from the inventory. */
export function QuantityEditor({ uniqueName, name, quantity }: QuantityEditorProps) {
  const save = useSetInventoryItem();
  const [value, setValue] = useState(quantity === null ? "" : String(quantity));
  const inputId = useId();
  const parsed = value.trim() === "" ? null : Number(value);
  const valid = parsed !== null && Number.isInteger(parsed) && parsed >= 0 && parsed <= 10_000_000;
  const changed = valid && parsed !== (quantity ?? 0);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (valid && parsed !== null) save.mutate({ uniqueName, quantity: parsed });
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <label htmlFor={inputId} className="sr-only">
        How many {name} you have
      </label>
      <Input
        id={inputId}
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={value !== "" && !valid}
        placeholder="—"
        className="h-8 w-24"
      />
      <Button type="submit" size="sm" variant="outline" disabled={!changed || save.isPending} aria-label={`Save how many ${name} you have`}>
        {save.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : "Save"}
      </Button>
      {save.isError && (
        <span role="alert" className="text-xs text-destructive">
          {save.error.message}
        </span>
      )}
    </form>
  );
}
