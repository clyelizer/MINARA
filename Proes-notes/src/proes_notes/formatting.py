"""Rendu texte des notes."""
from typing import Any


def _norm(value):
    return "".join(c for c in str(value).lower() if c.isalnum())


def render_notes(rows: list[dict[str, Any]], verbose: bool = False) -> str:
    if not rows:
        return "Aucune note n'est retournée pour cette session."
    columns = list(rows[0])
    if not verbose:
        aliases = (
            {"module", "matiere", "nommodule", "libellemodule", "intitulemodule", "element"},
            {"note", "moyenne", "moyennemodule", "notefinale", "resultat"},
            {"statut", "validation", "decision", "resultatvalidation"},
        )
        normalized = {_norm(name): name for name in columns}
        chosen = []
        for group in aliases:
            match = next((normalized[key] for key in group if key in normalized), None)
            if match and match not in chosen:
                chosen.append(match)
        columns = chosen or columns

    def display(value):
        return str(value).replace("\n", " ") if value is not None else ""

    data = [[str(name) for name in columns]]
    data.extend([[display(row.get(name)) for name in columns] for row in rows])
    widths = [min(42, max(len(row[i]) for row in data)) for i in range(len(columns))]

    def format_row(row):
        parts = []
        for i, value in enumerate(row):
            if len(value) > widths[i]:
                value = value[:max(1, widths[i] - 1)] + "…"
            parts.append(value.ljust(widths[i]))
        return "  ".join(parts).rstrip()

    return "\n".join(
        [format_row(data[0]), "  ".join("-" * width for width in widths)]
        + [format_row(row) for row in data[1:]]
    )
