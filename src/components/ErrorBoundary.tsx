import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button, Card } from '@/src/components/ui/primitives';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    let display = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message);
      if (parsed && parsed.error) {
        display = `${parsed.error}${parsed.path ? ` (${parsed.operationType} on ${parsed.path})` : ''}`;
      }
    } catch {
      // plain text error
    }
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-light-background dark:bg-dark-background">
        <Card className="max-w-md w-full p-6 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-light-error-container dark:bg-red-950/70 flex items-center justify-center text-light-error dark:text-red-300">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Something went wrong
          </h2>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-words">
            {display}
          </p>
          <Button onClick={() => window.location.reload()}>
            <RotateCcw className="w-4 h-4" />
            Reload Application
          </Button>
        </Card>
      </div>
    );
  }
}
