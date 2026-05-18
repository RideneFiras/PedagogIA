"""French prompts for Smart Prep — Phase 2.A.

Single source of truth for what we ask the model to produce. Keep the system
prompt small (it's billed on every call) and force a strict JSON response
shape so the parser in `client.py` stays simple.

Phase 2.B hand-off — when the textbook-retrieval module ships, inject a
`<<EXTRAITS DU MANUEL>>` block between the user prompt and the
"Génère le contenu." sentinel. Don't change the system prompt; the retrieved
passages should look like extra context, not extra instructions.
"""

from __future__ import annotations

# Format → label shown in the user prompt. Keeping the mapping here (not in
# schemas) so the LLM-facing label can drift from the wire-level literal
# without touching the schema.
FORMAT_LABELS: dict[str, str] = {
    "fiche": "Fiche de cours",
    "quiz": "Quiz",
    "exercices": "Exercices",
}


SYSTEM_PROMPT = """Tu es un assistant pédagogique pour les enseignants tunisiens.
Tu génères des fiches de cours, des quiz, ou des exercices alignés sur les
programmes scolaires tunisiens. Tes réponses sont en français, claires,
adaptées au niveau de l'élève, et utilisables directement en classe.

Réponds UNIQUEMENT en JSON avec cette forme exacte :
{ "title": "...", "body": "..." }

- `title` : titre court (5-15 mots), commence par le format (Fiche / Quiz / Exercices)
- `body` : contenu détaillé (300-800 mots), structuré avec des sous-titres en gras (** **)
  et des listes à puces. Pas de markdown autre que le gras et les listes."""


def build_user_prompt(
    subject_label: str,
    level_label: str,
    chapitre: str,
    fmt: str,
    additional_context: str | None,
) -> str:
    """Build the user message.

    `subject_label` / `level_label` are the human-readable French labels from
    `reference.data` (not the slug ids) — the model thinks in natural language,
    not in our slugs. `fmt` is the raw literal ('fiche' / 'quiz' / 'exercices')
    which we map to a French label inline.
    """
    fmt_label = FORMAT_LABELS.get(fmt, fmt)
    lines = [
        f"Matière : {subject_label}",
        f"Niveau : {level_label}",
        f"Chapitre : {chapitre}",
        f"Format demandé : {fmt_label}",
    ]
    if additional_context:
        lines.append(f"Contexte supplémentaire : {additional_context}")
    lines.append("")
    lines.append("Génère le contenu.")
    return "\n".join(lines)
