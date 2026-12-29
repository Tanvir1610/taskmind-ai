"""Tells Alembic which database to use and which models to compare it with."""

from logging.config import fileConfig

from alembic import context

from app.database.connection import engine
from app.models import Base

if context.config.config_file_name:
    fileConfig(context.config.config_file_name, disable_existing_loggers=False)

if context.is_offline_mode():
    raise SystemExit("Offline mode is not supported. Run migrations against a database.")

with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()
