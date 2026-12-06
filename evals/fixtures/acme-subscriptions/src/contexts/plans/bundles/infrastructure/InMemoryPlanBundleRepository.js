import { PlanBundleRepository } from "../domain/PlanBundleRepository.js";
import { PlanBundle } from "../domain/PlanBundle.js";

export class InMemoryPlanBundleRepository extends PlanBundleRepository {
  constructor() {
    super();
    this.bundles = new Map();
  }

  async update(id, change) {
    const bundle = PlanBundle.fromPrimitives(this.bundles.get(id.value));
    if (change(bundle)) this.bundles.set(id.value, bundle.toPrimitives());
  }

  async insertIfAbsent(bundle) {
    const existing = this.bundles.get(bundle.id.value);
    if (existing !== undefined) return PlanBundle.fromPrimitives(existing);
    this.bundles.set(bundle.id.value, bundle.toPrimitives());
    return null;
  }

  async save(bundle) {
    this.bundles.set(bundle.id.value, bundle.toPrimitives());
  }

  async search(id) {
    const primitives = this.bundles.get(id.value);
    return primitives === undefined ? null : PlanBundle.fromPrimitives(primitives);
  }

  async searchAll() {
    return [...this.bundles.values()].map(PlanBundle.fromPrimitives);
  }
}
