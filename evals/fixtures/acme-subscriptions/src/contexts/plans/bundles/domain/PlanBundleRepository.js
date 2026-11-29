/**
 * Port. Implementations: InMemoryPlanBundleRepository.
 *
 * save(bundle: PlanBundle): Promise<void>
 * search(id: PlanBundleId): Promise<PlanBundle | null>
 * searchAll(): Promise<PlanBundle[]>
 */
export class PlanBundleRepository {
  /** Apply a synchronous change to the current bundle atomically. */
  async update(_id, _change) {
    throw new Error("not implemented");
  }

  /** Insert atomically, returning the existing aggregate on collision, or null on success. */
  async insertIfAbsent(_bundle) {
    throw new Error("not implemented");
  }

  async save(_bundle) {
    throw new Error("not implemented");
  }

  async search(_id) {
    throw new Error("not implemented");
  }

  async searchAll() {
    throw new Error("not implemented");
  }
}
