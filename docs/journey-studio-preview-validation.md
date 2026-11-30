# Journey Studio Preview Validation

Use this checklist against the latest pull-request Preview, not production.

## Route planning scenarios

- [ ] Shimla → Tokyo: research Shimla's practical airport access and then show provider-backed flights to Tokyo.
- [ ] Flight results include real departure/arrival times, stops, and connection airports when supplied by the provider.
- [ ] Jammu → Tokyo: distinguish no direct flight from no available flight network; only show connections supported by provider legs and valid transfer timing.
- [ ] Cross-country routes do not show implausible long-distance road access as a local airport transfer.
- [ ] India-only rail and bus adapters are not presented as available outside their supported geography.
- [ ] Local rail/bus options use the selected flight itinerary's arrival date for onward searches.
- [ ] Slow or unavailable providers show a bounded, useful status rather than leaving the route research screen loading indefinitely.

## Experience and layout

- [ ] The route summary makes origin, destination, dates, and selected journey clear.
- [ ] Flight legs and local access are visually separated; no giant mixed card or duplicated provider cards.
- [ ] Empty states explain what was checked and what remains unsupported without exposing provider internals.
- [ ] Mobile layout is readable and actionable on a narrow screen.

## Release gate

Do not merge or deploy production until the latest Preview is inspected, all applicable scenarios pass, and GitHub Actions typecheck, tests, and frontend build are green.
