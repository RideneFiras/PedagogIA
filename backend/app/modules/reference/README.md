# Module — Reference

## Purpose
Source of truth for the Tunisian curriculum vocabulary: education levels, subjects, gouvernorats. Used to validate inputs server-side AND to populate dropdowns client-side.

## Public surface

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/reference` | – | Returns `{version, levels, subjects, regions}` in one shot |
| GET | `/reference/levels` | – | Levels only |
| GET | `/reference/subjects` | – | Subjects (each carries `stages: ["primaire", "college", "lycee"]`) |
| GET | `/reference/regions` | – | 24 gouvernorats |

## Data
- All data lives in `data.py` as immutable Python lists (no DB tables)
- `DATA_VERSION` is a date string — bump it when the lists change
- Three `Final` sets — `LEVEL_IDS`, `SUBJECT_IDS`, `REGION_IDS` — used by other modules' Pydantic validators to reject unknown ids

## Dependencies
None — pure data.

## Conventions / gotchas
- **Don't move this to the DB** without a real reason. Static lists ship faster, cache forever client-side (`next: { revalidate: 3600 }`), and avoid an extra round trip for every dropdown.
- A subject can appear in multiple stages (`stages: ["primaire", "college", "lycee"]`) — the frontend uses this for a tooltip hint on subject chips. There's still **one** id per subject.
- If you add a level/subject/region, bump `DATA_VERSION` so any future client-side cache can be invalidated.
