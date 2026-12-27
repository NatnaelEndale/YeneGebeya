"""Read-only table references for exchanges."""

from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    Integer,
    MetaData,
    Numeric,
    SmallInteger,
    String,
    Table,
    Text,
)

metadata = MetaData()

areas = Table(
    "areas",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
)

categories = Table(
    "categories",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
)

users = Table(
    "users",
    metadata,
    Column("id", BigInteger, primary_key=True),
    Column("display_name", String(50), nullable=False),
    Column("photo_path", Text),
    Column("area_id", Integer),
    Column("status", Text, nullable=False),
)

listings = Table(
    "listings",
    metadata,
    Column("id", BigInteger, primary_key=True),
    Column("owner_id", BigInteger, nullable=False),
    Column("title", String(100), nullable=False),
    Column("type", Text, nullable=False),
    Column("price", Numeric(12, 2)),
    Column("area_id", Integer, nullable=False),
    Column("category_id", Integer, nullable=False),
    Column("status", Text, nullable=False),
    Column("removed", Boolean, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
)

listing_images = Table(
    "listing_images",
    metadata,
    Column("id", BigInteger, primary_key=True),
    Column("listing_id", BigInteger, nullable=False),
    Column("thumb_path", Text, nullable=False),
    Column("position", SmallInteger, nullable=False),
)
