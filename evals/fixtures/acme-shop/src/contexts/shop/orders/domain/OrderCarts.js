/**
 * Port owned by the orders module. Implementations: InProcessOrderCarts.
 *
 * search(id: OrderCartId): Promise<OrderCart | null>
 * empty(id: OrderCartId): Promise<void>
 */
export class OrderCarts {
  async search(_id) { throw new Error("not implemented"); }
  async empty(_id) { throw new Error("not implemented"); }
}
