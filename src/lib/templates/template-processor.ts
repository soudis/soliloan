import { evaluateTemplateConditions, readTemplateRaw, TEMPLATE_RAW_KEY } from '@/lib/templates/template-condition';

/** Loop arrays may live on the prototype (see `createChildScope`); use `in`, not `Object.hasOwn`. */
const getLoopArray = (data: Record<string, unknown>, key: string): unknown => (key in data ? data[key] : undefined);

const createLoopScope = (
  parentData: Record<string, unknown>,
  item: Record<string, unknown>,
): Record<string, unknown> => {
  return Object.assign(Object.create(parentData), item);
};

function loopItemRaw(raw: Record<string, unknown>, key: string, index: number): Record<string, unknown> {
  const rawItems = getLoopArray(raw, key);
  if (!Array.isArray(rawItems)) return {};
  const item = rawItems[index];
  if (!item || typeof item !== 'object' || Array.isArray(item)) return {};
  return item as Record<string, unknown>;
}

type ProcessOptions = {
  /** The template is HTML: escape values so they show as text, and turn their line breaks into `<br />`. */
  html?: boolean;
};

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

const toHtmlText = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char).replace(/\r?\n/g, '<br />');

/**
 * Replaces merge tags, loops and Bedingungen in a template. Values go in as they are, so use it for
 * plain text (subjects, file names); use {@link processHtmlTemplate} for HTML.
 */
export const processTemplate = (
  template: string,
  currentData: Record<string, unknown>,
  options: ProcessOptions = {},
): string => {
  const raw = readTemplateRaw(currentData);
  const loopStartRegex = /\{\{#(\w+)\}\}/g;
  let loopMatch: RegExpExecArray | null;
  let loopReplacementResult = '';
  let lastEnd = 0;

  // biome-ignore lint/suspicious/noAssignInExpressions: logic requires it
  while ((loopMatch = loopStartRegex.exec(template)) !== null) {
    const key = loopMatch[1];
    const startIdx = loopMatch.index;
    const endTag = `{{/${key}}}`;
    let depth = 1;
    let searchPos = startIdx + loopMatch[0].length;
    let foundEndIdx = -1;

    while (depth > 0) {
      const nextStart = template.indexOf(`{{#${key}}}`, searchPos);
      const nextEnd = template.indexOf(endTag, searchPos);
      if (nextEnd === -1) break;
      if (nextStart !== -1 && nextStart < nextEnd) {
        depth++;
        searchPos = nextStart + `{{#${key}}}`.length;
      } else {
        depth--;
        if (depth === 0) {
          foundEndIdx = nextEnd;
        } else {
          searchPos = nextEnd + endTag.length;
        }
      }
    }

    if (foundEndIdx !== -1) {
      loopReplacementResult += template.substring(lastEnd, startIdx);
      const innerContent = template.substring(startIdx + loopMatch[0].length, foundEndIdx);
      const items = getLoopArray(currentData, key);
      if (Array.isArray(items)) {
        loopReplacementResult += items
          .map((item, index) => {
            if (!item || typeof item !== 'object') return '';
            const displayChild = createLoopScope(currentData, item as Record<string, unknown>);
            displayChild[TEMPLATE_RAW_KEY] = createLoopScope(raw, loopItemRaw(raw, key, index));
            return processTemplate(innerContent, displayChild, options);
          })
          .join('');
      }
      lastEnd = foundEndIdx + endTag.length;
      loopStartRegex.lastIndex = lastEnd;
    }
  }

  loopReplacementResult += template.substring(lastEnd);
  const conditioned = evaluateTemplateConditions(loopReplacementResult, raw);

  // Improved tag regex to support optional spaces and broader key characters (e.g. {{ project-name }})
  const tagRegex = /\{\{\s*([a-zA-Z0-9.\-_#/]+)\s*\}\}/g;
  return conditioned.replace(tagRegex, (match, path) => {
    if (path.startsWith('#') || path.startsWith('/')) return match;
    const parts = path.split('.');
    if (parts[0] === TEMPLATE_RAW_KEY) return match;
    let value: unknown = currentData;
    for (const part of parts) {
      if (!value || typeof value !== 'object') return match;
      value = (value as Record<string, unknown>)[part];
    }
    // A known field without a value (null) renders blank; an unknown field (undefined) keeps its tag visible.
    if (value === undefined) return match;
    if (value === null) return '';
    return options.html ? toHtmlText(String(value)) : String(value);
  });
};

/** {@link processTemplate} for HTML templates (PDF text, email, preview): values are escaped. */
export const processHtmlTemplate = (template: string, currentData: Record<string, unknown>): string =>
  processTemplate(template, currentData, { html: true });
