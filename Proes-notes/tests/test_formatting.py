from proes_notes.formatting import render_notes


def test_default_render_uses_portal_columns():
    rendered = render_notes([{
        "programme_session": "Semestre 7 2026-2027",
        "curriculum_label": "Ingénieur Centralien",
        "module": "Finance d'entreprise",
        "study_year": "2026 2027",
        "td_group": "GRP-01",
        "module_average": "0.00",
        "ects": "5.00",
        "note_cc": "",
    }])
    assert "Session" in rendered
    assert "Moyenne module" in rendered
    assert "note_cc" not in rendered


def test_verbose_render_contains_hidden_fields():
    rendered = render_notes([{
        "module": "Réseaux",
        "note_cc": "12.00",
        "not_counted_status": "Non / No",
        "note_partiel": "",
        "module_average": "12.00",
        "field_9_unconfirmed": "",
    }], verbose=True)
    assert "Note CC*" in rendered
    assert "Champ 9 (à identifier)" in rendered
