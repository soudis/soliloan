import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import type { InterestMethod, LoanTemplate } from '@prisma/client';
import type { LoanTemplateFormData } from '@/lib/schemas/configuration';
import { fixtureLoanTemplate } from '@/test/loan-template-fixture';
import { createLoanTemplateMutations, type LoanTemplateDb } from './loan-template-mutations';

type Where = Record<string, unknown>;

function matches(row: LoanTemplate, where: Where) {
  return Object.entries(where).every(([key, condition]) => {
    const value = row[key as keyof LoanTemplate];
    if (condition && typeof condition === 'object' && 'not' in condition) {
      return value !== (condition as { not: unknown }).not;
    }
    return value === condition;
  });
}

/** In-memory stand-in for the Prisma calls the Kreditvorlage mutations make. */
function fakeDb(initial: LoanTemplate[], altInterestMethods: Record<string, InterestMethod[]> = {}) {
  let rows = initial.map((row) => ({ ...row }));
  let nextId = 1;
  const loanTemplate = {
    create: async ({ data }: { data: Partial<LoanTemplate> }) => {
      const row = { ...template('', ''), ...data, id: `new-${nextId++}` } as LoanTemplate;
      rows.push(row);
      return row;
    },
    findFirst: async ({ where }: { where: Where }) => rows.find((row) => matches(row, where)) ?? null,
    update: async ({ where, data }: { where: Where; data: Partial<LoanTemplate> }) => {
      const row = rows.find((candidate) => matches(candidate, where));
      if (!row) throw new Error('Record not found');
      Object.assign(row, data);
      return row;
    },
    updateMany: async ({ where, data }: { where: Where; data: Partial<LoanTemplate> }) => {
      const hits = rows.filter((row) => matches(row, where));
      for (const row of hits) Object.assign(row, data);
      return { count: hits.length };
    },
    deleteMany: async ({ where }: { where: Where }) => {
      const before = rows.length;
      rows = rows.filter((row) => !matches(row, where));
      return { count: before - rows.length };
    },
  };
  return {
    get rows() {
      return rows;
    },
    client: {
      loanTemplate,
      configuration: {
        findUnique: async ({ where }: { where: { id: string } }) =>
          where.id in altInterestMethods ? { altInterestMethods: altInterestMethods[where.id] } : null,
      },
      $transaction: (operations: Promise<unknown>[]) => Promise.all(operations),
    } as unknown as LoanTemplateDb,
  };
}

function template(id: string, configurationId: string, overrides: Partial<LoanTemplate> = {}): LoanTemplate {
  return fixtureLoanTemplate({ id, configurationId, name: `Kreditvorlage ${id}`, terminationPeriod: 6, ...overrides });
}

function formData(overrides: Partial<LoanTemplateFormData> = {}): LoanTemplateFormData {
  return {
    id: null,
    name: 'Neue Kreditvorlage',
    isDefault: false,
    terminationType: 'TERMINATION',
    terminationPeriod: 3,
    terminationPeriodType: 'MONTHS',
    duration: null,
    durationType: null,
    endDate: null,
    minInterestRate: null,
    maxInterestRate: null,
    minAmount: 500,
    maxAmount: null,
    savingsContractRule: 'FREE',
    configurationId: 'config-a',
    ...overrides,
  };
}

describe('Kreditvorlage mutations', () => {
  let db: ReturnType<typeof fakeDb>;
  let mutations: ReturnType<typeof createLoanTemplateMutations>;

  beforeEach(() => {
    db = fakeDb(
      [template('own', 'config-a', { isDefault: true }), template('foreign', 'config-b', { isDefault: true })],
      { 'config-a': ['ACT_365_NOCOMPOUND'], 'config-b': [] },
    );
    mutations = createLoanTemplateMutations(db.client);
  });

  describe('upsertLoanTemplateUnsafe', () => {
    it('creates a Kreditvorlage in the checked configuration, not the one in the input', async () => {
      const created = await mutations.upsertLoanTemplateUnsafe('config-a', formData({ configurationId: 'config-b' }));

      assert.equal(created.configurationId, 'config-a');
      assert.equal(created.minAmount, 500);
    });

    it('updates a Kreditvorlage of the checked configuration', async () => {
      const updated = await mutations.upsertLoanTemplateUnsafe('config-a', formData({ id: 'own', name: 'Umbenannt' }));

      assert.equal(updated.name, 'Umbenannt');
      assert.equal(updated.configurationId, 'config-a');
    });

    it('refuses to update a Kreditvorlage of another configuration', async () => {
      await assert.rejects(
        mutations.upsertLoanTemplateUnsafe('config-a', formData({ id: 'foreign', name: 'Übernommen' })),
        /error\.loanTemplate\.notFound/,
      );
      assert.equal(db.rows.find((row) => row.id === 'foreign')?.name, 'Kreditvorlage foreign');
    });

    it('accepts an alternative interest method the configuration allows', async () => {
      const created = await mutations.upsertLoanTemplateUnsafe(
        'config-a',
        formData({ altInterestMethod: 'ACT_365_NOCOMPOUND' }),
      );

      assert.equal(created.altInterestMethod, 'ACT_365_NOCOMPOUND');
    });

    it('refuses an alternative interest method the configuration does not allow', async () => {
      await assert.rejects(
        mutations.upsertLoanTemplateUnsafe('config-a', formData({ altInterestMethod: 'E30_360_COMPOUND' })),
        /error\.loanTemplate\.altInterestMethodNotAllowed/,
      );
      assert.equal(db.rows.length, 2);
    });

    it('cannot move a Kreditvorlage to another configuration', async () => {
      await mutations.upsertLoanTemplateUnsafe('config-a', formData({ id: 'own', configurationId: 'config-b' }));

      assert.equal(db.rows.find((row) => row.id === 'own')?.configurationId, 'config-a');
    });
  });

  describe('deleteLoanTemplateUnsafe', () => {
    it('deletes a Kreditvorlage of the checked configuration', async () => {
      await mutations.deleteLoanTemplateUnsafe('config-a', 'own');

      assert.deepEqual(
        db.rows.map((row) => row.id),
        ['foreign'],
      );
    });

    it('refuses to delete a Kreditvorlage of another configuration', async () => {
      await assert.rejects(mutations.deleteLoanTemplateUnsafe('config-a', 'foreign'), /error\.loanTemplate\.notFound/);
      assert.deepEqual(
        db.rows.map((row) => row.id),
        ['own', 'foreign'],
      );
    });
  });

  describe('markLoanTemplateAsDefaultUnsafe', () => {
    it('makes the Kreditvorlage the only default of its configuration', async () => {
      db.rows.push(template('second', 'config-a'));

      await mutations.markLoanTemplateAsDefaultUnsafe('config-a', 'second');

      const defaults = db.rows.filter((row) => row.isDefault).map((row) => row.id);
      assert.deepEqual(defaults, ['foreign', 'second']);
    });

    it('refuses a Kreditvorlage of another configuration and leaves every default as it was', async () => {
      await assert.rejects(
        mutations.markLoanTemplateAsDefaultUnsafe('config-a', 'foreign'),
        /error\.loanTemplate\.notFound/,
      );

      const defaults = db.rows.filter((row) => row.isDefault).map((row) => row.id);
      assert.deepEqual(defaults, ['own', 'foreign']);
    });
  });
});
