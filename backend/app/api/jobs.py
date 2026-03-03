"""Background job queue API endpoints."""

from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import User

jobs_bp = Blueprint('jobs', __name__)


@jobs_bp.route('/status', methods=['GET'])
@jwt_required()
def get_job_status():
    """Get Celery worker status and configuration."""
    user = User.query.get(get_jwt_identity())
    if not user or not user.is_admin:
        return jsonify({'error': 'Admin access required'}), 403

    from app.celery_app import get_celery_status
    return jsonify(get_celery_status())


@jobs_bp.route('/active', methods=['GET'])
@jwt_required()
def get_active_jobs():
    """Get currently active Celery tasks."""
    user = User.query.get(get_jwt_identity())
    if not user or not user.is_admin:
        return jsonify({'error': 'Admin access required'}), 403

    from app.celery_app import is_celery_available, get_celery_app

    if not is_celery_available():
        return jsonify({'available': False, 'tasks': []})

    try:
        app = get_celery_app()
        inspector = app.control.inspect(timeout=2.0)
        active = inspector.active() or {}

        tasks = []
        for worker, worker_tasks in active.items():
            for task in worker_tasks:
                tasks.append({
                    'id': task.get('id'),
                    'name': task.get('name'),
                    'worker': worker,
                    'started': task.get('time_start'),
                    'args': task.get('args', ''),
                })

        return jsonify({'available': True, 'tasks': tasks})
    except Exception as e:
        return jsonify({'available': True, 'error': str(e), 'tasks': []})


@jobs_bp.route('/scheduled', methods=['GET'])
@jwt_required()
def get_scheduled_jobs():
    """Get scheduled periodic tasks (beat schedule)."""
    user = User.query.get(get_jwt_identity())
    if not user or not user.is_admin:
        return jsonify({'error': 'Admin access required'}), 403

    from app.celery_app import is_celery_available, get_celery_app

    if not is_celery_available():
        # Show the threading-based background tasks as fallback info
        return jsonify({
            'available': False,
            'fallback_tasks': [
                {'name': 'Metrics Collection', 'interval': '60s', 'method': 'threading'},
                {'name': 'Auto-Sync Scheduler', 'interval': '60s', 'method': 'threading'},
            ]
        })

    try:
        app = get_celery_app()
        beat_schedule = app.conf.beat_schedule or {}

        schedules = []
        for name, config in beat_schedule.items():
            schedules.append({
                'name': name,
                'task': config.get('task'),
                'schedule': str(config.get('schedule')),
            })

        return jsonify({'available': True, 'schedules': schedules})
    except Exception as e:
        return jsonify({'available': True, 'error': str(e), 'schedules': []})
