import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { buildContainer } from "../../../src/apps/api/container.js";
import { createApiHandler, createApiServer } from "../../../src/apps/api/createApiServer.js";
import { UuidMother } from "../../contexts/shared/domain/UuidMother.js";

describe("the shop API", () => {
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

  it("lets a shopper buy a product and emails the confirmation", async () => {
    const productId = UuidMother.create();
    const cartId = UuidMother.create();
    const orderId = UuidMother.create();

    assert.equal((await call("PUT", `/products/${productId}`, { name: "Blue mug", priceCents: 800, stock: 10 })).status, 201);
    assert.equal((await call("PUT", `/products/${productId}/price`, { priceCents: 900 })).status, 204);
    assert.equal((await call("PUT", `/products/${productId}/stock`, { stock: 8 })).status, 204);
    assert.deepEqual((await call("GET", "/products?q=mug")).body.map((p) => p.priceCents), [900]);

    assert.equal((await call("PUT", `/carts/${cartId}`, { shopperEmail: "shopper@example.com" })).status, 201);
    assert.equal((await call("PUT", `/carts/${cartId}/items/${productId}`, { quantity: 2 })).status, 204);
    assert.equal((await call("PUT", `/orders/${orderId}`, { cartId })).status, 201);
    assert.equal((await call("PUT", `/orders/${orderId}`, { cartId })).status, 201);

    assert.equal(container.emailSender.sent.length, 1);
    assert.equal(container.emailSender.sent[0].to, "shopper@example.com");
    assert.match(container.emailSender.sent[0].body, /18\.00/);

    const conflictingOrder = await call("PUT", `/orders/${orderId}`, { cartId: UuidMother.create() });
    assert.equal(conflictingOrder.status, 409);
    assert.equal(conflictingOrder.body.error.type, "OrderAlreadyPlacedError");
  });

  it("maps domain errors to statuses", async () => {
    const productId = UuidMother.create();

    const malformed = await sendRaw("PUT", `/products/${productId}`, "{bad json");
    assert.equal(malformed.status, 400);
    assert.equal(malformed.body.error.type, "InvalidRequestBodyError");

    const missing = await call("GET", `/products/${productId}`);
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.type, "ProductDoesNotExistError");

    const invalid = await call("PUT", `/products/${productId}`, { name: "Mug", priceCents: -5, stock: 1 });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.type, "InvalidProductPriceError");

    assert.equal((await call("PUT", `/products/${productId}`, { name: "Mug", priceCents: 5, stock: 1 })).status, 201);
    assert.equal((await call("PUT", `/products/${productId}`, { name: "Mug", priceCents: 5, stock: 1 })).status, 201);
    const conflict = await call("PUT", `/products/${productId}`, { name: "Other mug", priceCents: 5, stock: 1 });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.error.type, "ProductAlreadyExistsError");

    const cartId = UuidMother.create();
    await call("PUT", `/carts/${cartId}`, { shopperEmail: "shopper@example.com" });
    const empty = await call("PUT", `/orders/${UuidMother.create()}`, { cartId });
    assert.equal(empty.status, 422);
    assert.equal(empty.body.error.type, "EmptyOrderCartError");
  });
});
