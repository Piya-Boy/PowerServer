"""
SSL certificate monitoring Celery tasks.
"""

import logging

logger = logging.getLogger(__name__)

try:
    from app.celery_app import celery_app

    if celery_app:
        @celery_app.task(name='app.tasks.ssl_tasks.check_ssl_expiry')
        def check_ssl_expiry():
            """Check SSL certificate expiry and send notifications."""
            from app.services.ssl_service import SSLService
            try:
                result = SSLService.check_and_notify_expiring()
                logger.info(f'SSL expiry check complete: {result}')
                return {'status': 'ok', 'result': result}
            except Exception as e:
                logger.error(f'SSL expiry check failed: {e}')
                return {'status': 'error', 'message': str(e)}

except (ImportError, Exception):
    pass
