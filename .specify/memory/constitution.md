<!--
Sync Impact Report
==================
Version change: (unversioned template) → 1.0.0
Bump rationale: initial ratification; all placeholders replaced with concrete governance content.

Modified principles (template slot → new title):
  - [PRINCIPLE_1_NAME] → I. Readable, Consistent Code
  - [PRINCIPLE_2_NAME] → II. Test-First Development (NON-NEGOTIABLE)
  - [PRINCIPLE_3_NAME] → III. Layered, Trustworthy Test Suite
  - [PRINCIPLE_4_NAME] → IV. Modular, Maintainable Design
  - [PRINCIPLE_5_NAME] → V. Simplicity and Explicitness

Added sections:
  - Quality Standards (was [SECTION_2_NAME])
  - Development Workflow & Quality Gates (was [SECTION_3_NAME])
  - Governance (filled)

Removed sections: none

Templates requiring updates: none modified by this command (dependent templates read the
constitution at runtime). Recommended manual check:
  ⚠ .specify/templates/plan-template.md — confirm "Constitution Check" gates map to
    Principles I–V
  ⚠ .specify/templates/tasks-template.md — confirm tests-before-implementation ordering

Follow-up TODOs:
  - Concrete tool names (linter, formatter, type checker, test runner) are intentionally
    stack-agnostic until the tech stack is chosen in the first /speckit-plan; record them
    in the plan and, if desired, amend this constitution (PATCH).
  - Ratification date set to the date of first adoption (2026-11-25); adjust if the
    project adopted these rules earlier.
-->

# Pixfect Constitution

## Core Principles

### I. Readable, Consistent Code

Code is written for the next reader first and the machine second.

- All code MUST pass the project's automated formatter and linter with zero warnings
  before merge; rule suppressions MUST be local, minimal, and carry a comment explaining why.
- Names MUST describe intent (domain terms over abbreviations); a function MUST do one
  thing that can be stated in a single sentence.
- Functions SHOULD stay under ~50 lines and modules under ~400 lines; exceeding either
  requires a justification in review.
- Statically checkable languages MUST be type-checked in strict mode; public interfaces
  MUST have explicit types.
- Comments explain *why*, not *what*; dead code, commented-out code, and unexplained
  `TODO`s MUST NOT be merged (a `TODO` MUST reference an issue or task ID).
- Errors MUST be handled explicitly: no silently swallowed exceptions, no bare
  catch-alls without re-raise or logged justification.

**Rationale**: Consistent, self-explanatory code lowers review cost and onboarding time and
is the cheapest defense against defects.

### II. Test-First Development (NON-NEGOTIABLE)

- Every behavior change MUST start with a failing test that expresses the requirement
  (Red → Green → Refactor).
- Every bug fix MUST include a regression test that fails without the fix.
- Implementation tasks MUST NOT be marked complete until their tests pass locally and in CI.
- Tests MUST be deterministic: no reliance on wall-clock time, randomness, network, or test
  ordering unless explicitly controlled (fixed seeds, fake clocks, local fakes).

**Rationale**: Writing the test first forces a clear specification of behavior, prevents
untested code from reaching main, and makes refactoring safe.

### III. Layered, Trustworthy Test Suite

- The suite MUST follow a testing pyramid: many fast unit tests, fewer integration tests,
  and a small set of end-to-end tests for critical user journeys.
- Integration or contract tests are REQUIRED for: public APIs, persistence boundaries,
  inter-module/service contracts, external integrations, and file/image format handling.
- Line coverage on changed code MUST be ≥ 80%; overall coverage MUST NOT decrease on merge.
  Coverage is a floor, not a goal — assertions MUST verify behavior, not merely execute code.
- The unit test suite MUST run in under 60 seconds locally; slower tests MUST be tagged and
  run in a separate CI stage.
- Flaky tests MUST be fixed or quarantined with a tracking issue within one working day;
  a quarantined test MUST NOT stay quarantined longer than two weeks.

**Rationale**: A fast, reliable suite is only valuable if developers trust and run it;
coverage without meaningful assertions gives false confidence.

### IV. Modular, Maintainable Design

- Code MUST be organized into cohesive modules with a single, documented responsibility and
  an explicit public interface; internals MUST NOT be imported across module boundaries.
