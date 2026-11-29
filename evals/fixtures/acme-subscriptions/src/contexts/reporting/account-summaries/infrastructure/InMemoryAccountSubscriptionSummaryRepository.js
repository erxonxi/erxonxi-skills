import { AsyncLocalStorage } from "node:async_hooks";
import { AccountSubscriptionSummaryRepository } from "../domain/AccountSubscriptionSummaryRepository.js";
import { AccountSubscriptionSummary } from "../domain/AccountSubscriptionSummary.js";

export class InMemoryAccountSubscriptionSummaryRepository extends AccountSubscriptionSummaryRepository {
  constructor() {
    super();
    this.summaries = new Map();
    this.transactions = new AsyncLocalStorage();
    this.pending = Promise.resolve();
  }

  // Concurrent deliveries start from the last committed state. Only touched accounts are staged.
  transaction(work) {
    if (this.transactions.getStore()?.active) return work();
    const result = this.pending.then(() => this.runTransaction(work));
    this.pending = result.catch(() => {});
    return result;
  }

  async runTransaction(work) {
    const transaction = { active: true, changes: new Map() };
    try {
      const result = await this.transactions.run(transaction, work);
      for (const [id, snapshot] of transaction.changes) this.summaries.set(id, snapshot);
      return result;
    } finally {
      transaction.active = false;
      transaction.changes.clear();
    }
  }

  snapshot(id) {
    return this.transactions.getStore()?.changes.get(id) ?? this.summaries.get(id);
  }

  async update(accountId, change) {
    await this.transaction(() => {
      const stored = this.snapshot(accountId.value);
      const summary = stored === undefined
        ? AccountSubscriptionSummary.empty(accountId.value)
        : AccountSubscriptionSummary.fromPrimitives(stored);
      if (change(summary)) this.transactions.getStore().changes.set(accountId.value, summary.toPrimitives());
    });
  }

  async save(summary) {
    await this.transaction(() => {
      this.transactions.getStore().changes.set(summary.accountId.value, summary.toPrimitives());
    });
  }

  async search(accountId) {
    const primitives = this.snapshot(accountId.value);
    return primitives === undefined ? null : AccountSubscriptionSummary.fromPrimitives(primitives);
  }
}
