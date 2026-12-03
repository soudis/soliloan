/** Keys a template button can link to as `{{system.<key>}}`. */
export const SYSTEM_URL_KEYS = [
  'passwordReset',
  'emailVerification',
  'invitation',
  'login',
  'projectLink',
  'lenderLink',
  'loanLink',
  'accountRequestLink',
] as const;

export type SystemUrlKey = (typeof SYSTEM_URL_KEYS)[number];

export function isSystemUrlKeyVisibleForDataset(key: SystemUrlKey, dataset: string): boolean {
  switch (key) {
    case 'loanLink':
      return dataset === 'LOAN' || dataset === 'TRANSACTION';
    case 'accountRequestLink':
      return dataset === 'LENDER' || dataset === 'LOAN' || dataset === 'TRANSACTION';
    case 'projectLink':
      return dataset !== 'USER';
    default:
      return true;
  }
}
