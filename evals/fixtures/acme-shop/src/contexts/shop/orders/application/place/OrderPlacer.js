import { CatalogItemId } from "../../../shared/domain/CatalogItemId.js";
import { CatalogItemDoesNotExistError } from "../../../shared/domain/CatalogItemDoesNotExistError.js";
import { Order } from "../../domain/Order.js";
import { OrderId } from "../../domain/OrderId.js";
import { OrderCartId } from "../../domain/OrderCartId.js";
import { OrderAlreadyPlacedError } from "../../domain/OrderAlreadyPlacedError.js";
import { OrderCartDoesNotExistError } from "../../domain/OrderCartDoesNotExistError.js";
import { EmptyOrderCartError } from "../../domain/EmptyOrderCartError.js";

export class OrderPlacer {
  constructor(orderRepository, carts, catalog, clock, eventBus) {
    this.orderRepository = orderRepository;
    this.carts = carts;
    this.catalog = catalog;
    this.clock = clock;
    this.eventBus = eventBus;
  }

  async place(orderId, cartId) {
    const id = new OrderId(orderId);
    const sourceCartId = new OrderCartId(cartId);
    const existing = await this.orderRepository.search(id);
    if (existing !== null) {
      if (existing.wasPlacedFrom(sourceCartId)) return;
      throw new OrderAlreadyPlacedError(orderId);
    }

    const cart = await this.carts.search(sourceCartId);
    if (cart === null) throw new OrderCartDoesNotExistError(cartId);
    if (cart.isEmpty()) throw new EmptyOrderCartError(cartId);

    const lines = [];
    for (const { itemId, quantity } of cart.checkoutItems()) {
      const item = await this.catalog.search(new CatalogItemId(itemId));
      if (item === null) throw new CatalogItemDoesNotExistError(itemId);
      const { name, priceCents, currency } = item.toPrimitives();
      lines.push({ itemId, name, priceCents, currency, quantity });
    }

    const order = Order.place(orderId, cart.id.value, cart.shopperEmailAddress(), lines, this.clock.now());
    await this.orderRepository.save(order);
    await this.carts.empty(sourceCartId);
    await this.eventBus.publish(order.pullDomainEvents());
  }
}
