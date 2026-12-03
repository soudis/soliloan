'use client';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { RequestAccountForm } from '@/components/auth/request-account-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function RequestAccountPage() {
  const t = useTranslations('auth');

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-center text-3xl font-bold tracking-tight text-gray-900">{t('requestAccount.title')}</h2>
        <p className="mt-2 text-center text-sm text-gray-600">{t('requestAccount.description')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('requestAccount.title')}</CardTitle>
          <CardDescription>{t('requestAccount.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {/* The form reads the query (nuqs uses useSearchParams), which needs a Suspense boundary when prerendered. */}
          <Suspense>
            <RequestAccountForm />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
