'use client';

import { type Change, type View, ViewType } from '@prisma/client';
import type { ColumnDef, Row } from '@tanstack/react-table';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataTable } from '@/components/ui/data-table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { AuditContext } from '@/lib/audit-trail';
import { useProjectHref } from '@/lib/hooks/use-project-href';
import { createColumn } from '@/lib/table-column-utils';
import { formatPercentage } from '@/lib/utils';

interface LogbookTableProps {
  changes: Change[];
  views: View[];
}

export function LogbookTable({ changes, views }: LogbookTableProps) {
  const t = useTranslations('logbook');
  const projectHref = useProjectHref();
  const [selectedChange, setSelectedChange] = useState<Change | null>(null);

  const getChangeDescription = (change: Change) => {
    const context = change.context as AuditContext;

    switch (change.entity) {
      case 'file':
        if (change.operation === 'CREATE') {
          return t('file.created', {
            filename: context.file?.name ?? '',
            loanNumber: context.loan?.loanNumber ?? '',
            lenderName: context.lender?.name ?? '',
          });
        }
        if (change.operation === 'DELETE') {
          return t('file.deleted', {
            filename: context.file?.name ?? '',
            loanNumber: context.loan?.loanNumber ?? '',
            lenderName: context.lender?.name ?? '',
          });
        }
        break;
      case 'loan':
        if (change.operation === 'CREATE') {
          return t('loan.created', {
            loanNumber: context.loan?.loanNumber ?? '',
            lenderName: context.lender?.name ?? '',
          });
        }
        if (change.operation === 'UPDATE') {
          return t('loan.updated', {
            loanNumber: context.loan?.loanNumber ?? '',
            lenderName: context.lender?.name ?? '',
          });
        }
        break;
      case 'transaction':
        if (change.operation === 'CREATE') {
          return t('transaction.created', {
            amount: context.transaction?.amount ?? '',
            loanNumber: context.loan?.loanNumber ?? '',
            lenderName: context.lender?.name ?? '',
          });
        }
        if (change.operation === 'DELETE') {
          return t('transaction.deleted', {
            amount: context.transaction?.amount ?? '',
            loanNumber: context.loan?.loanNumber ?? '',
            lenderName: context.lender?.name ?? '',
          });
        }
        break;
      case 'note':
        if (change.operation === 'CREATE') {
          return t('note.created', {
            loanNumber: context.loan?.loanNumber ?? '',
            lenderName: context.lender?.name ?? '',
          });
        }
        if (change.operation === 'DELETE') {
          return t('note.deleted', {
            loanNumber: context.loan?.loanNumber ?? '',
            lenderName: context.lender?.name ?? '',
          });
        }
        break;
      case 'lender':
        if (change.operation === 'CREATE') {
          return t('lender.created', {
            lenderName: context.lender?.name ?? '',
            lenderId: context.lender?.id ?? '',
          });
        }
        if (change.operation === 'UPDATE') {
          return t('lender.updated', {
            lenderName: context.lender?.name ?? '',
            lenderId: context.lender?.id ?? '',
          });
        }
        if (change.operation === 'DELETE') {
          return t('lender.deleted', {
            lenderName: context.lender?.name ?? '',
            lenderId: context.lender?.id ?? '',
          });
        }
        break;
      case 'investment_type':
        if (change.operation === 'CREATE') {
          return t('investmentType.created', {
            name: context.investmentType?.name || '',
            interestRate: formatPercentage(context.investmentType?.interestRate),
          });
        }
        if (change.operation === 'UPDATE') {
          return t('investmentType.updated', {
            name: context.investmentType?.name || '',
            interestRate: formatPercentage(context.investmentType?.interestRate),
          });
        }
        if (change.operation === 'DELETE') {
          return t('investmentType.deleted', {
            name: context.investmentType?.name || '',
            interestRate: formatPercentage(context.investmentType?.interestRate),
          });
        }
        break;
      case 'import':
        if (change.operation === 'CREATE') {
          return t('import.created', { fileName: context.import?.fileName ?? '' });
        }
        if (change.operation === 'DELETE') {
          return t('import.deleted', { fileName: context.import?.fileName ?? '' });
        }
        break;
      case 'bank_connection': {
        const institution = context.bankConnection?.institutionName ?? '';
        if (change.operation === 'CREATE') {
          return t('bankConnection.created', { institution });
        }
        if (change.operation === 'DELETE') {
          return t('bankConnection.deleted', { institution });
        }
        if (change.operation === 'UPDATE' && context.bankImport) {
          const rowCount = context.bankImport.rowCount;
          return context.bankImport.action === 'loaded'
            ? t('bankConnection.loaded', { institution, rowCount })
            : t('bankConnection.discarded', { institution, rowCount });
        }
        break;
      }
      case 'offering': {
        const values = { number: context.offering?.number ?? '', name: context.offering?.name ?? '' };
        const text =
          change.operation === 'CREATE'
            ? t('offering.created', values)
            : change.operation === 'DELETE'
              ? t('offering.deleted', values)
              : t('offering.updated', values);
        return context.overrideReason ? t('offering.override', { text, reason: context.overrideReason }) : text;
      }
      case 'information_package_version': {
        const values = {
          version: context.informationPackageVersion?.number ?? '',
          name: context.offering?.name ?? '',
        };
        const text =
          change.operation === 'CREATE'
            ? t('informationPackageVersion.created', values)
            : change.operation === 'DELETE'
              ? t('informationPackageVersion.deleted', values)
              : t('informationPackageVersion.updated', values);
        return context.overrideReason
          ? t('informationPackageVersion.override', { text, reason: context.overrideReason })
          : text;
      }
      case 'proof_of_delivery':
        if (context.backfillBatch) {
          return t('proofOfDelivery.backfilled', {
            loanCount: context.backfillBatch.loanCount,
            description: context.backfillBatch.description,
          });
        }
        return change.operation === 'DELETE'
          ? t('proofOfDelivery.deleted', {
              loanNumber: context.loan?.loanNumber ?? '',
              lenderName: context.lender?.name ?? '',
            })
          : t('proofOfDelivery.created', {
              loanNumber: context.loan?.loanNumber ?? '',
              lenderName: context.lender?.name ?? '',
            });
      case 'project':
        if (change.operation === 'CREATE') {
          return t('project.created');
        }
        if (change.operation === 'UPDATE') {
          if (context.managerAction === 'added' && context.manager) {
            const label = (context.manager.email ?? context.manager.name) || t('unknownUser');
            return t('project.managerAdded', { email: label });
          }
          if (context.managerAction === 'removed' && context.manager) {
            const label = (context.manager.email ?? context.manager.name) || t('unknownUser');
            return t('project.managerRemoved', { email: label });
          }
          return t('project.updated');
        }
        if (change.operation === 'DELETE') {
          return t('project.deleted');
        }
        break;
    }
    return t('unknownChange');
  };

  const columns: ColumnDef<Change>[] = [
    createColumn<Change>(
      {
        accessorKey: 'userName',
        header: 'who',
        accessorFn: (row: Change) => {
          const context = row.context as AuditContext;
          return context.user?.name || t('unknownUser');
        },
        cell: ({ row }: { row: Row<Change> }) => {
          const context = row.original.context as AuditContext;
          return context.user?.name || t('unknownUser');
        },
      },
      t,
    ),

    createColumn<Change>(
      {
        accessorKey: 'committedAt',
        header: 'when',
        cell: ({ row }: { row: Row<Change> }) => {
          return format(new Date(row.original.committedAt), 'PPPp', {
            locale: de,
          });
        },
      },
      t,
    ),

    createColumn<Change>(
      {
        accessorKey: 'description',
        header: 'what',
        accessorFn: (row: Change) => {
          return getChangeDescription(row);
        },
        cell: ({ row }: { row: Row<Change> }) => {
          const context = row.original.context as AuditContext;
          const description = getChangeDescription(row.original);

          if (context.loan?.loanNumber) {
            return (
              <div>
                {description.split(`#${context.loan.loanNumber}`).map((part, index, array) => (
                  <span
                    key={`${context.loan?.id}-${
                      // biome-ignore lint/suspicious/noArrayIndexKey: needed
                      index
                    }`}
                  >
                    {part}
                    {index < array.length - 1 && (
                      <Link
                        href={projectHref(`/lenders/${context.lender?.id}?loanId=${context.loan?.id}`)}
                        className="text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {t('loanText')} #{context.loan?.loanNumber}
                      </Link>
                    )}
                  </span>
                ))}
              </div>
            );
          }

          if (row.original.entity === 'lender') {
            const lenderName = context.lender?.name || '';
            return (
              <div>
                {description.split(lenderName).map((part, index, array) => (
                  <span
                    key={`${context.lender?.id}-${
                      // biome-ignore lint/suspicious/noArrayIndexKey: needed
                      index
                    }`}
                  >
                    {part}
                    {index < array.length - 1 && context.lender && (
                      <Link
                        href={projectHref(`/lenders/${context.lender.id}`)}
                        className="text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {lenderName}
                      </Link>
                    )}
                  </span>
                ))}
              </div>
            );
          }

          return description;
        },
      },
      t,
    ),
  ];

  const columnFilters = {
    user: {
      type: 'text' as const,
      label: t('who'),
    },
    committedAt: {
      type: 'date' as const,
      label: t('when'),
    },
    description: {
      type: 'text' as const,
      label: t('what'),
    },
  };

  return (
    <>
      <DataTable
        fillHeight
        columns={columns}
        data={changes}
        onRowClick={(row) => setSelectedChange(row)}
        showColumnVisibility={false}
        showFilter={true}
        viewType={ViewType.LOGBOOK}
        views={views}
        columnFilters={columnFilters}
      />

      <Dialog open={!!selectedChange} onOpenChange={() => setSelectedChange(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{t('changeDetails')}</DialogTitle>
          </DialogHeader>
          {selectedChange && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <h3 className="font-semibold mb-2">{t('before')}</h3>
                <pre className="bg-muted p-4 rounded-md overflow-auto max-h-[60vh]">
                  {JSON.stringify(selectedChange.before, null, 2)}
                </pre>
              </div>
              <div>
                <h3 className="font-semibold mb-2">{t('after')}</h3>
                <pre className="bg-muted p-4 rounded-md overflow-auto max-h-[60vh]">
                  {JSON.stringify(selectedChange.after, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
