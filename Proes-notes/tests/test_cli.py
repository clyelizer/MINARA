import pytest

from proes_notes.cli import build_parser, _select_session
from proes_notes.exceptions import ProESNotesError
from proes_notes.models import AcademicSession


def test_options_and_year_alias():
    args = build_parser().parse_args(["--session", "2", "-v", "--no-copy", "--debug"])
    assert (args.annee, args.verbose, args.no_copy, args.debug) == (2, True, True, True)
    legacy_args = build_parser().parse_args(["--annee", "1"])
    assert legacy_args.annee == 1
    with pytest.raises(SystemExit):
        build_parser().parse_args(["-a", "3"])


def test_selects_year_by_session_label():
    sessions = [
        AcademicSession("10", "Programme - 1A", False),
        AcademicSession("11", "Programme - 2A", True),
    ]
    assert _select_session(sessions, 1).inscription_id == "10"
    assert _select_session(sessions, 2).inscription_id == "11"


def test_active_session_selection_and_unknown_state():
    sessions = [
        AcademicSession("10", "old 1A", False),
        AcademicSession("11", "current 2A", True),
    ]
    assert _select_session(sessions, None).inscription_id == "11"
    with pytest.raises(ProESNotesError):
        _select_session([AcademicSession("12", "unknown")], None)


def test_rejects_ambiguous_year():
    sessions = [
        AcademicSession("10", "Programme - 1A groupe X", False),
        AcademicSession("11", "Programme - 1A groupe Y", False),
    ]
    with pytest.raises(ProESNotesError, match="ambiguë"):
        _select_session(sessions, 1)
