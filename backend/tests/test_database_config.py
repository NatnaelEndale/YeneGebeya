import pytest

from app.core.database import DatabaseSettings, _database_url


def test_legacy_psycopg2_url_uses_installed_psycopg_driver():
    url = _database_url(
        "postgresql+psycopg2://user:password@localhost:5432/database"
    )

    assert url.drivername == "postgresql+psycopg"


def test_default_schema_url_parameter_is_not_passed_to_psycopg():
    url = _database_url(
        "postgresql://user:password@localhost:5432/database?schema=public"
    )

    assert "schema" not in url.query


def test_component_settings_safely_encode_password_characters():
    settings = DatabaseSettings(
        _env_file=None,
        db_host="db",
        db_port=5432,
        db_user="market-user",
        db_password="p@ss:word/$",
        db_name="market",
    )

    url = settings.connection_url()

    assert url.drivername == "postgresql+psycopg"
    assert url.host == "db"
    assert url.username == "market-user"
    assert url.password == "p@ss:word/$"
    assert url.database == "market"


def test_incomplete_component_settings_fail_clearly():
    settings = DatabaseSettings(_env_file=None, db_host="db")

    with pytest.raises(ValueError) as error:
        settings.connection_url()

    assert "DB_USER" in str(error.value)
    assert "DB_PASSWORD" in str(error.value)
