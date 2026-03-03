"""
Database index migration utility.

Adds missing indexes to improve query performance on commonly queried columns.
Called during app startup as part of auto-migration.
"""

import logging
from sqlalchemy import text, inspect as sa_inspect

logger = logging.getLogger(__name__)

# Expected indexes: (table, index_name, columns)
EXPECTED_INDEXES = [
    ('metrics_history', 'idx_metrics_timestamp', ['timestamp']),
    ('metrics_history', 'idx_metrics_level', ['level']),
    ('metrics_history', 'idx_metrics_level_timestamp', ['level', 'timestamp']),
    ('security_alerts', 'idx_security_alerts_created', ['created_at']),
    ('security_alerts', 'idx_security_alerts_severity', ['severity']),
    ('audit_logs', 'idx_audit_created', ['created_at']),
    ('audit_logs', 'idx_audit_user', ['user_id']),
    ('applications', 'idx_apps_status', ['status']),
    ('applications', 'idx_apps_type', ['app_type']),
    ('deployments', 'idx_deploy_app', ['app_id']),
    ('deployments', 'idx_deploy_created', ['created_at']),
    ('wordpress_sites', 'idx_wp_env_type', ['environment_type']),
]


def migrate_indexes(db):
    """Add missing database indexes for query performance."""
    try:
        inspector = sa_inspect(db.engine)
        existing_tables = inspector.get_table_names()
        applied = 0

        for table, index_name, columns in EXPECTED_INDEXES:
            if table not in existing_tables:
                continue

            # Check existing indexes
            existing_indexes = inspector.get_indexes(table)
            existing_names = {idx['name'] for idx in existing_indexes}

            if index_name in existing_names:
                continue

            # Verify columns exist
            table_columns = {col['name'] for col in inspector.get_columns(table)}
            if not all(col in table_columns for col in columns):
                continue

            try:
                cols = ', '.join(columns)
                db.session.execute(text(
                    f'CREATE INDEX IF NOT EXISTS {index_name} ON {table} ({cols})'
                ))
                applied += 1
                logger.info(f'Created index: {index_name} on {table}({cols})')
            except Exception as e:
                logger.warning(f'Failed to create index {index_name}: {e}')

        if applied > 0:
            db.session.commit()
            logger.info(f'Index migration: created {applied} index(es)')

    except Exception as e:
        logger.warning(f'Index migration check failed: {e}')
