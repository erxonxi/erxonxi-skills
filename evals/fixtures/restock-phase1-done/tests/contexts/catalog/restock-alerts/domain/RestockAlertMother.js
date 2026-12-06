import { RestockAlert } from "../../../../../src/contexts/catalog/restock-alerts/domain/RestockAlert.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

export class RestockAlertMother {
  static create(overrides) {
    return RestockAlert.fromPrimitives({
      id: UuidMother.create(),
      productId: UuidMother.create(),
      email: `shopper-${Math.floor(Math.random() * 1000)}@example.com`,
      ...overrides,
    });
  }
}
