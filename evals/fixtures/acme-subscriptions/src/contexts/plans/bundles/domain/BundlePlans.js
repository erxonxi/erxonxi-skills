/**
 * Port (sibling-module boundary inside plans). Implementations: InProcessBundlePlans.
 *
 * search(planId: PlanId): Promise<BundlePlan | null>
 */
export class BundlePlans {
  async search(_planId) {
    throw new Error("not implemented");
  }
}
