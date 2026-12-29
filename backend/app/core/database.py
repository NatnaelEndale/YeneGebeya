from collections.abc import Generator
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import Engine, create_engine
from sqlalchemy.engine import URL, make_url
from sqlalchemy.orm import Session, sessionmaker


class DatabaseSettings(BaseSettings):
    database_url: str | None = None
    db_host: str | None = None
    db_port: int | None = None
    db_user: str | None = None
    db_password: str | None = None
    db_name: str | None = None

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[3] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    def connection_url(self) -> URL:
        connection_fields = {
            "DB_HOST": self.db_host,
            "DB_USER": self.db_user,
            "DB_PASSWORD": self.db_password,
            "DB_NAME": self.db_name,
        }
        if any(value is not None for value in connection_fields.values()):
            missing = [
                name for name, value in connection_fields.items() if value is None
            ]
            if missing:
                raise ValueError(
                    "Database connection settings are incomplete: "
                    + ", ".join(missing)
                )
            url = URL.create(
                "postgresql+psycopg",
                username=self.db_user,
                password=self.db_password,
                host=self.db_host,
                port=self.db_port or 5432,
                database=self.db_name,
            )
            return _secure_database_url(url)

        if self.database_url is None:
            raise ValueError(
                "Set DATABASE_URL or all DB_HOST/DB_USER/DB_PASSWORD/DB_NAME"
            )
        return _database_url(self.database_url)


def _database_url(value: str) -> URL:
    url = make_url(value)
    if url.drivername in {
        "postgres",
        "postgresql",
        "postgresql+psycopg2",
    }:
        url = url.set(drivername="postgresql+psycopg")

    schema = url.query.get("schema")
    if schema is not None:
        if schema != "public":
            raise ValueError(
                "DATABASE_URL schema query only supports the default public schema"
            )
        query = dict(url.query)
        query.pop("schema")
        url = url.set(query=query)

    return _secure_database_url(url)


def _secure_database_url(url: URL) -> URL:
    if url.host not in {None, "db", "localhost", "127.0.0.1"}:
        query = dict(url.query)
        query.setdefault("sslmode", "require")
        url = url.set(query=query)

    return url


settings = DatabaseSettings()
engine: Engine = create_engine(
    settings.connection_url(),
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    with SessionLocal() as session:
        yield session
