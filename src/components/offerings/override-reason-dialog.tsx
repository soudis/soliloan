'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface OverrideReasonDialogProps {
  open: boolean;
  title: string;
  description: ReactNode;
  isSaving?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}

/** Asks for the reason to save despite an AltFG block; the reason goes to the audit log. */
export function OverrideReasonDialog({
  open,
  title,
  description,
  isSaving,
  onCancel,
  onConfirm,
}: OverrideReasonDialogProps) {
  const t = useTranslations('dashboard.offerings.override');
  const [reason, setReason] = useState('');

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setReason('');
          onCancel();
        }
      }}
    >
      <AlertDialogContent className="max-h-[90vh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 text-left text-sm text-muted-foreground">{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2">
          <Label htmlFor="override-reason">{t('reasonLabel')}</Label>
          <Textarea
            id="override-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={t('reasonPlaceholder')}
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSaving}>{t('cancel')}</AlertDialogCancel>
          <AlertDialogAction
            disabled={isSaving || reason.trim().length === 0}
            onClick={(event) => {
              event.preventDefault();
              void onConfirm(reason.trim());
            }}
          >
            {t('confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
