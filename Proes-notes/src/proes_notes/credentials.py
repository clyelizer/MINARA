"""Stockage via le gestionnaire natif de secrets."""

from dataclasses import dataclass
import keyring

from proes_notes.exceptions import CredentialStoreError

SERVICE = "proes-notes"
USERNAME_ALIAS = "__username__"
TRUSTED = ("keyring.backends.macos", "keyring.backends.windows",
           "keyring.backends.secretservice", "keyring.backends.kwallet")


@dataclass(frozen=True)
class Credentials:
    username: str
    password: str


class CredentialStore:
    def _check(self):
        try:
            backend = keyring.get_keyring()
            module = backend.__class__.__module__.lower()
            priority = getattr(backend, "priority", 0)
        except Exception as exc:
            raise CredentialStoreError("Impossible d'initialiser le trousseau système.") from exc
        if not priority or not any(item in module for item in TRUSTED):
            raise CredentialStoreError(
                "Aucun backend natif reconnu (Keychain, Credential Locker, Secret Service ou KWallet)."
            )

    def load(self):
        self._check()
        try:
            username = keyring.get_password(SERVICE, USERNAME_ALIAS)
            password = keyring.get_password(SERVICE, username) if username else None
            return Credentials(username, password) if username and password else None
        except Exception as exc:
            raise CredentialStoreError("Lecture du trousseau impossible.") from exc

    def save(self, credentials):
        self._check()
        try:
            keyring.set_password(SERVICE, credentials.username, credentials.password)
            keyring.set_password(SERVICE, USERNAME_ALIAS, credentials.username)
        except Exception as exc:
            raise CredentialStoreError("Écriture dans le trousseau impossible.") from exc

    def delete(self):
        self._check()
        try:
            username = keyring.get_password(SERVICE, USERNAME_ALIAS)
            for account in (username, USERNAME_ALIAS):
                if account:
                    try:
                        keyring.delete_password(SERVICE, account)
                    except keyring.errors.PasswordDeleteError:
                        pass
        except Exception as exc:
            raise CredentialStoreError("Suppression dans le trousseau impossible.") from exc
