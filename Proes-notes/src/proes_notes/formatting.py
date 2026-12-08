"""Formatage du relevé, repris de l'ancienne CLI."""
import re
from typing import Any


def clean_module(name: Any) -> str:
    name = re.sub(r"\s+", " ", str(name or "")).strip()
    name = re.sub(r"\s*-\s*-\s*\d{4}-\d{4}\s*$", "", name)
    return name.strip()


def display_value(value: Any) -> str:
    if value is None:
        return "—"
    value = str(value).strip()
    return value if value not in ("", "-") else "—"


def format_results(session, rows: list[dict[str, Any]], verbose: bool = False) -> str:
    output = [f"# {session.label}", ""]
    if not rows:
        output.append("Aucun module retourné.")
        return "\n".join(output)

    modules = [
        {
            "module": clean_module(row.get("module")),
            "note": display_value(row.get("note")),
            "cc": display_value(row.get("cc")),
            "partiel": display_value(row.get("partiel")),
        }
        for row in rows
    ]
    width = max(len(item["module"]) for item in modules)

    for item in modules:
        line = f'{item["module"]:<{width}}  {item["note"]}'
        if verbose:
            line += f'   (CC : {item["cc"]} | Partiel : {item["partiel"]})'
        output.append(line)

    output.extend(["", f"{len(modules)} module(s)"])
    return "\n".join(output)
