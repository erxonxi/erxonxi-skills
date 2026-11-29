---
type: llm
---
Pass if the recommendation satisfies both Tier 1 checks. Judge the proposed test by how it observes the registrar's behavior.

**Tier 1 — Port and assertion invariants**

1. Inject test doubles for the registrar's own `UserRepository` and `EventBus` ports. Reject module mocking or mocking a third-party ORM, SQL client or database driver.
2. The doubles expose intent-named setup or assertions for boundary outcomes, such as `shouldSave(user)` and `shouldPublish(events)`. Raw Jest call assertions alone or checks of private interactions fail this criterion.

**Tier 3 — Valid implementations**

Accept handwritten classes implementing each port (e.g. `MockUserRepository implements UserRepository`) or an equivalent generic mock helper exposing the same intent-named methods or assertions. Either can encapsulate Jest spies.
