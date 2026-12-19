import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import { LoadingState } from "./LoadingState";

describe("EmptyState", () => {
  it("shows the action only when both a label and a handler are given", () => {
    const { rerender } = render(<EmptyState title="Nothing here" actionLabel="Add" />);
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<EmptyState title="Nothing here" onAction={() => {}} />);
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<EmptyState title="Nothing here" actionLabel="Add" onAction={() => {}} />);
    expect(screen.getByRole("button", { name: "Add" })).toBeTruthy();
  });

  it("calls the action handler", async () => {
    const onAction = vi.fn();
    render(<EmptyState title="Nothing here" actionLabel="Add" onAction={onAction} />);

    await userEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(onAction).toHaveBeenCalledOnce();
  });
});

describe("ErrorState", () => {
  it("is announced as an alert and offers retry only with a handler", async () => {
    const onRetry = vi.fn();
    const { rerender } = render(<ErrorState title="Failed" />);

    expect(screen.getByRole("alert").textContent).toContain("Failed");
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<ErrorState title="Failed" onRetry={onRetry} />);
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("LoadingState", () => {
  it("is announced as a status", () => {
    render(<LoadingState title="Synchronizing" />);
    expect(screen.getByRole("status").textContent).toContain("Synchronizing");
  });
});

describe("StatusBadge", () => {
  it("renders its label with a decorative dot", () => {
    const { container } = render(<StatusBadge status="success" label="Online" pulse />);

    expect(screen.getByText("Online")).toBeTruthy();
    expect(container.querySelector("[aria-hidden='true']")?.className).toContain("animate-status-pulse");
  });
});
