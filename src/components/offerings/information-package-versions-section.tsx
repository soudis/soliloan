'use client';

import { InformationPackageFileKind } from '@prisma/client';
import { CalendarCheck, Download, FilePlus2, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  addInformationPackageFileAction,
  createInformationPackageVersionAction,
  deleteInformationPackageFileAction,
  deleteInformationPackageVersionAction,
  publishInformationPackageVersionAction,
} from '@/actions/information-packages';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePickerInput } from '@/components/ui/date-picker-input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormSection } from '@/components/ui/form-section';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useRouter } from '@/i18n/navigation';
import { isVersionFrozen, versionPhase } from '@/lib/information-packages/version-state';
import type { OfferingDetail } from '@/lib/offerings/get-offering-detail';
import { formatDateShort } from '@/lib/utils';
import { InformationPackageVersionDialog } from './information-package-version-dialog';
import { OverrideReasonDialog } from './override-reason-dialog';

type Version = OfferingDetail['packageVersions'][number];

const NO_COPY = 'none';

/** The Infopaket-Versionen of an Emission (AltFG § 4): files, Prüfvermerk, VKI, "gültig ab". */
export function InformationPackageVersionsSection({
  projectId,
  offering,
}: {
  projectId: string;
  offering: OfferingDetail;
}) {
  const t = useTranslations('dashboard.offerings.versions');
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [copyFrom, setCopyFrom] = useState<string>(offering.copySources[0]?.id ?? NO_COPY);
  const { executeAsync: createVersion, isExecuting: isCreating } = useAction(createInformationPackageVersionAction);

  const handleCreate = async () => {
    const result = await createVersion({
      projectId,
      offeringId: offering.id,
      copyFromVersionId: copyFrom === NO_COPY ? null : copyFrom,
    });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(t('created'));
    setCreateOpen(false);
    router.refresh();
  };

  return (
    <FormSection
      title={t('title')}
      icon={<FilePlus2 className="h-4 w-4 text-muted-foreground" />}
      contentClassName="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{t('description')}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('create')}
        </Button>
      </div>

      {offering.packageVersions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="space-y-4">
          {offering.packageVersions.map((version) => (
            <VersionCard key={version.id} projectId={projectId} version={version} />
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('createTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>{t('copyFrom')}</Label>
            <Select value={copyFrom} onValueChange={setCopyFrom}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_COPY}>{t('copyNone')}</SelectItem>
                {offering.copySources.map((source) => (
                  <SelectItem key={source.id} value={source.id}>
                    {t('copySource', { offering: source.offering.name, number: source.number })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">{t('copyHint')}</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={isCreating}>
              {t('cancel')}
            </Button>
            <Button type="button" onClick={handleCreate} disabled={isCreating}>
              {t('create')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </FormSection>
  );
}

function VersionCard({ projectId, version }: { projectId: string; version: Version }) {
  const t = useTranslations('dashboard.offerings.versions');
  const commonT = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const frozen = isVersionFrozen(version);
  const phase = versionPhase(version);
  const [editOpen, setEditOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [validFrom, setValidFrom] = useState<Date | null>(new Date());
  const [needsOverride, setNeedsOverride] = useState(false);
  const [uploadKind, setUploadKind] = useState<InformationPackageFileKind>(
    frozen ? InformationPackageFileKind.VKI_PROOF : InformationPackageFileKind.INFORMATION_SHEET,
  );
  const fileInput = useRef<HTMLInputElement>(null);

  const { executeAsync: publish, isExecuting: isPublishing } = useAction(publishInformationPackageVersionAction);
  const { executeAsync: deleteVersion, isExecuting: isDeleting } = useAction(deleteInformationPackageVersionAction);
  const { executeAsync: addFile, isExecuting: isUploading } = useAction(addInformationPackageFileAction);
  const { executeAsync: deleteFile } = useAction(deleteInformationPackageFileAction);

  const fileKinds = frozen ? [InformationPackageFileKind.VKI_PROOF] : Object.values(InformationPackageFileKind);
  // After "gültig ab" only the VKI proof can be added, whatever was picked before.
  const effectiveKind = fileKinds.includes(uploadKind) ? uploadKind : fileKinds[0];

  const handlePublish = async (overrideReason?: string) => {
    if (!validFrom) return;
    const result = await publish({
      projectId,
      versionId: version.id,
      validFrom,
      overrideReason: overrideReason ?? null,
    });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    if (result?.data && 'missingAudit' in result.data) {
      setPublishOpen(false);
      setNeedsOverride(true);
      return;
    }
    toast.success(t('published'));
    setPublishOpen(false);
    setNeedsOverride(false);
    router.refresh();
  };

  const handleDelete = async () => {
    const result = await deleteVersion({ projectId, versionId: version.id });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(t('deleted'));
    router.refresh();
  };

  const handleUpload = async (file: File) => {
    const base64Data = Buffer.from(await file.arrayBuffer()).toString('base64');
    const result = await addFile({
      projectId,
      versionId: version.id,
      kind: effectiveKind,
      name: file.name,
      base64Data,
    });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(t('fileAdded'));
    router.refresh();
  };

  const handleDeleteFile = async (fileId: string) => {
    const result = await deleteFile({ projectId, fileId });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    router.refresh();
  };

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium">{t('versionNumber', { number: version.number })}</p>
            <Badge variant="outline">{t(`phase.${phase}`)}</Badge>
            {version.validFrom && (
              <span className="text-sm text-muted-foreground">
                {t('validFrom', { date: formatDateShort(version.validFrom, locale) })}
              </span>
            )}
          </div>
          {version.changeSummary && <p className="text-sm text-muted-foreground">{version.changeSummary}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-2 h-4 w-4" />
            {frozen ? t('editVki') : t('edit')}
          </Button>
          {!frozen && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => setPublishOpen(true)}>
                <CalendarCheck className="mr-2 h-4 w-4" />
                {t('publish')}
              </Button>
              {version._count.proofsOfDelivery === 0 && (
                <Button type="button" variant="outline" size="sm" onClick={handleDelete} disabled={isDeleting}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  {t('delete')}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-muted-foreground">{t('audit')}</dt>
          <dd>
            {version.auditedAt
              ? t('auditSummary', {
                  name: version.auditorName ?? '–',
                  date: formatDateShort(version.auditedAt, locale),
                })
              : t('notAudited')}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('vkiSentAt')}</dt>
          <dd>{version.vkiSentAt ? formatDateShort(version.vkiSentAt, locale) : t('vkiNotSent')}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('proofs')}</dt>
          <dd>{version._count.proofsOfDelivery}</dd>
        </div>
      </dl>

      <div className="space-y-2">
        {version.files.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noFiles')}</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {version.files.map((file) => (
              <li key={file.id} className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{commonT(`enums.informationPackageFileKind.${file.kind}`)}</Badge>
                <a
                  href={`/api/information-package-files/${file.id}`}
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  <Download className="h-3 w-3" />
                  {file.name}
                </a>
                {(!frozen || file.kind === InformationPackageFileKind.VKI_PROOF) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2"
                    onClick={() => handleDeleteFile(file.id)}
                    aria-label={t('deleteFile')}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Select value={effectiveKind} onValueChange={(value) => setUploadKind(value as InformationPackageFileKind)}>
            <SelectTrigger className="w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {fileKinds.map((kind) => (
                <SelectItem key={kind} value={kind}>
                  {commonT(`enums.informationPackageFileKind.${kind}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input
            ref={fileInput}
            type="file"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void handleUpload(file);
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInput.current?.click()}
            disabled={isUploading}
          >
            <Upload className="mr-2 h-4 w-4" />
            {t('upload')}
          </Button>
        </div>
      </div>

      <InformationPackageVersionDialog
        projectId={projectId}
        version={version}
        frozen={frozen}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('publishTitle', { number: version.number })}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>{t('validFromLabel')}</Label>
            <DatePickerInput value={validFrom} onChange={setValidFrom} />
            <p className="text-sm text-muted-foreground">{t('publishHint')}</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPublishOpen(false)} disabled={isPublishing}>
              {t('cancel')}
            </Button>
            <Button type="button" onClick={() => handlePublish()} disabled={isPublishing || !validFrom}>
              {t('publish')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <OverrideReasonDialog
        open={needsOverride}
        title={t('overrideTitle')}
        description={<p>{t('overrideDescription')}</p>}
        isSaving={isPublishing}
        onCancel={() => setNeedsOverride(false)}
        onConfirm={(reason) => handlePublish(reason)}
      />
    </div>
  );
}
