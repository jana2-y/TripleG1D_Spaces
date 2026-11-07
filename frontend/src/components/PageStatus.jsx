import { TriangleAlert } from 'lucide-react';
import '../styles/status.css';

// Shows a loading spinner, or an error message with a "Try again" button.
// Renders nothing when neither is set.
export default function PageStatus({ loading, error, onRetry }) {
  if (loading) {
    return (
      <div className="page-status" role="status">
        <span className="page-status__spinner" aria-hidden="true" />
        <p>Loading…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-status" role="alert">
        <TriangleAlert size={30} strokeWidth={1.8} color="var(--maroon)" />
        <p>Something went wrong.</p>
        <p>{error.message}</p>
        {onRetry && (
          <button type="button" className="btn btn--maroon" onClick={onRetry}>Try again</button>
        )}
      </div>
    );
  }

  return null;
}
