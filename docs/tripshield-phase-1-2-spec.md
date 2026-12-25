# TripShield: Phase 1-2 Technical Specification

**Status:** Proposed implementation specification  
**Product:** TripShield by TripsForge  
**Scope:** Journey state, manual disruption reporting, and itinerary impact analysis  
**Out of scope:** Continuous provider monitoring, automatic rebooking, ticket cancellation, and guaranteed recovery availability

## 1. Product contract

TripShield helps a traveller understand what a disruption means for the rest of their saved journey and what needs attention next.

It must distinguish four things in both data and UI:

1. **Reported:** A traveller or collaborator has reported a problem. This is not independently verified.
2. **Observed:** A provider or trusted source has supplied evidence of a change.
3. **Assessed:** TripsForge has calculated which itinerary items may be affected.
4. **Resolved:** The traveller has confirmed a resolution or marked the issue resolved.

Never display a user report as a confirmed cancellation or delay. Never label a route estimate as a live offer. A suggested alternative is not a booking, and an itinerary edit is not a booking change.

## 2. Existing architecture to reuse

The implementation should extend, not duplicate, these existing modules:

- `server/lib/transport/journeyGraph.ts`: bounded direct and multi-leg journey construction and ranking.
- `server/lib/transport/normalizedJourneyGraph.ts`: conversion of provider results into the existing journey graph.
- `server/lib/transport/providerContract.ts`: normalized service legs, provider outcomes, evidence classes, freshness checks, and validation.
- `server/lib/transport/transferValidation.ts`: conservative connection feasibility checks.
- Existing transport provider adapters and search procedures for supported modes.
- `trips`, `trip_items`, and `trip_bookings` from `supabase/migrations/005_trip_workspace.sql`.
- Existing trip membership and edit-permission helpers/RLS policies.

Do not introduce a second route graph, a second provider abstraction, or a second trip ownership model.

### Current limitations to preserve honestly

- The existing journey graph constructs options from transport data; it is not a flight-status monitoring service.
- Provider search availability is not proof that an already-booked service is operating.
- Existing browser-local transport journey storage is not a suitable authoritative store for disruption events.
- Existing booking rows can describe a booking, but do not by themselves establish a provider connection, status feed, or permission to amend it.

## 3. Phase 1: journey state and disruption data model

Add an additive Supabase migration. Do not rewrite existing trip or booking tables.

### 3.1 `trip_disruptions`

One record represents one reported or observed disruption.

| Field | Type | Purpose |
|---|---|---|
| id | uuid primary key | Stable event identity |
| trip_id | uuid not null | Parent trip |
| related_item_id | uuid nullable | Affected itinerary item, if known |
| related_booking_id | uuid nullable | Affected booking, if known |
| category | text | delay, cancellation, missed_connection, traveller_late, service_change, access_issue, other |
| status | text | reported, assessing, needs_action, monitoring, resolved, dismissed |
| source_type | text | traveller, collaborator, provider, staff |
| source_name | text nullable | Human-readable source |
| verification_status | text | unverified, corroborated, provider_verified |
| severity | text | low, medium, high, critical |
| reported_at | timestamptz | When the event was entered |
| occurred_at | timestamptz nullable | When it happened or is expected to happen |
| summary | text | Short factual description |
| details | jsonb | Validated category-specific details only |
| created_by | uuid nullable | Authenticated reporter |
| resolved_at | timestamptz nullable | Resolution time |
| created_at / updated_at | timestamptz | Audit timestamps |

Use database CHECK constraints for enumerated values, reasonable text length limits, and indexes on `(trip_id, status, reported_at desc)`, `related_booking_id`, and `related_item_id`.

### 3.2 `trip_disruption_impacts`

Persist the result of each impact assessment so the UI can explain why an item was flagged.

| Field | Type | Purpose |
|---|---|---|
| id | uuid primary key | Assessment row |
| disruption_id | uuid not null | Parent disruption |
| trip_id | uuid not null | Scope and authorization |
| affected_item_id | uuid nullable | Itinerary item |
| affected_booking_id | uuid nullable | Booking |
| impact_type | text | timing_conflict, missed_connection_risk, booking_status_unknown, activity_at_risk, accommodation_at_risk, manual_review |
| impact_level | text | informational, warning, high, critical |
| confidence | text | confirmed, likely, possible, unknown |
| explanation | text | Human-readable reason |
| evidence | jsonb | Input facts and calculation references |
| created_at | timestamptz | Assessment time |

Avoid a fake numerical confidence score. Use explicit qualitative levels until a calibrated model exists.

### 3.3 `trip_disruption_activity`

Append-only audit history for important state transitions and user actions.

Fields: id, trip_id, disruption_id, actor_user_id, action, from_status, to_status, metadata jsonb, created_at.

