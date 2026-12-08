from proes_notes.formatting import render_notes


def test_default_columns():
    result = render_notes([
        {"Module": "Réseaux", "Note": 15.5, "Commentaire": "Validé"},
    ])
    assert "Module" in result and "Note" in result
    assert "Commentaire" not in result


def test_verbose_columns():
    result = render_notes([{"Module": "Réseaux", "CC": 16, "Partiel": 15}], True)
    assert "CC" in result and "Partiel" in result
