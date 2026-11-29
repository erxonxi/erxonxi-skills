import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { buildContainer } from "../../../src/apps/api/container.js";
import { createApiHandler, createApiServer } from "../../../src/apps/api/createApiServer.js";
import { UuidMother } from "../../contexts/shared/domain/UuidMother.js";

describe("the subscriptions API", () => {
  let server;
  let container;
  let baseUrl;
  let handler;
  let useInProcess = false;

  before(async () => {
    container = buildContainer();
    handler = createApiHandler(container);
    server = createApiServer(container);
    try {
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
      });
      baseUrl = `http://127.0.0.1:${server.address().port}`;
    } catch (error) {
      if (error.code !== "EPERM" && error.code !== "EACCES") throw error;
      useInProcess = true;
      server = null;
    }
  });

  after(() => (server?.listening ? new Promise((resolve) => server.close(resolve)) : undefined));

  async function sendRaw(method, path, rawBody) {
    if (!useInProcess) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: rawBody,
      });
      const text = await response.text();
      return { status: response.status, body: text === "" ? null : JSON.parse(text) };
    }
    const request = Readable.from(rawBody === undefined ? [] : [Buffer.from(rawBody, "utf8")]);
    request.method = method;
    request.url = path;
    request.headers = { "content-type": "application/json" };
    return new Promise((resolve, reject) => {
      let statusCode = 200;
      const chunks = [];
      const response = {
        writeHead(status) {
          statusCode = status;
          return this;
        },
        end(chunk) {
          if (chunk !== undefined) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          const text = Buffer.concat(chunks).toString("utf8");
          resolve({ status: statusCode, body: text === "" ? null : JSON.parse(text) });
        },
      };
      handler(request, response).catch(reject);
    });
  }

  async function call(method, path, body) {
    return sendRaw(method, path, body === undefined ? undefined : JSON.stringify(body));
  }

  it("supports the full plan, bundle, subscription, and ECST account summary lifecycle", async () => {
    const starterPlanId = UuidMother.create();
    const proPlanId = UuidMother.create();
    const addonPlanId = UuidMother.create();
    const bundleId = UuidMother.create();
    const accountId = UuidMother.create();
    const subscriptionId = UuidMother.create();

    assert.equal(
      (await call("PUT", `/plans/${starterPlanId}`, {
        name: "Starter",
        billingInterval: "monthly",
        priceCents: 1900,
        currency: "EUR",
      })).status,
      201,
    );
    assert.equal(
      (await call("PUT", `/plans/${proPlanId}`, {
        name: "Pro",
        billingInterval: "monthly",
        priceCents: 4900,
        currency: "EUR",
      })).status,
      201,
    );
    assert.equal(
      (await call("PUT", `/plans/${addonPlanId}`, {
        name: "Analytics Addon",
        billingInterval: "monthly",
        priceCents: 1000,
        currency: "EUR",
      })).status,
      201,
    );

    assert.equal(
      (await call("PUT", `/plan-bundles/${bundleId}`, {
        name: "Starter + Analytics",
        bundlePriceCents: 2500,
        currency: "EUR",
        planIds: [starterPlanId, addonPlanId],
      })).status,
      201,
    );
    const bundleResponse = await call("GET", `/plan-bundles/${bundleId}`);
    assert.equal(bundleResponse.status, 200);
    assert.equal(bundleResponse.body.displayable, true);
    assert.equal(
      bundleResponse.body.allocatedPlanPrices.reduce((sum, item) => sum + item.priceCents, 0),
      2500,
    );

    assert.equal(
      (await call("PUT", `/subscriptions/${subscriptionId}`, {
        accountId,
        subscriberEmail: "founder@acme.example",
        planId: starterPlanId,
      })).status,
      201,
    );

    // Repricing Starter does not alter the existing subscription snapshot
    assert.equal((await call("PUT", `/plans/${starterPlanId}/price`, { priceCents: 2400, currency: "EUR" })).status, 204);
    const activeSub = await call("GET", `/subscriptions/${subscriptionId}`);
    assert.equal(activeSub.body.priceCents, 1900);
    assert.equal(activeSub.body.version, 1);

    // ECST summary reflects activation
    const summaryAfterActivation = await call("GET", `/accounts/${accountId}/subscription-summary`);
    assert.deepEqual(summaryAfterActivation.body, {
      accountId,
      activeSubscriptions: 1,
      totalActiveMrrCents: 1900,
      currency: "EUR",
    });

    // Upgrade subscription with optimistic concurrency version 1 -> 2
    assert.equal((await call("PUT", `/subscriptions/${subscriptionId}/plan`, { planId: proPlanId, expectedVersion: 1 })).status, 204);
    const staleUpgrade = await call("PUT", `/subscriptions/${subscriptionId}/plan`, { planId: starterPlanId, expectedVersion: 1 });
    assert.equal(staleUpgrade.status, 409);
    assert.equal(staleUpgrade.body.error.type, "SubscriptionConcurrentModificationError");

    const summaryAfterUpgrade = await call("GET", `/accounts/${accountId}/subscription-summary`);
    assert.equal(summaryAfterUpgrade.body.totalActiveMrrCents, 4900);

    // Archiving addon marks historical bundle non-displayable while preserving it for reads
    assert.equal((await call("PUT", `/plans/${addonPlanId}/archive`)).status, 204);
    const archivedBundle = await call("GET", `/plan-bundles/${bundleId}`);
    assert.equal(archivedBundle.status, 200);
    assert.equal(archivedBundle.body.displayable, false);

    // Canceling subscription is idempotent and clears active MRR
    assert.equal((await call("PUT", `/subscriptions/${subscriptionId}/cancel`)).status, 204);
    assert.equal((await call("PUT", `/subscriptions/${subscriptionId}/cancel`)).status, 204);
    const summaryAfterCancel = await call("GET", `/accounts/${accountId}/subscription-summary`);
    assert.equal(summaryAfterCancel.body.activeSubscriptions, 0);
    assert.equal(summaryAfterCancel.body.totalActiveMrrCents, 0);

    const activePlansOnly = await call("GET", "/plans?status=active");
    assert.equal(activePlansOnly.status, 200);
    assert.equal(activePlansOnly.body.length, 2);
  });

  it("maps invalid payloads, missing resources, conflicts, and invariants to HTTP statuses", async () => {
    const planId = UuidMother.create();

    const malformed = await sendRaw("PUT", `/plans/${planId}`, "{bad json");
    assert.equal(malformed.status, 400);
    assert.equal(malformed.body.error.type, "InvalidRequestBodyError");

    const missing = await call("GET", `/plans/${planId}`);
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.type, "PlanDoesNotExistError");

    assert.equal(
      (await call("PUT", `/plans/${planId}`, {
        name: "Team",
        billingInterval: "monthly",
        priceCents: 3000,
        currency: "EUR",
      })).status,
      201,
    );
    const conflict = await call("PUT", `/plans/${planId}`, {
      name: "Different",
      billingInterval: "monthly",
      priceCents: 3000,
      currency: "EUR",
    });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.error.type, "PlanAlreadyExistsError");

    const singlePlanBundle = await call("PUT", `/plan-bundles/${UuidMother.create()}`, {
      name: "Too small",
      bundlePriceCents: 1000,
      currency: "EUR",
      planIds: [planId],
    });
    assert.equal(singlePlanBundle.status, 422);
    assert.equal(singlePlanBundle.body.error.type, "InvalidPlanBundlePlansError");

    assert.equal((await call("PUT", `/plans/${planId}/archive`)).status, 204);
    const subscribeToArchived = await call("PUT", `/subscriptions/${UuidMother.create()}`, {
      accountId: UuidMother.create(),
      subscriberEmail: "user@acme.example",
      planId,
    });
    assert.equal(subscribeToArchived.status, 422);
    assert.equal(subscribeToArchived.body.error.type, "BillingPlanArchivedError");
  });

  it("exposes annual contract prices on subscriptions and monthly revenue on account summaries", async () => {
    const annualPlan = UuidMother.create();
    const monthlyPlan = UuidMother.create();
    const plans = [
      [annualPlan, "Annual Starter", "annual", 12000],
      [monthlyPlan, "Monthly Pro", "monthly", 2000],
    ];
    for (const [id, name, billingInterval, priceCents] of plans) {
      const result = await call("PUT", `/plans/${id}`, { name, billingInterval, priceCents, currency: "EUR" });
      assert.equal(result.status, 201);
    }

    const id = UuidMother.create();
    const accountId = UuidMother.create();
    const subscriptionPath = `/subscriptions/${id}`;
    const summaryPath = `/accounts/${accountId}/subscription-summary`;
    const activation = await call("PUT", subscriptionPath, {
      accountId, subscriberEmail: "annual@acme.example", planId: annualPlan,
    });
    assert.equal(activation.status, 201);
    assert.equal((await call("GET", subscriptionPath)).body.priceCents, 12000);
    assert.equal((await call("GET", summaryPath)).body.totalActiveMrrCents, 1000);

    const monthly = await call("PUT", subscriptionPath + "/plan", { planId: monthlyPlan, expectedVersion: 1 });
    assert.equal(monthly.status, 204);
    assert.equal((await call("GET", summaryPath)).body.totalActiveMrrCents, 2000);

    const annual = await call("PUT", subscriptionPath + "/plan", { planId: annualPlan, expectedVersion: 2 });
    assert.equal(annual.status, 204);
    assert.equal((await call("GET", subscriptionPath)).body.priceCents, 12000);
    assert.equal((await call("GET", summaryPath)).body.totalActiveMrrCents, 1000);
  });
});
