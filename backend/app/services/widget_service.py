"""Service for dashboard widgets and layouts."""
import json
import logging
from app import db
from app.models.dashboard_layout import DashboardLayout

logger = logging.getLogger(__name__)


class WidgetService:
    """Service for managing dashboard widgets and user layouts."""

    # Built-in widget definitions
    BUILTIN_WIDGETS = [
        {
            'id': 'system-metrics',
            'name': 'System Metrics',
            'type': 'stat',
            'description': 'CPU, RAM, and system load overview tiles.',
            'icon': '📊',
            'data_url': '/api/v1/system/metrics',
            'default_w': 4,
            'default_h': 1,
            'default_config': {'refresh_interval': 10},
            'builtin': True,
        },
        {
            'id': 'cpu-chart',
            'name': 'CPU Chart',
            'type': 'chart',
            'description': 'Real-time CPU usage chart over time.',
            'icon': '📈',
            'data_url': '/api/v1/metrics/history?metric=cpu&range=1h',
            'default_w': 2,
            'default_h': 2,
            'default_config': {'refresh_interval': 30, 'range': '1h'},
            'builtin': True,
        },
        {
            'id': 'apps-status',
            'name': 'Apps Status',
            'type': 'status-list',
            'description': 'Overview of all applications and their current status.',
            'icon': '📦',
            'data_url': '/api/v1/apps',
            'default_w': 2,
            'default_h': 2,
            'default_config': {'max_items': 8},
            'builtin': True,
        },
        {
            'id': 'docker-containers',
            'name': 'Docker Containers',
            'type': 'table',
            'description': 'List of running Docker containers with status and resource usage.',
            'icon': '🐳',
            'data_url': '/api/v1/docker/containers',
            'default_w': 4,
            'default_h': 2,
            'default_config': {'max_items': 6},
            'builtin': True,
        },
        {
            'id': 'disk-usage',
            'name': 'Disk Usage',
            'type': 'stat',
            'description': 'Disk space usage across partitions.',
            'icon': '💿',
            'data_url': '/api/v1/system/metrics',
            'default_w': 1,
            'default_h': 1,
            'default_config': {'refresh_interval': 60},
            'builtin': True,
        },
        {
            'id': 'recent-alerts',
            'name': 'Recent Alerts',
            'type': 'status-list',
            'description': 'Latest security alerts and system notifications.',
            'icon': '🔔',
            'data_url': '/api/v1/security/alerts',
            'default_w': 2,
            'default_h': 2,
            'default_config': {'max_items': 5},
            'builtin': True,
        },
        {
            'id': 'quick-actions',
            'name': 'Quick Actions',
            'type': 'custom-html',
            'description': 'Common server management shortcuts.',
            'icon': '⚡',
            'data_url': '',
            'default_w': 2,
            'default_h': 2,
            'default_config': {},
            'builtin': True,
        },
    ]

    # Default layout for new users
    DEFAULT_LAYOUT = [
        {'widget_id': 'system-metrics', 'x': 0, 'y': 0, 'w': 4, 'h': 1, 'config': {}},
        {'widget_id': 'cpu-chart', 'x': 0, 'y': 1, 'w': 2, 'h': 2, 'config': {}},
        {'widget_id': 'quick-actions', 'x': 2, 'y': 1, 'w': 2, 'h': 2, 'config': {}},
        {'widget_id': 'apps-status', 'x': 0, 'y': 3, 'w': 2, 'h': 2, 'config': {}},
        {'widget_id': 'docker-containers', 'x': 2, 'y': 3, 'w': 2, 'h': 2, 'config': {}},
    ]

    @staticmethod
    def get_available_widgets():
        """Get all available widgets (built-in + plugin-provided)."""
        widgets = list(WidgetService.BUILTIN_WIDGETS)

        # Add plugin widgets
        try:
            from app.services.plugin_service import PluginService
            plugin_widgets = PluginService.get_widgets()
            widgets.extend(plugin_widgets)
        except Exception as e:
            logger.warning(f'Failed to fetch plugin widgets: {e}')

        return widgets

    @staticmethod
    def get_user_layout(user_id):
        """Get the dashboard layout for a specific user."""
        layout = DashboardLayout.query.filter_by(user_id=user_id).first()
        if layout:
            return layout.get_layout()

        # Return default layout if no custom layout exists
        return WidgetService.get_default_layout()

    @staticmethod
    def save_user_layout(user_id, layout_data):
        """Save a user's dashboard layout."""
        layout = DashboardLayout.query.filter_by(user_id=user_id).first()

        if not layout:
            layout = DashboardLayout(user_id=user_id)
            db.session.add(layout)

        layout.set_layout(layout_data)
        layout.is_default = False
        db.session.commit()

        return layout

    @staticmethod
    def get_default_layout():
        """Get the default dashboard layout."""
        # Check for a custom default layout in DB
        default = DashboardLayout.query.filter_by(is_default=True, user_id=None).first()
        if default:
            return default.get_layout()

        return list(WidgetService.DEFAULT_LAYOUT)

    @staticmethod
    def reset_layout(user_id):
        """Reset a user's layout to the default."""
        layout = DashboardLayout.query.filter_by(user_id=user_id).first()
        if layout:
            db.session.delete(layout)
            db.session.commit()

        return WidgetService.get_default_layout()
