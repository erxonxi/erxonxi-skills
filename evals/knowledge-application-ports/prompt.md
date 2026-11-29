---
name: knowledge-application-ports
tags: [knowledge, architecture, goal-1, goal-2]
runs: 2
max_turns: 6
timeout_seconds: 240
---
Design question, no code to read. In our TypeScript hexagonal backend, a use case in `application/find-sponsored/` declares `interface OrganizationProjects { searchByOrganization(orgId: string): Promise<string[]> }` in its own file, and another use case in `application/issue/` returns a response DTO with a callback `renew?: (files: FileMap) => Promise<void>` that closes over repositories and a unit of work. Is either acceptable? Where should each belong? Eight lines, no code.
