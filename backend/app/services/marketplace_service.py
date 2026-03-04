"""Service for the plugin marketplace."""
import json
import time
import logging
from app import db
from app.models.plugin import Plugin

logger = logging.getLogger(__name__)


class MarketplaceService:
    """Service for browsing and installing plugins from a remote registry."""

    # In-memory cache
    _registry_cache = None
    _cache_time = 0
    CACHE_TTL = 3600  # 1 hour

    # Demo registry data (used when no remote URL is configured)
    DEMO_REGISTRY = [
        {
            'slug': 'server-monitor-pro',
            'name': 'Server Monitor Pro',
            'version': '2.1.0',
            'author': 'ServerKit Team',
            'description': 'Advanced server monitoring with custom alerts, dashboards, and performance analytics.',
            'icon': '📊',
            'category': 'monitoring',
            'downloads': 12450,
            'rating': 4.8,
            'tags': ['monitoring', 'alerts', 'performance'],
        },
        {
            'slug': 'backup-scheduler',
            'name': 'Backup Scheduler',
            'version': '1.5.0',
            'author': 'DataSafe Inc.',
            'description': 'Automated backup scheduling with S3, Google Cloud, and local storage support.',
            'icon': '💾',
            'category': 'backup',
            'downloads': 8920,
            'rating': 4.6,
            'tags': ['backup', 'automation', 's3'],
        },
        {
            'slug': 'security-scanner',
            'name': 'Security Scanner',
            'version': '3.0.0',
            'author': 'CyberGuard',
            'description': 'Comprehensive vulnerability scanning with CVE database integration and automated patching.',
            'icon': '🛡️',
            'category': 'security',
            'downloads': 15600,
            'rating': 4.9,
            'tags': ['security', 'vulnerability', 'scanning'],
        },
        {
            'slug': 'log-analyzer',
            'name': 'Log Analyzer',
            'version': '1.2.0',
            'author': 'LogTech',
            'description': 'Intelligent log analysis with pattern detection and anomaly alerts.',
            'icon': '📋',
            'category': 'monitoring',
            'downloads': 6780,
            'rating': 4.4,
            'tags': ['logs', 'analysis', 'monitoring'],
        },
        {
            'slug': 'dns-manager',
            'name': 'DNS Manager',
            'version': '2.0.0',
            'author': 'NetOps',
            'description': 'Manage DNS records across multiple providers with a unified interface.',
            'icon': '🌐',
            'category': 'networking',
            'downloads': 5430,
            'rating': 4.5,
            'tags': ['dns', 'networking', 'domains'],
        },
        {
            'slug': 'deployment-helper',
            'name': 'Deployment Helper',
            'version': '1.8.0',
            'author': 'DevOps Tools',
            'description': 'One-click deployments with blue-green and canary strategies.',
            'icon': '🚀',
            'category': 'deployment',
            'downloads': 9200,
            'rating': 4.7,
            'tags': ['deployment', 'ci-cd', 'automation'],
        },
        {
            'slug': 'container-optimizer',
            'name': 'Container Optimizer',
            'version': '1.3.0',
            'author': 'CloudNative',
            'description': 'Optimize Docker containers with resource analysis and auto-scaling recommendations.',
            'icon': '🐳',
            'category': 'docker',
            'downloads': 7100,
            'rating': 4.3,
            'tags': ['docker', 'optimization', 'containers'],
        },
        {
            'slug': 'uptime-bot',
            'name': 'Uptime Bot',
            'version': '2.2.0',
            'author': 'Reliability.io',
            'description': 'Global uptime monitoring with multi-region checks and Slack/Discord notifications.',
            'icon': '🤖',
            'category': 'monitoring',
            'downloads': 11300,
            'rating': 4.8,
            'tags': ['uptime', 'monitoring', 'notifications'],
        },
    ]

    @staticmethod
    def fetch_registry(force=False):
        """Fetch the plugin registry. Uses cache unless forced or expired."""
        now = time.time()

        if (not force
                and MarketplaceService._registry_cache is not None
                and (now - MarketplaceService._cache_time) < MarketplaceService.CACHE_TTL):
            return MarketplaceService._registry_cache

        # Try fetching from configured URL
        try:
            from app.services.settings_service import SettingsService
            registry_url = SettingsService.get('marketplace_registry_url')
            enabled = SettingsService.get('marketplace_enabled', True)

            if not enabled:
                return []

            if registry_url:
                import requests
                response = requests.get(registry_url, timeout=10)
                response.raise_for_status()
                registry = response.json()

                # Mark installed plugins
                registry = MarketplaceService._annotate_installed(registry)

                MarketplaceService._registry_cache = registry
                MarketplaceService._cache_time = now
                return registry

        except Exception as e:
            logger.warning(f'Failed to fetch remote registry: {e}')

        # Fall back to demo registry
        registry = MarketplaceService._annotate_installed(MarketplaceService.DEMO_REGISTRY.copy())
        MarketplaceService._registry_cache = registry
        MarketplaceService._cache_time = now
        return registry

    @staticmethod
    def _annotate_installed(registry):
        """Annotate registry entries with installation status."""
        try:
            installed_slugs = {p.slug: p for p in Plugin.query.all()}
            for entry in registry:
                plugin = installed_slugs.get(entry['slug'])
                entry['installed'] = plugin is not None
                entry['enabled'] = plugin.is_enabled if plugin else False
                entry['installed_version'] = plugin.version if plugin else None
                entry['update_available'] = (
                    plugin is not None and plugin.version != entry.get('version')
                )
        except Exception:
            pass
        return registry

    @staticmethod
    def search(q=None, category=None):
        """Search the registry by query and/or category."""
        registry = MarketplaceService.fetch_registry()

        results = registry
        if q:
            q_lower = q.lower()
            results = [
                p for p in results
                if q_lower in p['name'].lower()
                or q_lower in p.get('description', '').lower()
                or any(q_lower in tag for tag in p.get('tags', []))
            ]

        if category:
            results = [p for p in results if p.get('category') == category]

        return results

    @staticmethod
    def download_and_install(slug, user_id=None):
        """Download and install a plugin from the marketplace."""
        # Find in registry
        registry = MarketplaceService.fetch_registry()
        entry = next((p for p in registry if p['slug'] == slug), None)

        if not entry:
            raise ValueError(f'Plugin {slug} not found in marketplace')

        if entry.get('installed'):
            raise ValueError(f'Plugin {slug} is already installed')

        # In a real implementation, this would download the plugin files
        # For now, create a database record
        plugin = Plugin(
            slug=slug,
            name=entry['name'],
            version=entry.get('version', '1.0.0'),
            author=entry.get('author'),
            description=entry.get('description'),
            icon=entry.get('icon'),
            is_enabled=False,
            installed_by=user_id,
        )
        plugin.set_manifest({
            'name': entry['name'],
            'version': entry.get('version', '1.0.0'),
            'author': entry.get('author'),
            'description': entry.get('description'),
            'category': entry.get('category'),
            'settings_schema': entry.get('settings_schema', []),
            'widgets': entry.get('widgets', []),
            'hooks': entry.get('hooks', []),
        })

        db.session.add(plugin)
        db.session.commit()

        # Clear cache to update installed status
        MarketplaceService._registry_cache = None

        return plugin

    @staticmethod
    def check_updates():
        """Check for available updates for installed plugins."""
        registry = MarketplaceService.fetch_registry(force=True)
        updates = [p for p in registry if p.get('update_available')]
        return updates

    @staticmethod
    def get_categories():
        """Get unique categories from the registry."""
        registry = MarketplaceService.fetch_registry()
        categories = set()
        for entry in registry:
            cat = entry.get('category')
            if cat:
                categories.add(cat)
        return sorted(categories)
