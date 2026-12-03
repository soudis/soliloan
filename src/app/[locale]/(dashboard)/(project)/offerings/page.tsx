import { notFound } from 'next/navigation';
import { OfferingsOverviewContent } from '@/components/offerings/offerings-overview-content';
import { getOfferingsOverviewUnsafe } from '@/lib/offerings/get-offerings';
import { searchParamsCache } from '@/lib/params';
import { getProjectUnsafe } from '@/lib/projects/get-project';

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function OfferingsPage({ searchParams }: PageProps) {
  const { projectId } = searchParamsCache.parse(await searchParams);
  const project = await getProjectUnsafe(projectId);
  if (!project.configuration.altfgCompliance) notFound();

  const overview = await getOfferingsOverviewUnsafe(projectId);
  return <OfferingsOverviewContent projectId={projectId} overview={overview} />;
}
