import type { PrismaClient } from '@prisma/client';
import { omit } from 'lodash';
import type { LoanTemplateFormData } from '@/lib/schemas/configuration';

/** The part of the Prisma client the Kreditvorlage mutations use; tests pass a fake. */
export type LoanTemplateDb = Pick<PrismaClient, 'loanTemplate' | 'configuration' | '$transaction'>;

/**
 * Kreditvorlage mutations, each scoped to one configuration. The caller passes the
 * `configurationId` it checked access to (`configurationAction`); a template id from another
 * configuration fails with `error.loanTemplate.notFound` and changes nothing. The
 * `configurationId` inside the form data is ignored, so a template can't be created in or moved to
 * another configuration.
 */
export function createLoanTemplateMutations(db: LoanTemplateDb) {
  async function assertInConfiguration(configurationId: string, id: string) {
    const template = await db.loanTemplate.findFirst({ where: { id, configurationId }, select: { id: true } });
    if (!template) {
      throw new Error('error.loanTemplate.notFound');
    }
  }

  /** A Kreditvorlage may only fix an alternative interest method the configuration allows. */
  async function assertAllowedInterestMethod(configurationId: string, template: LoanTemplateFormData) {
    if (!template.altInterestMethod) return;
    const configuration = await db.configuration.findUnique({
      where: { id: configurationId },
      select: { altInterestMethods: true },
    });
    if (!configuration?.altInterestMethods.includes(template.altInterestMethod)) {
      throw new Error('error.loanTemplate.altInterestMethodNotAllowed');
    }
  }

  return {
    async upsertLoanTemplateUnsafe(configurationId: string, template: LoanTemplateFormData) {
      const data = omit(template, 'id', 'configurationId');
      await assertAllowedInterestMethod(configurationId, template);

      if (!template.id) {
        return db.loanTemplate.create({ data: { ...data, configurationId } });
      }

      await assertInConfiguration(configurationId, template.id);
      return db.loanTemplate.update({ where: { id: template.id, configurationId }, data });
    },

    async deleteLoanTemplateUnsafe(configurationId: string, id: string) {
      const { count } = await db.loanTemplate.deleteMany({ where: { id, configurationId } });
      if (count === 0) {
        throw new Error('error.loanTemplate.notFound');
      }
    },

    async markLoanTemplateAsDefaultUnsafe(configurationId: string, id: string) {
      await assertInConfiguration(configurationId, id);

      const [, updated] = await db.$transaction([
        db.loanTemplate.updateMany({ where: { configurationId, id: { not: id } }, data: { isDefault: false } }),
        db.loanTemplate.update({ where: { id, configurationId }, data: { isDefault: true } }),
      ]);
      return updated;
    },
  };
}
