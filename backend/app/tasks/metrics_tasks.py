"""
Metrics collection Celery tasks.

These tasks handle periodic system metrics collection, aggregation,
and cleanup. When Celery is not available, these operations fall back
to the existing threading-based implementation.
"""

import logging

logger = logging.getLogger(__name__)


def _get_celery():
    from app.celery_app import celery_app, is_celery_available
    return celery_app, is_celery_available()


try:
    from app.celery_app import celery_app

    if celery_app:
        @celery_app.task(name='app.tasks.metrics_tasks.collect_metrics')
        def collect_metrics():
            """Collect current system metrics and save to database."""
            from app.services.metrics_history_service import MetricsHistoryService
            try:
                record = MetricsHistoryService.record_current_metrics()
                if record:
                    logger.debug('Metrics collected successfully')
                return {'status': 'ok'}
            except Exception as e:
                logger.error(f'Metrics collection failed: {e}')
                return {'status': 'error', 'message': str(e)}

        @celery_app.task(name='app.tasks.metrics_tasks.aggregate_hourly_metrics')
        def aggregate_hourly_metrics():
            """Aggregate minute-level metrics into hourly records."""
            from app.services.metrics_history_service import MetricsHistoryService
            try:
                count = MetricsHistoryService.aggregate_hourly()
                logger.info(f'Aggregated {count} hourly metric records')
                return {'status': 'ok', 'aggregated': count}
            except Exception as e:
                logger.error(f'Hourly aggregation failed: {e}')
                return {'status': 'error', 'message': str(e)}

        @celery_app.task(name='app.tasks.metrics_tasks.aggregate_daily_metrics')
        def aggregate_daily_metrics():
            """Aggregate hourly metrics into daily records."""
            from app.services.metrics_history_service import MetricsHistoryService
            try:
                count = MetricsHistoryService.aggregate_daily()
                logger.info(f'Aggregated {count} daily metric records')
                return {'status': 'ok', 'aggregated': count}
            except Exception as e:
                logger.error(f'Daily aggregation failed: {e}')
                return {'status': 'error', 'message': str(e)}

except (ImportError, Exception):
    # Celery not available - tasks won't be registered
    pass
