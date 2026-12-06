/** Each route parses the input, calls one use case directly, and shapes the response. */
export function buildRoutes(container) {
  return [
    route("PUT", "/plans/:id", async ({ params, body }) => {
      await container.planCreator.create(params.id, body.name, body.billingInterval, body.priceCents, body.currency);
      return { status: 201 };
    }),
    route("GET", "/plans/:id", async ({ params }) => ({
      status: 200,
      body: await container.planFinder.find(params.id),
    })),
    route("GET", "/plans", async ({ query }) => ({
      status: 200,
      body: await container.plansSearcher.search(query.get("status")),
    })),
    route("PUT", "/plans/:id/price", async ({ params, body }) => {
      await container.planRepricer.reprice(params.id, body.priceCents, body.currency);
      return { status: 204 };
    }),
    route("PUT", "/plans/:id/archive", async ({ params }) => {
      await container.planArchiver.archive(params.id);
      return { status: 204 };
    }),
    route("PUT", "/plan-bundles/:id", async ({ params, body }) => {
      await container.planBundleCreator.create(params.id, body.name, body.bundlePriceCents, body.currency, body.planIds);
      return { status: 201 };
    }),
    route("GET", "/plan-bundles/:id", async ({ params }) => ({
      status: 200,
      body: await container.planBundleFinder.find(params.id),
    })),
    route("PUT", "/subscriptions/:id", async ({ params, body }) => {
      await container.subscriptionActivator.activate(params.id, body.accountId, body.subscriberEmail, body.planId);
      return { status: 201 };
    }),
    route("GET", "/subscriptions/:id", async ({ params }) => ({
      status: 200,
      body: await container.subscriptionFinder.find(params.id),
    })),
    route("PUT", "/subscriptions/:id/plan", async ({ params, body }) => {
      await container.subscriptionPlanUpgrader.upgrade(params.id, body.planId, body.expectedVersion);
      return { status: 204 };
    }),
    route("PUT", "/subscriptions/:id/cancel", async ({ params }) => {
      await container.subscriptionCanceler.cancel(params.id);
      return { status: 204 };
    }),
    route("GET", "/accounts/:accountId/subscription-summary", async ({ params }) => ({
      status: 200,
      body: await container.accountSummaryFinder.find(params.accountId),
    })),
  ];
}

function route(method, path, handler) {
  const names = [...path.matchAll(/:(\w+)/g)].map((match) => match[1]);
  const pattern = new RegExp(`^${path.replace(/:\w+/g, "([^/]+)")}$`);
  return { method, pattern, names, handler };
}
