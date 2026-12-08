"""Presse-papiers multiplateforme."""
import pyperclip


def copy_text(value: str) -> bool:
    try:
        pyperclip.copy(value)
        return True
    except (pyperclip.PyperclipException, OSError, RuntimeError):
        return False
