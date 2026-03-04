"""
Sync and maintenance Celery tasks.
"""

import logging

logger = logging.getLogger(__name__)

try:
    from app.celery_app import celery_app

    if celery_app:
        @celery_app.task(name='app.tasks.sync_tasks.auto_sync_check')
        def auto_sync_check():
            """Check and execute auto-sync schedules for WordPress environments."""
            from app.models.wordpress_site import WordPressSite
            from datetime import datetime

            sites = WordPressSite.query.filter_by(auto_sync_enabled=True).all()
            if not sites:
                return {'status': 'ok', 'synced': 0}

            try:
                from croniter import croniter
            except ImportError:
                return {'status': 'skipped', 'message': 'croniter not installed'}

            now = datetime.utcnow()
            synced = 0

            for site in sites:
                if not site.auto_sync_schedule:
                    continue
                try:
                    if not croniter.is_valid(site.auto_sync_schedule):
                        continue
                    cron = croniter(site.auto_sync_schedule, now)
                    prev_run = cron.get_prev(datetime)
                    if (now - prev_run).total_seconds() <= 90:
                        logger.info(f'Auto-sync triggered for site {site.id}')
                        from app.services.environment_pipeline_service import EnvironmentPipelineService
                        EnvironmentPipelineService.sync_from_production(
                            env_site_id=site.id, sync_type='full', user_id=None
                        )
                        synced += 1
                except Exception as e:
                    logger.error(f'Auto-sync failed for site {site.id}: {e}')

            return {'status': 'ok', 'synced': synced}

except (ImportError, Exception):
    pass
