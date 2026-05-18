"""Admin module — no SQLAlchemy ORM models.

The two tables this module touches are accessed via raw `text()` SQL in
`repository.py`:

  - `public.profiles`     — read aggregate fields plus the admin gate (the
                            ORM `Profile` model lives in `app.modules.profiles`).
  - `public.admin_credit_grants` — append-only audit log; raw INSERTs only.

Splitting the audit table into its own ORM model would force a parallel
declaration of the same shape and a `Base.metadata` registration that adds
nothing for v1 (we never query it from anywhere else). When v1.1 adds a
"Historique des crédits ajoutés" surface, lift the table into an ORM model
here at that point.
"""