This table records who reported, assessed, dismissed, resolved, or edited an event. Do not store sensitive provider payloads or full ticket documents in activity metadata.

### 3.4 Referential integrity and authorization

- Each disruption, impact, and activity record must belong to exactly one trip.
- Use composite foreign keys where appropriate to prevent attaching an item or booking from a different trip.
- Enable RLS on all three tables.
- Reuse the existing trip membership and edit-permission model. Owners and trip editors can create and update disruptions. Viewers can read but cannot mutate.
- A server-side procedure must verify membership and edit permission before any mutation. Never trust a client-supplied trip ID or user ID.
- Keep provider credentials and raw provider responses server-side.
- Do not expose disruption data through public shared-trip endpoints unless a future explicit product decision authorizes it.

## 4. Phase 2: manual reporting and impact analysis

### 4.1 Reporting flow

Entry point: the active trip's itinerary view.

The user selects **Report a problem** and provides:

- Affected transport booking or itinerary item, when known.
- Problem category.
- What happened, in plain language.
- Approximate occurrence time, if relevant.
- Optional factual details such as reported delay minutes or a new departure time.

The form must allow a report when the affected booking is unknown. In that case, create the event at trip level and mark its impact assessment as requiring manual review.

Do not ask for a precise current location in the first release. Location sharing introduces separate consent, privacy, and accuracy requirements.

### 4.2 Initial categories and validation

- **Delay:** optional delay minutes must be a positive bounded integer; optional revised times must be timezone-aware.
- **Cancellation:** record the report and source; do not mark provider-verified unless supported by provider evidence.
- **Missed connection:** identify the incoming and onward itinerary legs where possible.
- **Traveller late:** record the traveller's estimate and relevant departure/cutoff facts if supplied. Do not infer boarding closure or guarantee that a service can still be boarded.
- **Service change:** record the original and reported new times or endpoints.
- **Access issue / other:** require a short description and route to manual assessment.

All free text must be length-limited and treated as untrusted input.

### 4.3 Impact assessment algorithm

Implement a deterministic server-side assessment service. It should be explainable and unit-testable.

1. Load the trip, ordered itinerary items, relevant bookings, and trip dates.
2. Verify that every referenced item and booking belongs to the same trip.
3. Identify the directly affected item or booking.
4. Build a timeline from available timezone-aware `starts_at` and `ends_at` values.
5. Inspect later itinerary items in chronological order.
6. Flag downstream conflicts only when the available timestamps support the comparison.
7. If a transport leg is followed by another transport leg, use the existing normalized transfer assessment only when canonical nodes and fresh provider-backed timestamps are available.
8. If key facts are missing, create a `manual_review` impact with `unknown` confidence. Do not invent a connection, station, airport, cutoff, or duration.
9. Persist each impact row and return a concise explanation.

The first release should use conservative deterministic rules. It should not use an LLM to decide whether a booking is cancelled or whether a connection is feasible.

### 4.4 Initial impact rules

| Condition | Result |
|---|---|
| A reported delay overlaps a later itinerary item's start | Warning or high impact, depending on available timing |
| A reported cancellation affects a booked transport item | High impact, verification remains unverified unless independently sourced |
| The arrival time is after the next departure | High impact only if both timezone-aware timestamps and the same transfer node are known |
| A transfer node or timestamp is missing | Manual review, not a guessed missed connection |
| A delay has no revised arrival estimate | Flag the affected leg; downstream impact remains unknown |
| A non-transport activity may be affected by a changed arrival | Activity at risk, with the timing calculation shown |
| Booking exists but its current provider status is unavailable | Booking status unknown; never infer active or cancelled |

### 4.5 Reassessment

Re-run assessment when:
- A disruption is created or edited.
- A relevant itinerary item or booking changes.
- A disruption is dismissed or resolved.

For the initial release, invoke reassessment synchronously in the same server workflow after validating the mutation. If the trip is too large or assessment becomes slow, move it to a background job later. Do not add a queue before it is needed.

Make assessment idempotent: re-running it replaces the current impact set for that disruption inside a transaction, while preserving prior activity history.

## 5. Server API contract

Use the existing tRPC router conventions and Zod validation. Names below are proposed; align them with the actual router layout during implementation.

### Queries

- `tripShield.listDisruptions({ tripId })`
  - Returns events ordered newest first, with current impacts and a minimal related-item summary.
- `tripShield.getDisruption({ tripId, disruptionId })`
  - Returns one event, its impacts, and its activity history.
- `tripShield.getTripAttentionSummary({ tripId })`
  - Returns counts for open issues and the highest current impact level.

### Mutations

- `tripShield.reportDisruption(input)`
  - Creates a traveller-reported event, assesses impact, records activity, and returns the persisted result.
- `tripShield.updateDisruption(input)`
  - Allows permitted edits and re-runs assessment.
