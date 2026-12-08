import pytest

from proes_notes.cli import build_parser, _select_session
from proes_notes.exceptions import ProESNotesError
from proes_notes.models import AcademicSession


def test_options_and_session_alias():
    args = build_parser().parse_args(["--session", "2", "-v", "--no-copy", "--debug"])
    assert (args.annee, args.verbose, args.no_copy, args.debug) == (2, True, True, True)
    legacy_args = build_parser().parse_args(["--annee", "1"])
    assert legacy_args.annee == 1


def test_one_based_selection():
    sessions = [AcademicSession("10", "first"), AcademicSession("11", "second")]
    assert _select_session(sessions, 2).inscription_id == "11"


def test_active_session_selection_and_unknown_state():
    sessions = [
        AcademicSession("10", "old", False),
        AcademicSession("11", "current", True),
    ]
    assert _select_session(sessions, None).inscription_id == "11"
    with pytest.raises(ProESNotesError):
        _select_session([AcademicSession("12", "unknown")], None)
