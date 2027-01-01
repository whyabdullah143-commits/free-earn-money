import React from 'react';
import { ShieldAlert, ArrowRight, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '@/src/context/AppContext';
import { Button } from '@/src/components/ui/primitives';

export const UnverifiedPopup: React.FC = () => {
  const { showUnverifiedPopup, dismissUnverifiedPopup, openProfileVerification } = useApp();

  return (
    <AnimatePresence>
      {showUnverifiedPopup && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-admin-navy/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kyc-popup-heading"
          onClick={dismissUnverifiedPopup}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-2xl space-y-5 relative"
          >
            <button
              type="button"
              onClick={dismissUnverifiedPopup}
              aria-label="Close verification popup"
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-orange-100 dark:bg-orange-950/60 border border-orange-300/60 dark:border-orange-800 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6 text-orange-600 dark:text-orange-400" />
            </div>

            <div className="space-y-2 pr-6">
              <h2
                id="kyc-popup-heading"
                className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface"
              >
                Your Account Is Unverified
              </h2>
              <p className="text-sm leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Please verify your identity to activate earning plans and unlock eligible account features. Complete your account verification by submitting the required information.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
              <Button variant="secondary" onClick={dismissUnverifiedPopup} className="w-full sm:w-auto justify-center">
                Maybe Later
              </Button>
              <Button
                onClick={() => {
                  dismissUnverifiedPopup();
                  openProfileVerification();
                }}
                className="w-full sm:w-auto justify-center"
              >
                Verify Now
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
