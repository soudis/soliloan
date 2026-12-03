'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLoanTemplate } from './loan-template-context';

const CUSTOM = 'custom';

/** Picks the Kreditvorlage of a Kredit, or "Individuell". Hidden when the project has none. */
export function LoanTemplateSelect() {
  const t = useTranslations('dashboard.loans.new.form');
  const { control } = useFormContext();
  const { templates, template, differs, selectTemplate } = useLoanTemplate();

  if (templates.length === 0) return null;

  const sortedTemplates = [...templates].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-2">
      <FormField
        control={control}
        name="loanTemplateId"
        render={() => (
          <FormItem>
            <FormLabel>{t('loanTemplate')}</FormLabel>
            <Select
              value={template?.id ?? CUSTOM}
              onValueChange={(value) => selectTemplate(value === CUSTOM ? null : value)}
            >
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent position="popper" className="max-h-[300px]">
                {sortedTemplates.map((candidate) => (
                  <SelectItem key={candidate.id} value={candidate.id}>
                    {candidate.name}
                  </SelectItem>
                ))}
                <SelectSeparator />
                <SelectItem value={CUSTOM}>{t('loanTemplateCustom')}</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      {differs && (
        <Alert>
          <TriangleAlert className="h-4 w-4" aria-hidden="true" />
          <AlertDescription className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>{t('loanTemplateDiffers')}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => selectTemplate(template?.id ?? null)}>
              {t('loanTemplateApply')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
