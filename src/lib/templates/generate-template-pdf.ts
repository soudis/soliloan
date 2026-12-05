import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { PUBLIC_DIR } from '@/lib/templates/pdf-image-src';
import { measureRasterSrc } from '@/lib/templates/raster-image-size';

const FONTS_DIR = path.join(PUBLIC_DIR, 'fonts');
const DEFAULT_APP_LOGO_FILE = path.join(PUBLIC_DIR, 'soliloan-logo.webp');

function convertWebpToPngDataUrl(webpBytes: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const convertProcess = spawn('convert', ['webp:-', 'png:-']);
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];

    convertProcess.stdout.on('data', (chunk: Buffer | string) => {
      stdoutChunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    });

    convertProcess.stderr.on('data', (chunk: Buffer | string) => {
      stderrChunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    });

    convertProcess.on('error', (error) => {
      reject(error);
    });

    convertProcess.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`WebP to PNG conversion failed: ${Buffer.concat(stderrChunks).toString('utf8')}`));
        return;
      }

      const pngBytes = Buffer.concat(stdoutChunks);
      resolve(`data:image/png;base64,${pngBytes.toString('base64')}`);
    });

    convertProcess.stdin.end(webpBytes);
  });
}

/**
 * Returns the logo as a data URL react-pdf can render (it has no WebP support).
 * Without a project logo the app logo is read from `public/`, never fetched over
 * HTTP (#205).
 */
export async function resolvePdfLogoUrl(logoUrl: string | null | undefined): Promise<string> {
  if (logoUrl?.startsWith('data:image/webp;base64,')) {
    const webpBytes = Buffer.from(logoUrl.replace('data:image/webp;base64,', ''), 'base64');
    return convertWebpToPngDataUrl(webpBytes);
  }

  if (logoUrl?.startsWith('data:image/')) {
    return logoUrl;
  }

  return convertWebpToPngDataUrl(await readFile(DEFAULT_APP_LOGO_FILE));
}

export type GenerateTemplatePdfParams = {
  design: Record<string, unknown>;
  sampleData: Record<string, unknown>;
  logoUrl?: string | null;
};

/**
 * Shared PDF generation for POST `/api/templates/pdf` and GET document download.
 */
export async function generateTemplatePdfBuffer(params: GenerateTemplatePdfParams): Promise<Uint8Array> {
  const {
    Document,
    Font,
    Page,
    View,
    Image: PdfImage,
    Text: PdfText,
    TextInput,
    Checkbox,
    renderToBuffer,
  } = await import('@react-pdf/renderer');
  const { renderDesignToPdfParts } = await import('@/lib/templates/design-to-pdf');

  const resolvedLogoUrl = await resolvePdfLogoUrl(params.logoUrl);
  const logoDimensions = await measureRasterSrc(resolvedLogoUrl);

  Font.register({
    family: 'Inter',
    fonts: [
      { src: path.join(FONTS_DIR, 'inter-v20-latin-regular.ttf'), fontWeight: 400 },
      { src: path.join(FONTS_DIR, 'inter-v20-latin-500.ttf'), fontWeight: 500 },
      { src: path.join(FONTS_DIR, 'inter-v20-latin-600.ttf'), fontWeight: 600 },
      { src: path.join(FONTS_DIR, 'inter-v20-latin-700.ttf'), fontWeight: 700 },
    ],
  });

  const parts = renderDesignToPdfParts(
    {
      design: params.design,
      sampleData: params.sampleData,
      logoUrl: resolvedLogoUrl,
      logoDimensions,
    },
    { Document, Page, View, Text: PdfText, Image: PdfImage, TextInput, Checkbox },
  );

  const paddingTop = parts.header ? Math.ceil(parts.headerHeight) : 0;
  const paddingBottom = parts.footer ? Math.ceil(parts.footerHeight) : 0;

  const pageChildren: React.ReactNode[] = [];
  if (parts.header) {
    pageChildren.push(
      React.createElement(
        View,
        {
          key: 'header',
          fixed: true,
          style: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
          },
        },
        parts.header,
      ),
    );
  }
  pageChildren.push(React.createElement(View, { key: 'body' }, parts.body));
  if (parts.footer) {
    pageChildren.push(
      React.createElement(
        View,
        {
          key: 'footer',
          fixed: true,
          style: {
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
          },
        },
        parts.footer,
      ),
    );
  }

  const PdfDocument = React.createElement(
    Document,
    null,
    React.createElement(
      Page,
      {
        size: 'A4',
        style: {
          paddingTop,
          paddingBottom,
          fontFamily: 'Inter',
          fontSize: 12,
        },
      },
      ...pageChildren,
    ),
  );

  const buffer = await renderToBuffer(PdfDocument);
  return new Uint8Array(buffer);
}
