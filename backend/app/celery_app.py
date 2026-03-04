"""
Celery application factory.

Creates a Celery app that integrates with the Flask application context.
Falls back gracefully when Redis/Celery is not available.
"""

import os
import logging

logger = logging.getLogger(__name__)

celery_app = None
_celery_available = False


def create_celery_app(flask_app=None):
    """
    Create and configure a Celery application.

    Args:
        flask_app: Flask application instance for context integration

    Returns:
        Celery app instance, or None if Celery is not available
    """
    global celery_app, _celery_available

    try:
        from celery import Celery
    except ImportError:
        logger.info('Celery not installed, background tasks will use threading')
        _celery_available = False
        return None

    broker_url = os.environ.get('CELERY_BROKER_URL',
                                 os.environ.get('REDIS_URL', ''))

    if not broker_url:
        logger.info('No CELERY_BROKER_URL configured, using threading for background tasks')
        _celery_available = False
        return None

    try:
        app = Celery('serverkit')
        app.config_from_object({
            'broker_url': broker_url,
            'result_backend': broker_url,
            'task_serializer': 'json',
            'result_serializer': 'json',
            'accept_content': ['json'],
            'timezone': 'UTC',
            'enable_utc': True,
            'task_track_started': True,
            'task_time_limit': 3600,  # 1 hour max
            'task_soft_time_limit': 3000,  # 50 min soft limit
            'worker_max_tasks_per_child': 1000,
            'beat_schedule': {
                'collect-metrics': {
                    'task': 'app.tasks.metrics_tasks.collect_metrics',
                    'schedule': 60.0,  # every 60 seconds
                },
                'aggregate-hourly': {
                    'task': 'app.tasks.metrics_tasks.aggregate_hourly_metrics',
                    'schedule': 3600.0,  # every hour
                },
                'aggregate-daily': {
                    'task': 'app.tasks.metrics_tasks.aggregate_daily_metrics',
                    'schedule': 86400.0,  # every day
                },
                'cleanup-old-metrics': {
                    'task': 'app.tasks.maintenance_tasks.cleanup_old_data',
                    'schedule': 86400.0,  # every day
                },
                'check-ssl-expiry': {
                    'task': 'app.tasks.ssl_tasks.check_ssl_expiry',
                    'schedule': 43200.0,  # every 12 hours
                },
            },
        })

        # Integrate with Flask app context if provided
        if flask_app:
            class FlaskTask(app.Task):
                def __call__(self, *args, **kwargs):
                    with flask_app.app_context():
                        return self.run(*args, **kwargs)

            app.Task = FlaskTask

        # Test connection
        app.connection_for_read().ensure_connection(max_retries=1)

        celery_app = app
        _celery_available = True
        logger.info(f'Celery initialized with broker: {broker_url}')
        return app

    except Exception as e:
        logger.warning(f'Celery initialization failed ({e}), using threading')
        _celery_available = False
        return None


def is_celery_available():
    """Check if Celery is available and configured."""
    return _celery_available


def get_celery_app():
    """Get the Celery app instance."""
    return celery_app


def get_celery_status():
    """Get Celery worker status information."""
    if not _celery_available or celery_app is None:
        return {
            'available': False,
            'fallback': 'threading',
            'message': 'Celery not available, using threading for background tasks'
        }

    try:
        inspector = celery_app.control.inspect(timeout=2.0)
        active = inspector.active() or {}
        scheduled = inspector.scheduled() or {}
        stats = inspector.stats() or {}

        workers = []
        for worker_name, worker_stats in stats.items():
            workers.append({
                'name': worker_name,
                'active_tasks': len(active.get(worker_name, [])),
                'scheduled_tasks': len(scheduled.get(worker_name, [])),
                'pid': worker_stats.get('pid'),
                'uptime': worker_stats.get('uptime'),
                'processed': worker_stats.get('total', {})
            })

        return {
            'available': True,
            'workers': workers,
            'worker_count': len(workers),
            'total_active': sum(len(v) for v in active.values()),
            'total_scheduled': sum(len(v) for v in scheduled.values()),
        }
    except Exception as e:
        return {
            'available': True,
            'error': str(e),
            'workers': [],
            'worker_count': 0,
        }
