"""Domain errors for the marketplace module."""


class MarketplaceError(Exception):
    status_code: int = 400
    code: str = "MARKETPLACE_ERROR"

    def __init__(self, message: str | None = None) -> None:
        self.message = message or self.code
        super().__init__(self.message)


class ListingNotFound(MarketplaceError):
    status_code = 404
    code = "NOT_FOUND"

    def __init__(self, message: str = "Listing not found.") -> None:
        super().__init__(message)


class UserNotFound(MarketplaceError):
    status_code = 404
    code = "NOT_FOUND"

    def __init__(self, message: str = "User not found.") -> None:
        super().__init__(message)
