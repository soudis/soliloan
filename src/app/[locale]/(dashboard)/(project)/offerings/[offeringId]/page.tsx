import { notFound } from 'next/navigation';
import { OfferingDetailContent } from '@/components/offerings/offering-detail-content';
import { getOfferingDetailUnsafe } from '@/lib/offerings/get-offering-detail';
import { searchParamsCache } from '@/lib/params';
import { getProjectUnsafe } from '@/lib/projects/get-project';

interface PageProps {
  params: Promise<{ offeringId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function OfferingDetailPage({ params, searchParams }: PageProps) {
  const { offeringId } = await params;
  const { projectId } = searchParamsCache.parse(await searchParams);
  const project = await getProjectUnsafe(projectId);
  if (!project.configuration.altfgCompliance) notFound();

  const offering = await getOfferingDetailUnsafe(projectId, offeringId);
  if (!offering) notFound();

  return <OfferingDetailContent projectId={projectId} offering={offering} />;
}
