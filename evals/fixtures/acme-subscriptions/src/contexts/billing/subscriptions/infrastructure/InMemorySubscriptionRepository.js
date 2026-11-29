import { SubscriptionRepository } from "../domain/SubscriptionRepository.js";
import { Subscription } from "../domain/Subscription.js";
import { SubscriptionConcurrentModificationError } from "../domain/SubscriptionConcurrentModificationError.js";

export class InMemorySubscriptionRepository extends SubscriptionRepository {
  constructor() {
    super();
    this.subscriptions = new Map();
    this.pending = new Map();
  }

  async save(subscription, beforeCommit) {
    const id = subscription.id.value;
    const previous = this.pending.get(id) ?? Promise.resolve();
    const write = previous.then(() => this.commit(subscription, beforeCommit));
    // A rejected write releases the id so the next command can retry.
    const released = write.catch(() => {});
    this.pending.set(id, released);
    try {
      await write;
    } finally {
      if (this.pending.get(id) === released) this.pending.delete(id);
    }
  }

  async commit(subscription, beforeCommit) {
    const stored = this.subscriptions.get(subscription.id.value);
    const storedVersion = stored === undefined ? 0 : stored.version;
    if (subscription.baseVersion !== storedVersion) {
      throw new SubscriptionConcurrentModificationError(
        subscription.id.value,
        subscription.baseVersion,
        storedVersion,
      );
    }
    const snapshot = subscription.toPrimitives();
    if (beforeCommit) await beforeCommit();
    this.subscriptions.set(subscription.id.value, snapshot);
  }

  async search(id) {
    const primitives = this.subscriptions.get(id.value);
    return primitives === undefined ? null : Subscription.fromPrimitives(primitives);
  }
}
