"""Rendu lisible des données de notes ProES."""

from typing import Any


DEFAULT_COLUMNS = (
    ("programme_session", "Session"),
    ("curriculum_label", "Cursus"),
    ("module", "Module"),
    ("study_year", "Année"),
    ("td_group", "Groupe TD"),
    ("module_average", "Moyenne module"),
    ("ects", "ECTS"),
)

VERBOSE_LABELS = {
    "element_id": "ID élément",
    "programme_session": "Session",
    "module": "Module",
    "study_year": "Année d'étude",
    "td_group": "Groupe TD",
    "field_5_unconfirmed": "Champ 5 (à identifier)",
    "field_6_unconfirmed": "Champ 6 (à identifier)",
    "field_7_unconfirmed": "Champ 7 (à identifier)",
    "module_average": "Moyenne module",
    "field_9_unconfirmed": "Champ 9 (à identifier)",
    "ects": "ECTS",
    "curriculum_code": "Code cursus",
    "curriculum_label": "Cursus",
}

DETAIL_LABELS = {
    "instance_module_id": "ID instance module",
    "module_label": "Module",
    "td_group": "Groupe TD",
}


def _display(value: Any) -> str:
    return "" if value is None else str(value).replace("\n", " ")


def _format_table(headers: list[str], rows: list[list[str]]) -> str:
    if not headers:
        return ""
    values = [headers, *rows]
    widths = [
        min(42, max(len(row[index]) for row in values))
        for index in range(len(headers))
    ]

    def render(row: list[str]) -> str:
        cells = []
        for index, value in enumerate(row):
            if len(value) > widths[index]:
                value = value[: max(1, widths[index] - 1)] + "…"
            cells.append(value.ljust(widths[index]))
        return "  ".join(cells).rstrip()

    return "\n".join(
        [render(headers), "  ".join("-" * width for width in widths)]
        + [render(row) for row in rows]
    )


def render_notes(rows: list[dict[str, Any]], verbose: bool = False) -> str:
    if not rows:
        return "Aucune note n'est retournée pour cette session."

    if verbose:
        keys = list(rows[0].keys())
        headers = [VERBOSE_LABELS.get(key, key) for key in keys]
    else:
        keys = [key for key, _ in DEFAULT_COLUMNS if key in rows[0]]
        headers = [label for key, label in DEFAULT_COLUMNS if key in rows[0]]
        if not keys:
            keys = list(rows[0].keys())
            headers = keys

    values = [[_display(row.get(key, "")) for key in keys] for row in rows]
    return _format_table(headers, values)


def _detail_label(key: str) -> str:
    if key in DETAIL_LABELS:
        return DETAIL_LABELS[key]
    if key.startswith("detail_field_") and key.endswith("_unconfirmed"):
        field_index = key.removeprefix("detail_field_").removesuffix("_unconfirmed")
        return f"Champ {field_index} (à identifier)"
    return key


def render_note_details(details: list[dict[str, Any]]) -> str:
    if not details:
        return "Aucun détail retourné."
    keys = list(details[0].keys())
    headers = [_detail_label(key) for key in keys]
    values = [[_display(row.get(key, "")) for key in keys] for row in details]
    return _format_table(headers, values)
