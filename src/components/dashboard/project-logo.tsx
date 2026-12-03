import { Building2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import type { ProjectWithConfiguration } from '@/types/projects';

interface ProjectLogoProps {
  project?: ProjectWithConfiguration | null;
  className?: string;
  showPlaceholder?: boolean;
}

export function ProjectLogo({ project, className, showPlaceholder = true }: ProjectLogoProps) {
  const logo = project?.configuration?.logo;
  const name = project?.configuration?.name ?? '';

  if (logo) {
    // Uploaded logos are often transparent and drawn for a light page, so dark mode puts them on a light tile.
    return (
      // biome-ignore lint/performance/noImgElement: logos are data URLs or arbitrary hosts, which next/image can't optimise
      <img src={logo} alt={`${name} logo`} className={cn('object-contain dark:bg-foreground dark:p-0.5', className)} />
    );
  }

  if (!showPlaceholder) return null;

  return (
    <div className={cn('flex items-center justify-center bg-primary/10 text-primary rounded-md', className)}>
      <Building2 className="h-[60%] w-[60%]" />
    </div>
  );
}
