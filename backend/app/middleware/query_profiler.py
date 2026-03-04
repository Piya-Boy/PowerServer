"""
SQLAlchemy query profiler middleware.

Tracks the number of SQL queries per request in development mode.
Logs warnings when too many queries are detected (potential N+1 problems).
"""

import logging
import time
from flask import g, request

logger = logging.getLogger(__name__)

# Threshold for query count warning
QUERY_WARNING_THRESHOLD = 20


def register_query_profiler(app):
    """Register SQLAlchemy query profiler (development mode only)."""
    if not app.debug:
        return

    from sqlalchemy import event
    from app import db

    def before_cursor_execute(conn, cursor, statement, parameters, context, executemany):
        if not hasattr(g, '_query_profiler'):
            return
        g._query_profiler['count'] += 1
        g._query_profiler['queries'].append({
            'sql': statement[:200],
            'time': time.time()
        })

    with app.app_context():
        event.listens_for(db.engine, 'before_cursor_execute')(before_cursor_execute)

    @app.before_request
    def start_query_profiler():
        if request.path.startswith('/api/'):
            g._query_profiler = {
                'count': 0,
                'queries': [],
                'start_time': time.time()
            }

    @app.after_request
    def log_query_stats(response):
        profiler = getattr(g, '_query_profiler', None)
        if profiler is None:
            return response

        count = profiler['count']
        elapsed = time.time() - profiler['start_time']

        if count > QUERY_WARNING_THRESHOLD:
            logger.warning(
                f'⚠️  HIGH QUERY COUNT: {request.method} {request.path} '
                f'executed {count} queries in {elapsed:.3f}s'
            )

        # Add query stats to response headers (dev only)
        response.headers['X-Query-Count'] = str(count)
        response.headers['X-Query-Time'] = f'{elapsed:.3f}s'

        return response

    logger.info('Query profiler enabled (development mode)')
