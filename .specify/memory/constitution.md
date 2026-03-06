<!--
  SYNC IMPACT REPORT
  ==================
  Version change: (unversioned template) → 1.0.0
  Bump type: MAJOR — initial ratification, replacing blank template with full constitution.

  Principles added:
  - I. Code Quality (new)
  - II. Testing Standards (new)
  - III. User Experience Consistency (new)
  - IV. Performance Requirements (new)

  Sections added:
  - Development Workflow (new)
  - Quality Gates (new)
  - Governance (new)

  Sections removed:
  - None (first ratification)

  Templates checked:
  ✅ .specify/templates/plan-template.md — Constitution Check section is dynamically
     resolved at plan time; no structural update needed. Principles I–IV will be cited.
  ✅ .specify/templates/spec-template.md — Existing sections (User Scenarios & Testing,
     Requirements, Success Criteria) align with all four principles; no update needed.
  ✅ .specify/templates/tasks-template.md — Test-first task ordering (T010/T011 before
     implementation) aligns with Principle II; Quality Gates phase aligns with Principle I
     and IV; no structural update needed.
  ⚠ .specify/templates/commands/*.md — Directory does not exist; commands reside in
     .claude/commands/ instead. Cross-reference check deferred to that path.
  ⚠ README.md — Does not exist yet; no updates possible.

  Deferred TODOs:
  - None; all placeholders resolved on first ratification.
-->

# spec-kit-play Constitution

## Core Principles

### I. Code Quality

Every line of merged code MUST meet the following non-negotiable standards:

- Code MUST be readable without inline comments explaining *what* it does;
  comments explain *why* only.
- Functions and methods MUST have a single, clearly stated responsibility (SRP).
- Cyclomatic complexity MUST NOT exceed 10 per function; complex logic MUST be
  decomposed into named sub-functions with descriptive identifiers.
- External dependencies MUST be justified; no library is added without an
  explicit, documented rationale in the relevant plan or PR.
- Dead code, commented-out blocks, and unused imports MUST NOT exist in merged
  commits.
- Code style MUST be enforced via automated linting; manual style decisions
  that conflict with the linter are not permitted.

**Rationale**: Maintainability and onboarding speed degrade rapidly with
accumulated complexity. Enforcing quality at the code level eliminates entire
categories of bugs and reduces review burden across the team.

### II. Testing Standards

All features MUST adhere to a test-first discipline:

- Tests MUST be written and reviewed before implementation begins; the
  Red → Green → Refactor cycle is strictly enforced.
- Unit test coverage MUST be ≥ 80% for all new modules; coverage MUST NOT
  regress on existing modules.
- Contract tests MUST exist for every public API surface or inter-service
  boundary change.
- Integration tests MUST cover all critical user journeys defined in spec.md.
- Tests MUST be deterministic; flaky tests MUST be fixed or removed before
  merging — they are never tolerated in the main suite.
- Test names MUST describe the scenario and expected outcome, not the
  implementation detail.

**Rationale**: Tests written after implementation verify code, not
requirements. Test-first validates design early and produces an executable
specification that serves as living documentation.

### III. User Experience Consistency

All user-facing surfaces MUST adhere to consistent interaction patterns:

- UI components and CLI outputs MUST follow the established design system
  conventions (typography, spacing, color tokens, or text formatting) without
  exception.
- Error messages MUST be actionable: they MUST state what failed, why it
  failed, and how the user can resolve it.
- Response formats MUST be structurally consistent: identical operations MUST
  produce structurally identical outputs across the product.
- Breaking UX changes MUST be flagged in the feature spec and communicated via
  deprecation notices before removal.
- Accessibility (WCAG 2.1 AA) MUST be validated for any web-facing surface
  before that surface ships.

**Rationale**: Inconsistent UX erodes user trust and increases support burden.
Predictable, consistent interfaces lower cognitive load and make the product
learnable.

### IV. Performance Requirements

Features MUST meet performance budgets before shipping:

- API responses and UI interactions MUST meet the p95 latency targets defined
  in the feature spec; the absence of a latency target is a spec defect that
  MUST be resolved before implementation begins.
- No feature MUST introduce a measurable regression (> 5%) to existing
  performance benchmarks without explicit documented approval.
- Memory allocations and resource usage MUST be profiled and documented for
  any compute-intensive feature.
- Performance tests MUST be included in the CI pipeline; failures block merges
  with no exceptions.

**Rationale**: Performance is a feature. Retroactive optimization is expensive
and disruptive; budgets defined upfront create accountability and prevent
gradual degradation.

## Development Workflow

Contributions follow this non-negotiable sequence:

1. **Specify**: Feature spec (`spec.md`) is drafted and approved before any
   code is written.
2. **Plan**: Implementation plan (`plan.md`) is generated and Constitution
   Check gate passes all four principles.
3. **Tasks**: Task list (`tasks.md`) is generated with dependency order
   confirmed and test-first tasks listed before implementation tasks.
4. **Implement**: Code is written in task order; each task is committed
   atomically with a meaningful commit message.
5. **Review**: Pull request is reviewed against the spec acceptance criteria
   and verified against all four constitution principles.
6. **Merge**: All CI quality gates MUST be green with no suppressions.

Skipping any step is a constitution violation. Intentional skips MUST be
documented in the Complexity Tracking table of the relevant `plan.md` with
explicit justification.

## Quality Gates

Every pull request MUST pass all of the following before merge:

| Gate | Requirement |
|------|-------------|
| Linting | Zero linting errors (warnings acknowledged with inline comment) |
| Unit tests | All passing; coverage ≥ 80% for new code; no regression on existing |
| Integration tests | All critical user journeys from spec.md passing |
| Performance benchmarks | No regression > 5% vs. established baseline |
| Spec compliance | Implementation satisfies every acceptance scenario in spec.md |
| Constitution check | No unresolved violations of Principles I–IV |

## Governance

This constitution supersedes all other development practices and guidelines
within this project. Any practice that conflicts with this document MUST be
updated to align; conflicts are not resolved in favor of prior practice.

**Amendment Procedure**:

1. Open a proposal (PR or RFC document) describing the change and rationale.
2. Determine version bump type: MAJOR (principle removal or redefinition that
   breaks backward compatibility), MINOR (new principle or materially expanded
   section), PATCH (clarification, wording, or typo fix with no semantic change).
3. Update `constitution.md`: increment version, set `Last Amended` to today's
   date (ISO 8601).
4. Run `/speckit.constitution` to propagate changes to affected templates and
   agent guidance files.
5. Announce the amendment to all active contributors before the next
   development cycle.

**Versioning Policy**:

- **MAJOR**: Backward-incompatible governance changes (e.g., removing or
  redefining a principle in a way that invalidates prior decisions).
- **MINOR**: New principle or section added or materially expanded guidance.
- **PATCH**: Clarifications, typo fixes, or non-semantic refinements.

**Compliance Review**: Constitution compliance MUST be verified during PR
review. Violations that are intentionally accepted MUST be documented in the
Complexity Tracking section of the relevant `plan.md` with a rationale that
justifies why the simpler, compliant approach was insufficient.

**Version**: 1.0.0 | **Ratified**: 2026-03-06 | **Last Amended**: 2026-03-06
