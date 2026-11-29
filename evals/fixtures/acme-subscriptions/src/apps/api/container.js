import { InMemoryEventBus } from "../../contexts/shared/infrastructure/InMemoryEventBus.js";
import { InMemoryPlanRepository } from "../../contexts/plans/plans/infrastructure/InMemoryPlanRepository.js";
import { PlanCreator } from "../../contexts/plans/plans/application/create/PlanCreator.js";
import { PlanFinder } from "../../contexts/plans/plans/application/find/PlanFinder.js";
import { PlansSearcher } from "../../contexts/plans/plans/application/search/PlansSearcher.js";
import { PlanRepricer } from "../../contexts/plans/plans/application/reprice/PlanRepricer.js";
import { PlanArchiver } from "../../contexts/plans/plans/application/archive/PlanArchiver.js";
import { InMemoryPlanBundleRepository } from "../../contexts/plans/bundles/infrastructure/InMemoryPlanBundleRepository.js";
import { InProcessBundlePlans } from "../../contexts/plans/bundles/infrastructure/InProcessBundlePlans.js";
import { PlanBundleCreator } from "../../contexts/plans/bundles/application/create/PlanBundleCreator.js";
import { PlanBundleFinder } from "../../contexts/plans/bundles/application/find/PlanBundleFinder.js";
import { BundlePlanArchiveReflector } from "../../contexts/plans/bundles/application/reflect-plan-archive/BundlePlanArchiveReflector.js";
import { MarkBundlePlanArchivedOnPlanArchived } from "../../contexts/plans/bundles/infrastructure/MarkBundlePlanArchivedOnPlanArchived.js";
import { InProcessBillingPlans } from "../../contexts/billing/shared/infrastructure/InProcessBillingPlans.js";
import { InMemorySubscriptionRepository } from "../../contexts/billing/subscriptions/infrastructure/InMemorySubscriptionRepository.js";
import { SubscriptionActivator } from "../../contexts/billing/subscriptions/application/activate/SubscriptionActivator.js";
import { SubscriptionPlanUpgrader } from "../../contexts/billing/subscriptions/application/upgrade/SubscriptionPlanUpgrader.js";
import { SubscriptionCanceler } from "../../contexts/billing/subscriptions/application/cancel/SubscriptionCanceler.js";
import { SubscriptionFinder } from "../../contexts/billing/subscriptions/application/find/SubscriptionFinder.js";
import { InMemoryAccountSubscriptionSummaryRepository } from "../../contexts/reporting/account-summaries/infrastructure/InMemoryAccountSubscriptionSummaryRepository.js";
import { AccountSubscriptionActivationRecorder } from "../../contexts/reporting/account-summaries/application/record-activation/AccountSubscriptionActivationRecorder.js";
import { AccountSubscriptionUpgradeRecorder } from "../../contexts/reporting/account-summaries/application/record-upgrade/AccountSubscriptionUpgradeRecorder.js";
import { AccountSubscriptionCancellationRecorder } from "../../contexts/reporting/account-summaries/application/record-cancellation/AccountSubscriptionCancellationRecorder.js";
import { AccountSummaryFinder } from "../../contexts/reporting/account-summaries/application/find/AccountSummaryFinder.js";
import { RecordActivationOnSubscriptionActivated } from "../../contexts/reporting/account-summaries/infrastructure/RecordActivationOnSubscriptionActivated.js";
import { RecordUpgradeOnSubscriptionPlanUpgraded } from "../../contexts/reporting/account-summaries/infrastructure/RecordUpgradeOnSubscriptionPlanUpgraded.js";
import { RecordCancellationOnSubscriptionCanceled } from "../../contexts/reporting/account-summaries/infrastructure/RecordCancellationOnSubscriptionCanceled.js";

/** Composition root of the API: binds every port to its adapter and builds the use cases. */
export function buildContainer() {
  const accountSummaryRepository = new InMemoryAccountSubscriptionSummaryRepository();
  const eventBus = new InMemoryEventBus((dispatch) => accountSummaryRepository.transaction(dispatch));

  const planRepository = new InMemoryPlanRepository();
  const planFinder = new PlanFinder(planRepository);

  const bundleRepository = new InMemoryPlanBundleRepository();
  const bundlePlans = new InProcessBundlePlans(planFinder);
  const bundlePlanArchiveReflector = new BundlePlanArchiveReflector(bundleRepository);

  const billingPlans = new InProcessBillingPlans(planFinder);
  const subscriptionRepository = new InMemorySubscriptionRepository();

  const activationRecorder = new AccountSubscriptionActivationRecorder(accountSummaryRepository);
  const upgradeRecorder = new AccountSubscriptionUpgradeRecorder(accountSummaryRepository);
  const cancellationRecorder = new AccountSubscriptionCancellationRecorder(accountSummaryRepository);

  eventBus.addSubscriber(new MarkBundlePlanArchivedOnPlanArchived(bundlePlanArchiveReflector));
  eventBus.addSubscriber(new RecordActivationOnSubscriptionActivated(activationRecorder));
  eventBus.addSubscriber(new RecordUpgradeOnSubscriptionPlanUpgraded(upgradeRecorder));
  eventBus.addSubscriber(new RecordCancellationOnSubscriptionCanceled(cancellationRecorder));

  return {
    eventBus,
    planCreator: new PlanCreator(planRepository, eventBus),
    planFinder,
    plansSearcher: new PlansSearcher(planRepository),
    planRepricer: new PlanRepricer(planRepository, eventBus),
    planArchiver: new PlanArchiver(planRepository, eventBus),
    planBundleCreator: new PlanBundleCreator(bundleRepository, bundlePlans, eventBus),
    planBundleFinder: new PlanBundleFinder(bundleRepository),
    subscriptionActivator: new SubscriptionActivator(subscriptionRepository, billingPlans, eventBus),
    subscriptionPlanUpgrader: new SubscriptionPlanUpgrader(subscriptionRepository, billingPlans, eventBus),
    subscriptionCanceler: new SubscriptionCanceler(subscriptionRepository, eventBus),
    subscriptionFinder: new SubscriptionFinder(subscriptionRepository),
    accountSummaryFinder: new AccountSummaryFinder(accountSummaryRepository),
  };
}
