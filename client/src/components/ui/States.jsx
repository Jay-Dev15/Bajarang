import { WifiOff, RefreshCw } from 'lucide-react';
import Button from './Button';

// Loading states use the skeletons in ./Skeleton.jsx.

export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {Icon && (
        <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-surface-2 text-muted">
          <Icon className="size-7" />
        </div>
      )}
      <h3 className="text-[17px] font-semibold">{title}</h3>
      {message && <p className="mt-1 max-w-xs text-[15px] text-muted">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <EmptyState
      icon={WifiOff}
      title="માહિતી લાવી શકાઈ નહીં"
      message={message}
      action={
        onRetry && (
          <Button variant="secondary" icon={RefreshCw} onClick={onRetry}>
            ફરી પ્રયાસ કરો
          </Button>
        )
      }
    />
  );
}
