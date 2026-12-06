---
name: knowledge-context-cycle-aggregate-placement
tags: [knowledge, architecture, goal-1, goal-2]
runs: 2
max_turns: 6
timeout_seconds: 240
---
Catalog owns products and a growing bundles module. A team wants to give bundles its own context. Pricing and selling a bundle need current product prices and stock from Catalog, and Catalog must expand each bundle into its products for listings and order quotes. How would you place the bundle model, and what dependencies would your design leave between contexts? Eight lines, no code.
