"""
Maintenance Celery tasks.
"""

import logging

logger = logging.getLogger(__name__)

try:
    from app.celery_app import celery_app

    if celery_app:
        @celery_app.task(name='app.tasks.maintenance_tasks.cleanup_old_data')
        def cleanup_old_data():
            """Clean up old metrics data per retention policy."""
            from app.services.metrics_history_service import MetricsHistoryService
            try:
                result = MetricsHistoryService.cleanup_old_data()
                logger.info(f'Data cleanup complete: {result}')
                return {'status': 'ok', 'result': result}
            except Exception as e:
                logger.error(f'Data cleanup failed: {e}')
                return {'status': 'error', 'message': str(e)}

        @celery_app.task(name='app.tasks.maintenance_tasks.clear_cache')
        def clear_cache():
            """Clear all cached data."""
            from app.services.cache_service import CacheService
            cache = CacheService.get_instance()
            cleared = cache.clear()
            return {'status': 'ok', 'cleared': cleared}

except (ImportError, Exception):
    pass
