import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";

/** Shows a message instead of a blank page if a component crashes or fails to download. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="text-2xl">This page stopped working</h1>
        <p className="mt-2 mb-6 text-muted">Reload to continue. Your saved tasks and notes are safe.</p>
        <Button onClick={() => location.reload()}>Reload page</Button>
      </div>
    );
  }
}
