/**
 * Port. Implementations: InMemoryAccountSubscriptionSummaryRepository.
 *
 * save(summary: AccountSubscriptionSummary): Promise<void>
 * search(accountId: SummaryAccountId): Promise<AccountSubscriptionSummary | null>
 */
export class AccountSubscriptionSummaryRepository {
  /** Atomically load or create the summary, apply a synchronous change and persist if changed. */
  async update(_accountId, _change) {
    throw new Error("not implemented");
  }

  async save(_summary) {
    throw new Error("not implemented");
  }

  async search(_accountId) {
    throw new Error("not implemented");
  }
}
