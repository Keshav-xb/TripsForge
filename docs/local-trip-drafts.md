# Local trip draft recovery

TripsForge automatically stores the current Journey Studio draft in the browser's local storage so a refresh or accidental tab reload does not discard the current plan.

- Draft key: `tripsforge:trip-draft:v1`
- Data stays in the current browser profile on the current device.
- This is not account sync, a cloud backup, a reservation, or a booking confirmation.
- Clearing browser site data removes the local draft.
- If browser storage is blocked, full, malformed, or unavailable, planning continues in memory and the draft may not persist.
- The draft is schema-versioned and malformed or unsupported versions are ignored rather than crashing the planner.
- On a shared device, use a private browser profile and clear site data when finished because the draft remains available to anyone using that browser profile.

Use the account's saved-trip feature when a trip needs durable account-level storage or cross-device access.
