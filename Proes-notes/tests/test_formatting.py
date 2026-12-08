from proes_notes.formatting import clean_module, display_value, format_results
from proes_notes.models import AcademicSession


def test_format_results_matches_the_working_cli_layout():
    session = AcademicSession("70002", "Programme test - 2A", True, "9002")
    rendered = format_results(session, [
        {
            "module": "Analyse numérique -- 2026-2027",
            "note": "14.50",
            "cc": "13.00",
            "partiel": "16.00",
        },
        {
            "module": "Réseaux",
            "note": "15.00",
            "cc": None,
            "partiel": "-",
        },
    ])
    assert rendered.startswith("# Programme test - 2A")
    assert "Analyse numérique" in rendered
    assert "14.50" in rendered
    assert "2 module(s)" in rendered


def test_verbose_adds_cc_and_partiel():
    session = AcademicSession("70002", "Programme test - 2A", True)
    rendered = format_results(session, [{
        "module": "Réseaux",
        "note": "15.00",
        "cc": "13.00",
        "partiel": "16.00",
    }], verbose=True)
    assert "(CC : 13.00 | Partiel : 16.00)" in rendered


def test_clean_and_display_value():
    assert clean_module("Module X -- 2026-2027") == "Module X"
    assert display_value(None) == "—"
    assert display_value("-") == "—"
