import { notFound } from 'next/navigation';
import { OfferingForm } from '@/components/offerings/offering-form';
import { searchParamsCache } from '@/lib/params';
import { getProjectUnsafe } from '@/lib/projects/get-project';

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function NewOfferingPage({ searchParams }: PageProps) {
  const { projectId } = searchParamsCache.parse(await searchParams);
  const project = await getProjectUnsafe(projectId);
  if (!project.configuration.altfgCompliance) notFound();

  return <OfferingForm project={project} />;
}
