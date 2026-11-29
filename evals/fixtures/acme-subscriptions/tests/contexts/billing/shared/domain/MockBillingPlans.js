export class MockBillingPlans {
  constructor() {
    this.plansById = new Map();
  }

  shouldSearch(plan) {
    this.plansById.set(plan.id.value, plan);
  }

  shouldSearchAndReturnNull(planId) {
    this.plansById.set(planId, null);
  }

  async search(planId) {
    return this.plansById.get(planId.value) ?? null;
  }
}
