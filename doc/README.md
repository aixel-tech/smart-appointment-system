# Smart Appointment Scheduling & Management System — Documentation Index

FYP project (Ahmad Hassan, Wahaj Fatima, Yumna Afzal). MVP-scoped planning docs, designed so an AI agent (or developer) can build the project directly from them.

**Read in this order:**

1. **[01-PRD.md](01-PRD.md)** — what we're building: scope, user stories, canonical business rules (BR-1…BR-8), decision log (D-01…D-16), success criteria for the FYP defense.
2. **[02-Technical-Architecture.md](02-Technical-Architecture.md)** — how: MERN stack, repo layout, data models & indexes, API surface, the atomic booking/concurrency design, Stripe + email + cron jobs, deployment.
3. **[03-Security-and-Access.md](03-Security-and-Access.md)** — auth (JWT split-token), RBAC, validation, payment security, hardening; ends with a pass/fail checklist (SEC §9).
4. **[04-Frontend-Spec.md](04-Frontend-Spec.md)** — routes, design tokens, components, page-by-page flows, and the demo acceptance checklist.
5. **[05-Feature-Tickets.md](05-Feature-Tickets.md)** — the 35-ticket build backlog in dependency order (Phase 0 → 7) with acceptance criteria per ticket.

**For the implementing agent:** start at ticket T-001 and proceed phase by phase. Business rules in the PRD win over anything ambiguous elsewhere. Keep commits small and per-ticket.
