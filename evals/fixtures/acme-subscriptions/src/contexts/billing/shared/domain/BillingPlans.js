/**
 * Consumer-owned port in billing. Implementations: InProcessBillingPlans.
 *
 * search(planId: BillingPlanId): Promise<BillingPlan | null>
 */
export class BillingPlans {
  async search(_planId) {
    throw new Error("not implemented");
  }
}
