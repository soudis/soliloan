import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { findContractFormTemplateUnsafe } from '@/lib/templates/contract-form-templates';
import { generateTemplatePdfBuffer } from '@/lib/templates/generate-template-pdf';
import { getContractFormTemplateDataUnsafe } from '@/lib/templates/template-data';
import { contentDispositionAttachment } from '@/lib/utils/file';

const fileSafe = (text: string) => text.replace(/[/\\?%*:|"<>]/g, '_');

/**
 * GET /api/templates/[id]/contract-form?projectId&offeringId[&lenderId][&loanTemplateId]
 * A LOAN document with Formularfelder printed before the Kredit exists: blank, or for a Kreditgeber*in,
 * optionally with the terms of a Kreditvorlage. Verwalter*innen of the project only.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new NextResponse('Unauthorized', { status: 401 });
    }

    const { id: templateId } = await params;
    const searchParams = new URL(request.url).searchParams;
    const projectId = searchParams.get('projectId');
    const offeringId = searchParams.get('offeringId');
    if (!projectId || !offeringId) {
      return new NextResponse('projectId and offeringId required', { status: 400 });
    }

    if (!session.user.isAdmin) {
      const managed = await db.project.count({
        where: { id: projectId, managers: { some: { id: session.user.id as string } } },
      });
      if (managed === 0) return new NextResponse('Not found', { status: 404 });
    }

    const template = await findContractFormTemplateUnsafe(projectId, templateId);
    if (!template) {
      return new NextResponse('Not found', { status: 404 });
    }

    const data = await getContractFormTemplateDataUnsafe({
      projectId,
      offeringId,
      lenderId: searchParams.get('lenderId'),
      loanTemplateId: searchParams.get('loanTemplateId'),
    });
    if (!data) {
      return new NextResponse('Not found', { status: 404 });
    }

    const logo = (data.config as { logo?: unknown } | undefined)?.logo;
    const pdfBytes = await generateTemplatePdfBuffer({
      design: template.designJson as Record<string, unknown>,
      sampleData: data,
      logoUrl: typeof logo === 'string' && logo.length > 0 ? logo : null,
    });

    const lender = data.lender as { fullName?: unknown } | undefined;
    const offering = (data.loan as { offering?: { name?: unknown } } | undefined)?.offering;
    const parts = [
      'Vertragsformular',
      template.name,
      typeof offering?.name === 'string' ? offering.name : '',
      searchParams.get('lenderId') && typeof lender?.fullName === 'string' ? lender.fullName : '',
    ].filter(Boolean);

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': contentDispositionAttachment(`${fileSafe(parts.join('-'))}.pdf`),
      },
    });
  } catch (error) {
    console.error('Contract form error', error);
    return new NextResponse(JSON.stringify({ error: 'PDF generation failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
