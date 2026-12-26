/**
 * A part of the page whose request failed. It says so, and offers to ask again,
 * rather than falling through to its empty state: "Not shared with anyone" read
 * after a failed request is a false statement about her data (review UX-2).
 */
import { Alert, Button } from "@/components/ui/primitives";
import { ApiError } from "@/lib/errors";

export function LoadFailed({
  what,
  error,
  retry,
}: {
  what: string;
  error: unknown;
  retry: () => unknown;
}) {
  return (
    <Alert tone="danger" title={`Could not load ${what}`}>
      <p>
        {error instanceof ApiError ? error.userMessage() : "The request did not complete."}
      </p>
      <Button variant="secondary" size="sm" className="mt-2" onClick={() => void retry()}>
        Try again
      </Button>
    </Alert>
  );
}
