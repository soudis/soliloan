'use client';

import { ViewType } from '@prisma/client';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  CircleHelp,
  FileText,
  FlaskConical,
  HandCoins,
  History,
  Landmark,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  Receipt,
  Scale,
  Settings,
  Users,
  Wallet,
  Workflow,
} from 'lucide-react';
import Link from 'next/link';
import type { Session } from 'next-auth';
import { signOut } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { useQueryState } from 'nuqs';
import { getSidebarViewsAction } from '@/actions/views/queries/get-sidebar-views';
import { ThemeModeSwitch } from '@/components/theme-mode-switch';
import { Button } from '@/components/ui/button';
import { PROJECT_ID_KEY, projectIdParser } from '@/lib/params';
import { cn } from '@/lib/utils';
import { SIDEBAR_VIEWS_QUERY_KEY } from '@/lib/views/sidebar-views-query';
import { useAppStore } from '@/store';
import type { ProjectWithConfiguration } from '@/types/projects';
import type { SidebarNavView } from '@/types/sidebar-nav';
import { NavItem } from './nav-item';
import ProjectSelector from './project-selector';
import { ProjectTableNavItem } from './project-table-nav-item';
import { SidebarViewItems } from './sidebar-view-items';

interface SidebarNavProps {
  isSidebarOpen: boolean;
  session: Session;
  projects: ProjectWithConfiguration[];
  sidebarViews: SidebarNavView[];
}

export function SidebarNav({ isSidebarOpen, session, projects, sidebarViews: initialSidebarViews }: SidebarNavProps) {
  const t = useTranslations('navigation');
  const { toggleSidebar } = useAppStore();
  const isAdmin = session.user.isAdmin;
  const [projectId] = useQueryState(PROJECT_ID_KEY, projectIdParser);
  const { data: sidebarViews = initialSidebarViews } = useQuery({
    queryKey: SIDEBAR_VIEWS_QUERY_KEY,
    queryFn: async () => {
      const result = await getSidebarViewsAction();
      return result?.data ?? [];
    },
    initialData: initialSidebarViews,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const currentProject = projects.find((p) => p.id === projectId);
  const showInvestmentTypes = currentProject?.configuration.deInvestmentActCompliance === true;
  const showOfferings = currentProject?.configuration.altfgCompliance === true;

  return (
    <>
      {/* Backdrop for mobile */}
      {isSidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-20 bg-background/80 backdrop-blur-sm md:hidden"
          onClick={toggleSidebar}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              toggleSidebar();
            }
          }}
        />
      )}
      <div
        className={`${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } fixed inset-y-0 left-0 z-30 w-64 transform border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition duration-300 ease-in-out md:relative md:translate-x-0`}
      >
        <div className="h-full overflow-y-auto px-3 py-4 flex flex-col">
          {session.user.loanedToProjects.length > 0 && (
            <nav className="pb-2">
              <div className="pb-2">
                <span className="text-sm font-medium">{t('sectionMyLoans')}</span>
                <div className="pt-1 space-y-2">
                  <NavItem href="/my-loans" icon={HandCoins} label={t('myLoansOverview')} />
                </div>
              </div>
            </nav>
          )}

          <nav
            className={cn(
              'space-y-2 flex-grow flex flex-col',
              session.user.loanedToProjects.length > 0 && 'border-t pt-4',
            )}
          >
            <span className="text-sm font-medium">{t('management')}</span>
            <ProjectSelector projects={projects} />
            <div className="space-y-2 pt-1">
              <NavItem href="/dashboard" icon={LayoutDashboard} label={t('dashboard')} />
              <div className="space-y-1">
                <ProjectTableNavItem basePath="/lenders" icon={Users} label={t('lenders')} />
                <SidebarViewItems views={sidebarViews} viewType={ViewType.LENDER} basePath="/lenders" />
              </div>
              <div className="space-y-1">
                <ProjectTableNavItem basePath="/loans" icon={Wallet} label={t('loans')} />
                <SidebarViewItems views={sidebarViews} viewType={ViewType.LOAN} basePath="/loans" />
              </div>
              <div className="space-y-1">
                <ProjectTableNavItem basePath="/transactions" icon={Receipt} label={t('transactions')} />
                <SidebarViewItems views={sidebarViews} viewType={ViewType.TRANSACTION} basePath="/transactions" />
              </div>
              <NavItem href="/processes" icon={Workflow} label={t('processes')} />
              <NavItem href="/logbook" icon={History} label={t('logbook')} />
              {showInvestmentTypes && (
                <ProjectTableNavItem basePath="/investment-types" icon={Scale} label={t('investmentTypes')} />
              )}
              {showOfferings && <NavItem href="/offerings" icon={Landmark} label={t('offerings')} />}
              <NavItem href="/configuration" icon={Settings} label={t('configuration')} />
              {process.env.NODE_ENV === 'development' && (
                <NavItem href="/sandbox" icon={FlaskConical} label={t('sandbox')} />
              )}
            </div>
            <div className="space-y-2 border-t pt-4">
              <span className="text-sm font-medium">{t('help')}</span>
              <div className="space-y-1 pt-1">
                <NavItem href="/help/faq" icon={CircleHelp} label={t('faq')} />
                <NavItem href="/help/forum" icon={MessagesSquare} label={t('forum')} />
              </div>
            </div>
          </nav>

          {isAdmin && (
            <nav>
              <div className="pt-4 border-t pb-2">
                <span className="text-sm font-medium">{t('administration')}</span>
                <div className="pt-1">
                  <NavItem href="/projects" icon={Box} label={t('projects')} />
                  <NavItem href="/admin/templates" icon={FileText} label={t('templates')} />
                </div>
              </div>
            </nav>
          )}

          {/* Theme Selector at the bottom of the sidebar */}
          <div className="mt-auto pt-4 border-t space-y-4">
            {/* User Profile for Mobile */}
            <div className="md:hidden space-y-3">
              <Link
                href="/account"
                className="flex items-center gap-2 px-2 rounded-md hover:bg-accent transition-colors py-1"
              >
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                  {session?.user?.name?.[0] || session?.user?.email?.[0]?.toUpperCase()}
                </div>
                <div className="flex flex-col overflow-hidden">
                  <span className="text-sm font-medium truncate">{session?.user?.name}</span>
                  <span className="text-xs text-muted-foreground truncate">{session?.user?.email}</span>
                </div>
              </Link>
              <Button
                variant="outline"
                className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => signOut()}
              >
                <LogOut className="mr-2 h-4 w-4" />
                {t('signOut')}
              </Button>
              <ThemeModeSwitch />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
