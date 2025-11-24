import { AlertCircle, XCircle } from 'lucide-react';

interface ErrorMessageProps {
  message: string;
  type?: 'error' | 'warning';
  onDismiss?: () => void;
}

export default function ErrorMessage({ message, type = 'error', onDismiss }: ErrorMessageProps) {
  const styles = type === 'error'
    ? 'bg-red-950 border-red-800 text-red-200'
    : 'bg-yellow-950 border-yellow-800 text-yellow-200';

  const Icon = type === 'error' ? AlertCircle : AlertCircle;

  return (
    <div className={`${styles} border rounded-xl p-4 flex items-start gap-3`}>
      <Icon className="w-5 h-5 flex-shrink-0 mt-0.5" />
      <p className="flex-1 text-sm">{message}</p>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="text-current hover:opacity-70 transition-opacity"
          aria-label="Dismiss"
        >
          <XCircle className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
