import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-label text-label-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-blue focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer shrink-0',
  {
    variants: {
      variant: {
        primary:
          'lg-btn-shine lg-magnetic classic-3d-btn bg-gradient-to-br from-light-primary via-royal-blue to-bright-blue dark:from-royal-blue dark:to-bright-blue text-white hover:brightness-110',
        secondary:
          'lg-btn-shine classic-3d-btn-secondary bg-light-surface-container/90 dark:bg-dark-surface-container/95 text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant/85 dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high',
        outline:
          'lg-btn-shine classic-3d-btn-secondary border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container/90 dark:hover:bg-dark-surface-container hover:border-royal-blue/40 dark:hover:border-sky-blue/40',
        ghost:
          'bg-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container/80 dark:hover:bg-dark-surface-container/80 hover:text-light-on-surface dark:hover:text-dark-on-surface',
        danger:
          'lg-btn-shine classic-3d-btn bg-gradient-to-br from-light-error to-red-600 text-white hover:brightness-110',
        white:
          'lg-btn-shine lg-magnetic classic-3d-btn-secondary bg-white/95 text-light-primary hover:bg-white',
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

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'lg-glass-card classic-3d-surface rounded-2xl bg-light-surface-container-lowest/96 dark:bg-dark-surface-container-low/95 border border-light-outline-variant/70 dark:border-dark-outline-variant/75 text-light-on-surface dark:text-dark-on-surface',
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
        'classic-3d-inset w-full rounded-lg bg-light-surface-container/72 dark:bg-dark-surface-container/90 border border-light-outline-variant/85 dark:border-dark-outline-variant px-3.5 py-2.5 text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus-visible:outline-none focus-visible:border-royal-blue dark:focus-visible:border-sky-blue focus-visible:ring-2 focus-visible:ring-royal-blue/40 transition-colors',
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
        'classic-3d-inset w-full rounded-lg bg-light-surface-container/72 dark:bg-dark-surface-container/90 border border-light-outline-variant/85 dark:border-dark-outline-variant px-3.5 py-2.5 text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus-visible:outline-none focus-visible:border-royal-blue dark:focus-visible:border-sky-blue focus-visible:ring-2 focus-visible:ring-royal-blue/40 transition-colors',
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
        'classic-3d-inset w-full rounded-lg bg-light-surface-container/72 dark:bg-dark-surface-container/90 border border-light-outline-variant/85 dark:border-dark-outline-variant px-3.5 py-2.5 text-sm text-light-on-surface dark:text-dark-on-surface focus-visible:outline-none focus-visible:border-royal-blue dark:focus-visible:border-sky-blue focus-visible:ring-2 focus-visible:ring-royal-blue/40 transition-colors',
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
  if (s === 'completed' || s === 'approved' || s === 'active' || s === 'resolved' || s === 'success' || s === 'verified') {
    tone = 'text-on-success-container bg-success-container dark:text-emerald-200 dark:bg-emerald-950/70';
  } else if (s === 'pending' || s === 'pending_verification' || s === 'in_progress' || s === 'warning' || s === 'correction_requested') {
    tone = 'text-orange-800 bg-orange-100 dark:text-orange-200 dark:bg-orange-950/70';
  } else if (s === 'under_review') {
    tone = 'text-blue-800 bg-blue-100 dark:text-blue-200 dark:bg-blue-950/70';
  } else if (s === 'rejected' || s === 'verification_rejected' || s === 'blocked' || s === 'flagged' || s === 'error' || s === 'revoked' || s === 'failed') {
    tone = 'text-light-on-error-container bg-light-error-container dark:text-red-200 dark:bg-red-950/70';
  } else if (s === 'refunded' || s === 'open' || s === 'registered' || s === 'info') {
    tone = 'text-light-on-secondary-container bg-light-secondary-container dark:text-blue-200 dark:bg-blue-950/70';
  } else if (s === 'replaced' || s === 'expired' || s === 'archived' || s === 'unverified' || s === 'ended') {
    tone = 'text-slate-700 bg-slate-200/80 dark:text-slate-300 dark:bg-slate-800/80';
  }
  const isLivePending = s === 'pending' || s === 'pending_verification' || s === 'in_progress' || s === 'under_review';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-label capitalize whitespace-nowrap border border-current/10',
        tone,
        className,
      )}
    >
      {isLivePending && (
        <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" aria-hidden="true" />
      )}
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'lg-shimmer rounded-lg',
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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-admin-navy/70 p-4"
          role="dialog"
          aria-modal="true"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="lg-glass-card w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-light-surface-container-lowest/98 dark:bg-dark-surface-container-low/98 border border-light-outline-variant/80 dark:border-sky-blue/25 p-6 shadow-[0_24px_60px_-18px_rgba(8,15,29,0.55)] text-light-on-surface dark:text-dark-on-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  {title}
                </h3>
                {description && (
                  <p className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