- `tripShield.resolveDisruption(input)`
  - Marks the issue resolved with an optional resolution note.
- `tripShield.dismissDisruption(input)`
  - Dismisses an incorrect or irrelevant report with an audit entry.

Every procedure must:
- Authenticate the user.
- Verify trip membership and edit permissions.
- Validate all referenced records against the same trip.
- Apply bounded input sizes and enumerated values.
- Write event, impact, and activity records transactionally where supported.
- Return structured errors, not raw provider/database details.

## 6. UI behavior inside My Itinerary

TripShield is an integrated itinerary capability, not a separate product destination.

### Trip-level attention strip

Show one compact state:
- **All on track:** no open disruption records.
- **Needs attention:** at least one open warning or high-impact item.
- **Review required:** one or more reports have unknown or incomplete impact.

Do not show “All on track” as proof that providers are monitoring the journey. In Phase 1-2 it only means no unresolved reports are recorded.

### Itinerary-level behavior

- Mark only the affected itinerary rows and their downstream impacted rows.
- Show a short reason, for example: “Your reported arrival is later than the next planned departure. Check this connection.”
- Display whether the information is traveller-reported, provider-verified, or estimated.
- Provide a clear route to inspect the issue and its evidence.
- Allow the traveller to report another issue, resolve it, or dismiss it if they have edit permission.

### Empty state

“Nothing needs attention right now. TripShield will show reported journey problems here.”

Avoid implying continuous monitoring until Phase 4 exists.

## 7. Evidence and language rules

Every event and impact shown to the user must preserve provenance.

- Traveller report: “Reported by you” / “Not independently verified”.
- Provider evidence: name the provider and show when it was checked.
- Published schedule: “Published schedule”, not “live status”.
- Route estimate: “Estimated”, not “available”.
- Unknown: say what information is missing.

Never use “confirmed cancellation”, “live delay”, “guaranteed connection”, or “rebooked” unless the corresponding evidence or action truly exists.

## 8. Failure handling

- If impact assessment fails after a report is saved, keep the report and mark assessment as needing review; do not silently discard the user's report.
- If a referenced itinerary item was deleted, preserve the disruption and mark the relation unavailable.
- If timestamps lack offsets or are invalid, do not compare them across time zones.
- If the user loses edit access, reject mutations and retain read-only access according to membership policy.
- If the database write fails, return an actionable error and do not show a success state.
- If two edits race, use updated timestamps or optimistic concurrency checks to prevent silently overwriting newer changes.

## 9. Testing and acceptance criteria

### Database and security

- RLS prevents users outside a trip from reading its disruption records.
- Viewers cannot create, edit, resolve, or dismiss events.
- Editors cannot attach an item or booking from another trip.
- Activity history records the correct actor and state transition.
- Existing saved trips, trip workspace, sharing, and itinerary behavior remain unchanged.

### Reporting

- A user can report a delay, cancellation, missed connection, or traveller-late event.
- A report can be created without a known booking.
- Invalid categories, timestamps, oversized descriptions, and foreign trip references are rejected.
- A traveller report remains unverified until evidence supports a higher verification state.

### Impact analysis

- A downstream time conflict is flagged when timezone-aware facts establish it.
- Missing timezones, timestamps, or canonical transfer nodes result in unknown/manual review, never fabricated certainty.
- A cancellation report flags the relevant item without pretending the provider confirmed it.
- Unrelated itinerary items are not flagged.
- Reassessment is idempotent and does not duplicate current impacts.
- Editing or resolving an event preserves its audit history.

### UI

- Attention state appears inside the relevant itinerary.
- Affected items are identifiable without turning the entire itinerary into a collection of cards.
- Provenance and verification state are visible.
- Mobile layout remains usable.
- Empty state does not claim automated monitoring.

### Regression

Run:
- `pnpm check`
- `pnpm test`
- `pnpm build`

Add focused tests for the new service and router. Do not merge if existing transport graph, itinerary, or Supabase tests regress.

## 10. Delivery sequence

1. Add migration and schema tests.
2. Add typed disruption domain models and validation.
3. Implement deterministic impact assessment with unit tests.
4. Implement authorized tRPC queries and mutations.
5. Add compact itinerary attention state and report/resolve flows.
6. Run full checks and review the mobile experience.
7. Open a PR for review. Do not merge or deploy automatically.

## 11. Explicitly deferred

- Flight/train/bus status polling and webhooks.
- Provider-specific booking lookup and ticket status verification.
- Automatic notifications and push alerts.
- Alternative journey generation in response to a disruption.
- Booking amendments, cancellations, refunds, and rebooking.
- Live location tracking and geofencing.
- Predictive delay models.

These belong in later phases because each depends on provider coverage, consent, data quality, or commercial permissions that Phase 1-2 do not establish.
