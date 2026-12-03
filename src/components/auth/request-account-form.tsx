'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useQueryState } from 'nuqs';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { requestAccountAction } from '@/actions/auth';
import { FormField } from '@/components/form/form-field';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { PROJECT_ID_KEY, projectIdParser } from '@/lib/params';
import { emailSchemaRequired } from '@/lib/schemas/common';

const formSchema = z.object({
  email: emailSchemaRequired,
});

type FormValues = z.infer<typeof formSchema>;

/** The lender email puts the address in the fragment (`#email=…`), which never reaches a server. */
function emailFromFragment(): string {
  const hash = window.location.hash.replace(/^#/, '');
  return new URLSearchParams(hash).get('email')?.trim() ?? '';
}

export function RequestAccountForm() {
  const t = useTranslations('auth');
  const [projectId] = useQueryState(PROJECT_ID_KEY, projectIdParser);
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
    },
  });

  useEffect(() => {
    const email = emailFromFragment();
    if (email) form.setValue('email', email);
  }, [form]);

  const onSubmit = async (data: FormValues) => {
    setIsLoading(true);
    try {
      const result = await requestAccountAction({ email: data.email, projectId: projectId || null });
      if (result?.data?.success) {
        toast.success(t('requestAccount.success'));
      } else {
        toast.error(t('requestAccount.error'));
      }
    } catch (error) {
      console.error('Error requesting an account:', error);
      toast.error(t('requestAccount.error'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          name="email"
          label={t('login.email')}
          placeholder={t('login.email')}
          type="email"
          autoComplete="email"
        />
        <div className="flex items-center justify-between">
          <Link href="/auth/login" className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
            {t('forgotPassword.backToLogin')}
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? t('requestAccount.submitting') : t('requestAccount.submit')}
        </Button>
      </form>
    </Form>
  );
}
