# Tripify — Project Documentation Pack

> **Historical note:** this is the README of the documentation pack the app was built from (before any code existed). For the app itself — features, how to run it and test it — see the [main README](../README.md). Decisions made since are in [`DECISIONS.md`](DECISIONS.md).

This folder contains the ten approved Tripify project documents and this handoff README.

## Important provenance note

Documents `PRD.md` through `API.md` (Documents 1–6) and `SECURITY.md` (Document 7) have been reconstructed from the approved decisions and retained project summaries after the original full document text was not available in the current context. They preserve the known approved decisions and explicitly mark unresolved decisions. They are **not verbatim copies** of the earlier approved WritingBlocks.

Documents 8–10 (`CODE_STYLE.md`, `TESTING.md`, and `AGENTS.md`) are also compiled from the retained approved content summaries for consistency in this package. Treat this ZIP as a carefully reconstructed implementation baseline, not as a byte-for-byte archive of the original chat documents. If exact original wording is later recovered, compare it before replacing these files.

## Included files

1. `PRD.md` — product requirements
2. `DESIGN_SYSTEM.md` — visual and interaction design baseline
3. `UX_FLOWS.md` — user journeys and behavior
4. `ARCHITECTURE.md` — system architecture
5. `DATABASE.md` — logical database design
6. `API.md` — API resource and behavior specification
7. `SECURITY.md` — security baseline and mandatory 18-lock audit
8. `CODE_STYLE.md` — engineering conventions
9. `TESTING.md` — test strategy and acceptance requirements
10. `AGENTS.md` — mandatory instructions for AI coding agents

## Instructions for VS Code + Claude Code / Ponytail

**Documentation-first is mandatory. Do not start coding immediately.**

1. Open the existing Tripify repository in VS Code.
2. Copy this `Tripify-docs` folder into the repository root (or keep it in a clearly named `docs/` location and update references consistently).
3. Ask Claude Code/Ponytail to read all ten documents in the exact order listed in `AGENTS.md`.
4. Ask the agent to inspect the existing repository, Git status, scripts, and current implementation before changing anything.
5. Ask for a gap analysis and phased implementation plan first.
6. Require the agent to list unresolved decisions and ask you before choosing any of them.
7. Approve implementation phases one at a time.
8. Require relevant tests and an accurate completion report for every phase.

### Non-negotiable instructions

- Do not invent requirements.
- Do not silently resolve items marked **OPEN QUESTION** or **PROPOSAL**.
- Do not change approved product, architecture, design, database, API, or security decisions without approval.
- Do not use an LLM for authoritative expense, allocation, currency, balance, or settlement calculations.
- Do not expose secrets or commit `.env` files.
- Do not perform destructive repository or database operations without approval.
- The first security audit must be read-only and must follow `SECURITY.md`.
- This ZIP contains documentation only. It intentionally contains no application source code, migrations, or project scaffold.

## Suggested first prompt

> Read `Tripify-docs/README.md` and then all ten documents in the exact order specified in `AGENTS.md`. Do not write or modify code yet. Inspect the existing repository and Git status, then report: (1) current architecture and folder structure, (2) which requirements are already implemented, partially implemented, or missing, (3) conflicts or unresolved decisions in the docs, and (4) a phased implementation plan. Do not invent requirements or make decisions marked OPEN QUESTION/PROPOSAL. Wait for my approval before coding.

## Document control

- Product: Tripify
- Status: Approved documentation baseline, reconstructed package
- Package date: 2026-12-07
- Implementation must follow the most recently user-approved versions of these documents.
