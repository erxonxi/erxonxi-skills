/**
 * Port. Implementations: InMemorySubscriptionRepository.
 *
 * save(subscription: Subscription, beforeCommit?: () => Promise<void>): Promise<void>
 * Check the version, await beforeCommit, and commit only on success, serialized by id.
 * search(id: SubscriptionId): Promise<Subscription | null>
 */
export class SubscriptionRepository {
  async save(_subscription, _beforeCommit) {
    throw new Error("not implemented");
  }

  async search(_id) {
    throw new Error("not implemented");
  }
}
