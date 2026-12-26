import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/src/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-label text-label-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-light-primary dark:bg-royal-blue text-white hover:bg-royal-blue dark:hover:bg-sky-blue dark:hover:text-admin-navy shadow-sm shadow-royal-blue/20',
        secondary:
          'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant/70 dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high',
        outline:
          'border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container',
        ghost:
          'bg-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface',
        danger:
          'bg-light-error dark:bg-red-600 text-white hover:opacity-90',
        white:
          'bg-white text-light-primary hover:bg-light-surface-container-low shadow-lg',
      },
      size: {
        sm: 'h-9 px-3 text-xs',
        md: 'h-10 px-4 py-2 text-sm',
        lg: 'h-12 px-6 py-3 text-sm',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-xl bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-low/85 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 shadow-sm',
        className,
      )}
      {...props}
    />
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full rounded-md bg-light-surface-container/70 dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-md bg-light-surface-container/70 dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full rounded-md bg-light-surface-container/70 dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-sm text-light-on-surface dark:text-dark-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn('font-label text-label-md text-light-on-surface dark:text-dark-on-surface', className)}
      {...props}
    />
  );
}

export function StatusText({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const s = status.toLowerCase();
  let tone = 'text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container dark:bg-dark-surface-container';
  if (s === 'completed' || s === 'approved' || s === 'active' || s === 'resolved' || s === 'success') {
    tone = 'text-on-success-container bg-success-container dark:text-emerald-200 dark:bg-emerald-950/70';
  } else if (s === 'pending' || s === 'in_progress' || s === 'warning') {
    tone = 'text-on-warning-container bg-warning-container dark:text-amber-200 dark:bg-amber-950/70';
  } else if (s === 'rejected' || s === 'blocked' || s === 'flagged' || s === 'error') {
    tone = 'text-light-on-error-container bg-light-error-container dark:text-red-200 dark:bg-red-950/70';
  } else if (s === 'open' || s === 'registered' || s === 'info') {
    tone = 'text-light-on-secondary-container bg-light-secondary-container dark:text-blue-200 dark:bg-blue-950/70';
  }
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-label capitalize whitespace-nowrap',
        tone,
        className,
      )}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high',
        className,
      )}
    />
  );
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-admin-navy/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4">
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {title}
          </h3>
          {description && (
            <p className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {description}
            </p>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
