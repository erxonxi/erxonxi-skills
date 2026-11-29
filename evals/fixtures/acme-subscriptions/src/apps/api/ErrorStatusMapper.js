import { InvalidUuidError } from "../../contexts/shared/domain/InvalidUuidError.js";
import { InvalidMoneyError } from "../../contexts/shared/domain/InvalidMoneyError.js";
import { CurrencyMismatchError } from "../../contexts/shared/domain/CurrencyMismatchError.js";
import { InvalidPlanIdError } from "../../contexts/plans/shared/domain/InvalidPlanIdError.js";
import { InvalidPlanNameError } from "../../contexts/plans/plans/domain/InvalidPlanNameError.js";
import { InvalidBillingIntervalError } from "../../contexts/plans/plans/domain/InvalidBillingIntervalError.js";
import { InvalidPlanStatusError } from "../../contexts/plans/plans/domain/InvalidPlanStatusError.js";
import { PlanDoesNotExistError } from "../../contexts/plans/plans/domain/PlanDoesNotExistError.js";
import { PlanAlreadyExistsError } from "../../contexts/plans/plans/domain/PlanAlreadyExistsError.js";
import { PlanArchivedError } from "../../contexts/plans/plans/domain/PlanArchivedError.js";
import { InvalidPlanBundleIdError } from "../../contexts/plans/bundles/domain/InvalidPlanBundleIdError.js";
import { InvalidPlanBundleNameError } from "../../contexts/plans/bundles/domain/InvalidPlanBundleNameError.js";
import { InvalidPlanBundlePlansError } from "../../contexts/plans/bundles/domain/InvalidPlanBundlePlansError.js";
import { PlanBundleDoesNotExistError } from "../../contexts/plans/bundles/domain/PlanBundleDoesNotExistError.js";
import { PlanBundleAlreadyExistsError } from "../../contexts/plans/bundles/domain/PlanBundleAlreadyExistsError.js";
import { BundlePlanDoesNotExistError } from "../../contexts/plans/bundles/domain/BundlePlanDoesNotExistError.js";
import { InvalidAccountIdError } from "../../contexts/billing/shared/domain/InvalidAccountIdError.js";
import { InvalidSubscriberEmailError } from "../../contexts/billing/shared/domain/InvalidSubscriberEmailError.js";
import { InvalidBillingPlanIdError } from "../../contexts/billing/shared/domain/InvalidBillingPlanIdError.js";
import { BillingPlanDoesNotExistError } from "../../contexts/billing/shared/domain/BillingPlanDoesNotExistError.js";
import { BillingPlanArchivedError } from "../../contexts/billing/shared/domain/BillingPlanArchivedError.js";
import { InvalidSubscriptionIdError } from "../../contexts/billing/subscriptions/domain/InvalidSubscriptionIdError.js";
import { InvalidSubscriptionStatusError } from "../../contexts/billing/subscriptions/domain/InvalidSubscriptionStatusError.js";
import { SubscriptionDoesNotExistError } from "../../contexts/billing/subscriptions/domain/SubscriptionDoesNotExistError.js";
import { SubscriptionAlreadyExistsError } from "../../contexts/billing/subscriptions/domain/SubscriptionAlreadyExistsError.js";
import { SubscriptionAlreadyCanceledError } from "../../contexts/billing/subscriptions/domain/SubscriptionAlreadyCanceledError.js";
import { SubscriptionConcurrentModificationError } from "../../contexts/billing/subscriptions/domain/SubscriptionConcurrentModificationError.js";
import { InvalidSummaryAccountIdError } from "../../contexts/reporting/account-summaries/domain/InvalidSummaryAccountIdError.js";
import { AccountSummaryDoesNotExistError } from "../../contexts/reporting/account-summaries/domain/AccountSummaryDoesNotExistError.js";
import { InvalidRequestBodyError } from "./InvalidRequestBodyError.js";

const STATUS_BY_ERROR = [
  [InvalidRequestBodyError, 400],
  [InvalidUuidError, 400],
  [InvalidMoneyError, 400],
  [InvalidPlanIdError, 400],
  [InvalidPlanNameError, 400],
  [InvalidBillingIntervalError, 400],
  [InvalidPlanStatusError, 400],
  [InvalidPlanBundleIdError, 400],
  [InvalidPlanBundleNameError, 400],
  [InvalidAccountIdError, 400],
  [InvalidSubscriberEmailError, 400],
  [InvalidBillingPlanIdError, 400],
  [InvalidSubscriptionIdError, 400],
  [InvalidSubscriptionStatusError, 400],
  [InvalidSummaryAccountIdError, 400],
  [PlanDoesNotExistError, 404],
  [PlanBundleDoesNotExistError, 404],
  [BundlePlanDoesNotExistError, 404],
  [BillingPlanDoesNotExistError, 404],
  [SubscriptionDoesNotExistError, 404],
  [AccountSummaryDoesNotExistError, 404],
  [PlanAlreadyExistsError, 409],
  [PlanArchivedError, 409],
  [PlanBundleAlreadyExistsError, 409],
  [SubscriptionAlreadyExistsError, 409],
  [SubscriptionAlreadyCanceledError, 409],
  [SubscriptionConcurrentModificationError, 409],
  [CurrencyMismatchError, 422],
  [InvalidPlanBundlePlansError, 422],
  [BillingPlanArchivedError, 422],
];

/** The only place where business errors become HTTP statuses. Anything unknown is a 500 that hides the message. */
export class ErrorStatusMapper {
  map(error) {
    const known = STATUS_BY_ERROR.find(([errorClass]) => error instanceof errorClass);
    if (known === undefined) {
      return { status: 500, body: { error: { type: "InternalError", message: "Internal error" } } };
    }
    return { status: known[1], body: { error: { type: error.name, message: error.message } } };
  }
}