- Dependencies MUST point inward: domain logic MUST NOT depend on frameworks, I/O, or UI
  layers; side effects live at the edges behind interfaces that can be faked in tests.
- Circular dependencies between modules are prohibited.
- Duplication of non-trivial logic (rule of three) MUST be refactored into a shared unit.
- Every module MUST be independently testable without starting the whole application.
- Breaking changes to a public interface MUST be documented and versioned (see
  Governance and Quality Standards).

**Rationale**: Clear boundaries localize change, keep the cost of new features flat over
time, and make the codebase testable by construction.

### V. Simplicity and Explicitness

- Implement the simplest solution that satisfies the current specification (YAGNI);
  speculative abstractions, configuration, or extension points MUST NOT be added without a
  concrete requirement.
- Each new third-party dependency MUST be justified in the plan or PR (purpose, maintenance
  status, license, size) and pinned via a lockfile.
- Any deviation from these principles MUST be recorded in the plan's Complexity Tracking
  table with the simpler alternative that was rejected and why.
- Prefer explicit over implicit: no hidden global state, no magic values (use named
  constants), configuration via explicit, validated inputs.

**Rationale**: Every line and dependency is a maintenance liability; complexity must earn
its place.

## Quality Standards

- **Tooling**: The project MUST define one formatter, one linter, one type checker (where
  applicable), and one test runner, all invocable through a single documented command
  (e.g., `make check` or equivalent). The concrete tools are fixed in the first
  implementation plan.
- **Python tooling**: When Python is used, environments, dependencies, and script execution
  MUST be managed with `uv`; dependencies MUST be locked (`uv.lock`).
- **Reproducibility**: Builds and test runs MUST be reproducible from a clean checkout using
  only documented commands and the lockfile.
- **Documentation**: Each module MUST have a short header or README describing its
  responsibility and public interface. User-visible behavior changes MUST update the
  relevant docs in the same change.
- **Versioning**: Released artifacts follow Semantic Versioning (MAJOR.MINOR.PATCH);
  breaking changes MUST be listed in a changelog entry.
- **Security hygiene**: Secrets MUST NOT be committed; dependencies MUST be scanned for
  known vulnerabilities in CI, and high/critical findings block release.

## Development Workflow & Quality Gates

1. **Specify → Plan → Tasks → Implement**: Features flow through the Spec Kit workflow.
   The plan's Constitution Check MUST pass (or deviations be justified) before tasks are
   generated, and be re-checked after design.
2. **Task ordering**: In `tasks.md`, test tasks MUST precede the implementation tasks they
   cover.
3. **Small changes**: Pull requests SHOULD stay under ~400 changed lines (excluding
   generated files and lockfiles); larger changes MUST be split or justified.
4. **Automated gates (CI, all blocking)**: format check, lint, type check, full test suite,
   coverage thresholds from Principle III, dependency vulnerability scan.
5. **Review**: Every change requires at least one review that explicitly verifies
   compliance with Principles I–V. A reviewer MUST reject changes lacking required tests.
6. **Definition of Done**: Tests written first and passing, gates green, docs updated, no
   unresolved review comments, no new unjustified complexity.

## Governance

- This constitution supersedes all other development practices for Pixfect. Where a
  guideline conflicts with it, the constitution wins.
- **Amendments**: Proposed via a change to `.specify/memory/constitution.md` that includes a
  Sync Impact Report, the rationale, and a migration plan for existing code if rules
  tighten. Amendments take effect once approved by the project maintainer(s) and merged.
- **Versioning policy**: MAJOR for removing or redefining a principle in a
  backward-incompatible way; MINOR for adding a principle/section or materially expanding
  guidance; PATCH for clarifications and wording fixes.
- **Compliance review**: Every plan (`/speckit-plan`) and every pull request MUST verify
  compliance. A full review of the codebase against this constitution SHOULD be performed at
  least once per release cycle, and findings tracked as tasks.
- **Exceptions**: Temporary exceptions MUST be documented in the plan's Complexity Tracking
  table with an owner and an expiry/removal condition.

**Version**: 1.0.0 | **Ratified**: 2026-11-25 | **Last Amended**: 2026-11-25
