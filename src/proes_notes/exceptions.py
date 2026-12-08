class ProESNotesError(Exception):
    """Erreur de base."""


class AuthenticationError(ProESNotesError):
    """Échec de connexion."""


class CredentialStoreError(ProESNotesError):
    """Gestionnaire sécurisé indisponible."""


class PortalError(ProESNotesError):
    """Erreur de communication avec ProES."""


class ResponseShapeError(PortalError):
    """Structure de réponse inconnue."""
