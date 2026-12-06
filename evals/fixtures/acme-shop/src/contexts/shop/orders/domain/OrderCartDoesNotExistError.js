import { DomainError } from "../../../shared/domain/DomainError.js";

export class OrderCartDoesNotExistError extends DomainError {
  constructor(cartId) {
    super(`The cart <${cartId}> does not exist`);
    this.cartId = cartId;
  }
}
