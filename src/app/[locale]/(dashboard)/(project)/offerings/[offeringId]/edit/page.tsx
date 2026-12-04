import { notFound } from 'next/navigation';
import { OfferingForm } from '@/components/offerings/offering-form';
import { findOfferingInProjectUnsafe } from '@/lib/offerings/offering-access';
import { searchParamsCache } from '@/lib/params';
import { getProjectUnsafe } from '@/lib/projects/get-project';

interface PageProps {
  params: Promise<{ offeringId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function EditOfferingPage({ params, searchParams }: PageProps) {
  const { offeringId } = await params;
  const { projectId } = searchParamsCache.parse(await searchParams);
  const project = await getProjectUnsafe(projectId);
  if (!project.configuration.altfgCompliance) notFound();

  const offering = await findOfferingInProjectUnsafe(projectId, offeringId);
  if (!offering) notFound();

  return <OfferingForm project={project} initialData={offering} />;
}
