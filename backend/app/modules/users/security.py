
"""Password validation and hashing shared with the authentication routes."""

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.core.security import verify_password as _bcrypt_verify_password

password_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    if password_hash.startswith("$argon2"):
        try:
            return password_hasher.verify(password_hash, password)
        except (InvalidHashError, VerificationError):
            return False
    return _bcrypt_verify_password(password, password_hash)


def validate_password(password: str) -> None:
    """Validate the password against the registration requirements.

    Raises:
        ValueError: If the password does not meet the requirements.
    """
    if len(password) < 8:
        raise ValueError("Password must contain at least 8 characters.")

    if len(password) > 64:
        raise ValueError("Password must not exceed 64 characters.")

    if not any(char.isalpha() for char in password):
        raise ValueError("Password must contain at least one letter.")

    if not any(char.isdigit() for char in password):
        raise ValueError("Password must contain at least one number.")
