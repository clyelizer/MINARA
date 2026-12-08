from proes_notes.formatting import render_note_details, render_notes


def test_default_render_uses_portal_columns():
    rendered = render_notes([{
        "programme_session": "Semestre test",
        "curriculum_label": "Cursus démo",
        "module": "Module démo",
        "study_year": "2026 2027",
        "td_group": "Groupe-test",
        "module_average": "15.00",
        "ects": "3.00",
        "field_5_unconfirmed": "",
    }])
    assert "Session" in rendered
    assert "Moyenne module" in rendered
    assert "field_5_unconfirmed" not in rendered


def test_verbose_render_labels_unknown_fields_by_index():
    rendered = render_notes([{
        "module": "Module démo",
        "field_5_unconfirmed": "14.00",
        "field_6_unconfirmed": "Non / No",
        "field_7_unconfirmed": "",
        "module_average": "15.00",
        "field_9_unconfirmed": "",
    }], True)
    assert "Champ 5 (à identifier)" in rendered
    assert "Champ 6 (à identifier)" in rendered
    assert "Champ 7 (à identifier)" in rendered
    assert "Champ 9 (à identifier)" in rendered


def test_render_note_details_preserves_original_indexes():
    rendered = render_note_details([{
        "instance_module_id": "880001",
        "module_label": "Module démo",
        "td_group": "Groupe-test",
        "detail_field_3_unconfirmed": "",
        "detail_field_8_unconfirmed": "0.00",
    }])
    assert "ID instance module" in rendered
    assert "Champ 3 (à identifier)" in rendered
    assert "Champ 8 (à identifier)" in rendered
