import type { PlannedObjective, VerificationTask } from "@origin-companion/shared";
import { Link } from "react-router";

import { formatNumber } from "@/utils/format";

interface VerificationTasksProps {
  tasks: VerificationTask[];
  byId: Map<string, PlannedObjective>;
  onSelect: (id: string) => void;
}

const VISIBLE = 6;

/** Checks that would turn unknown requirements into known ones, so ranking gets more accurate. */
export function VerificationTasks({ tasks, byId, onSelect }: VerificationTasksProps) {
  if (tasks.length === 0) {
    return <p className="text-sm text-muted-foreground">Every requirement the planner checks is known.</p>;
  }

  return (
    <div className="space-y-2">
      <ul className="space-y-2 text-sm" aria-label="Verification tasks">
        {tasks.slice(0, VISIBLE).map((task) => (
          <li key={`${task.action}:${task.key ?? task.label}`} className="flex flex-col gap-0.5">
            <span className="leading-snug">{task.label}</span>
            <TaskAction task={task} byId={byId} onSelect={onSelect} />
          </li>
        ))}
      </ul>
      {tasks.length > VISIBLE && (
        <p className="text-xs text-muted-foreground">
          And {formatNumber(tasks.length - VISIBLE)} more; they show up in each objective's details.
        </p>
      )}
    </div>
  );
}

function TaskAction({ task, byId, onSelect }: { task: VerificationTask; byId: Map<string, PlannedObjective>; onSelect: (id: string) => void }) {
  const className = "w-fit text-xs text-cyan underline-offset-2 hover:underline";

  if (task.action === "quest") {
    return (
      <Link to="/star-chart?tab=quests" className={className}>
        Open the quest log
      </Link>
    );
  }
  if (task.action === "profile") {
    return (
      <Link to="/settings" className={className}>
        Account settings
      </Link>
    );
  }
  if (task.key && byId.has(task.key)) {
    return (
      <button type="button" onClick={() => onSelect(task.key!)} className={`${className} text-left`}>
        Open the objective
      </button>
    );
  }
  return null;
}
