"""Service for managing plugins and extensions."""
import os
import json
import logging
import importlib
from app import db
from app.models.plugin import Plugin

logger = logging.getLogger(__name__)


class PluginService:
    """Service for plugin lifecycle management."""

    # In-memory hook registry: {event_name: [{slug, callback}]}
    _hooks = {}
    _loaded_modules = {}

    @staticmethod
    def get_plugins_dir():
        """Get the plugins directory path."""
        return os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'plugins')

    @staticmethod
    def discover():
        """Scan the plugins/ directory for available plugins."""
        plugins_dir = PluginService.get_plugins_dir()
        discovered = []

        if not os.path.isdir(plugins_dir):
            return discovered

        for item in os.listdir(plugins_dir):
            plugin_path = os.path.join(plugins_dir, item)
            manifest_path = os.path.join(plugin_path, 'manifest.json')

            if not os.path.isdir(plugin_path) or not os.path.isfile(manifest_path):
                continue

            try:
                with open(manifest_path, 'r') as f:
                    manifest = json.load(f)

                # Check if already installed
                existing = Plugin.query.filter_by(slug=manifest.get('slug', item)).first()

                discovered.append({
                    'slug': manifest.get('slug', item),
                    'name': manifest.get('name', item),
                    'version': manifest.get('version', '1.0.0'),
                    'author': manifest.get('author', 'Unknown'),
                    'description': manifest.get('description', ''),
                    'icon': manifest.get('icon', ''),
                    'installed': existing is not None,
                    'enabled': existing.is_enabled if existing else False,
                    'manifest': manifest,
                })
            except (json.JSONDecodeError, IOError) as e:
                logger.warning(f'Failed to read manifest for plugin {item}: {e}')

        return discovered

    @staticmethod
    def install(slug, user_id=None):
        """Install a plugin from the plugins/ directory."""
        plugins_dir = PluginService.get_plugins_dir()
        plugin_path = os.path.join(plugins_dir, slug)
        manifest_path = os.path.join(plugin_path, 'manifest.json')

        if not os.path.isfile(manifest_path):
            raise ValueError(f'Plugin {slug} not found in plugins directory')

        # Check if already installed
        existing = Plugin.query.filter_by(slug=slug).first()
        if existing:
            raise ValueError(f'Plugin {slug} is already installed')

        with open(manifest_path, 'r') as f:
            manifest = json.load(f)

        if not PluginService.validate_manifest(manifest):
            raise ValueError(f'Invalid manifest for plugin {slug}')

        plugin = Plugin(
            slug=slug,
            name=manifest.get('name', slug),
            version=manifest.get('version', '1.0.0'),
            author=manifest.get('author'),
            description=manifest.get('description'),
            icon=manifest.get('icon'),
            is_enabled=False,
            installed_by=user_id,
        )
        plugin.set_manifest(manifest)

        # Initialize default settings
        defaults = {}
        for setting in manifest.get('settings_schema', []):
            if 'default' in setting:
                defaults[setting['key']] = setting['default']
        plugin.set_settings(defaults)

        db.session.add(plugin)
        db.session.commit()

        return plugin

    @staticmethod
    def enable(slug, app=None):
        """Enable a plugin and load its module."""
        plugin = Plugin.query.filter_by(slug=slug).first()
        if not plugin:
            raise ValueError(f'Plugin {slug} is not installed')

        if plugin.is_enabled:
            return plugin

        # Try to load the plugin module
        try:
            PluginService._load_plugin_module(slug, app)
        except Exception as e:
            logger.error(f'Failed to load plugin {slug}: {e}')
            raise ValueError(f'Failed to load plugin {slug}: {e}')

        plugin.is_enabled = True
        db.session.commit()
        PluginService.emit_event('plugin_enabled', slug=slug)

        return plugin

    @staticmethod
    def disable(slug):
        """Disable a plugin."""
        plugin = Plugin.query.filter_by(slug=slug).first()
        if not plugin:
            raise ValueError(f'Plugin {slug} is not installed')

        plugin.is_enabled = False
        db.session.commit()

        # Remove hooks for this plugin
        for event_name in list(PluginService._hooks.keys()):
            PluginService._hooks[event_name] = [
                h for h in PluginService._hooks[event_name] if h['slug'] != slug
            ]

        # Remove loaded module
        PluginService._loaded_modules.pop(slug, None)
        PluginService.emit_event('plugin_disabled', slug=slug)

        return plugin

    @staticmethod
    def uninstall(slug):
        """Uninstall a plugin."""
        plugin = Plugin.query.filter_by(slug=slug).first()
        if not plugin:
            raise ValueError(f'Plugin {slug} is not installed')

        if plugin.is_enabled:
            PluginService.disable(slug)

        db.session.delete(plugin)
        db.session.commit()

        return True

    @staticmethod
    def get_settings(slug):
        """Get plugin settings."""
        plugin = Plugin.query.filter_by(slug=slug).first()
        if not plugin:
            raise ValueError(f'Plugin {slug} is not installed')

        return {
            'schema': plugin.get_settings_schema(),
            'values': plugin.get_settings(),
        }

    @staticmethod
    def update_settings(slug, settings_data):
        """Update plugin settings values."""
        plugin = Plugin.query.filter_by(slug=slug).first()
        if not plugin:
            raise ValueError(f'Plugin {slug} is not installed')

        current = plugin.get_settings()
        current.update(settings_data)
        plugin.set_settings(current)
        db.session.commit()

        PluginService.emit_event('plugin_settings_updated', slug=slug, settings=current)

        return plugin

    @staticmethod
    def register_hook(event, slug, callback):
        """Register a hook for a plugin event."""
        if event not in PluginService._hooks:
            PluginService._hooks[event] = []

        PluginService._hooks[event].append({
            'slug': slug,
            'callback': callback,
        })

    @staticmethod
    def emit_event(event, **kwargs):
        """Emit an event to all registered hooks."""
        handlers = PluginService._hooks.get(event, [])
        results = []

        for handler in handlers:
            try:
                result = handler['callback'](**kwargs)
                results.append({'slug': handler['slug'], 'result': result})
            except Exception as e:
                logger.error(f'Hook error ({handler["slug"]} / {event}): {e}')
                results.append({'slug': handler['slug'], 'error': str(e)})

        return results

    @staticmethod
    def get_widgets():
        """Get all widgets registered by enabled plugins."""
        widgets = []
        enabled_plugins = Plugin.query.filter_by(is_enabled=True).all()

        for plugin in enabled_plugins:
            manifest = plugin.get_manifest()
            for widget in manifest.get('widgets', []):
                widgets.append({
                    'id': f'{plugin.slug}:{widget.get("id", "default")}',
                    'plugin_slug': plugin.slug,
                    'name': widget.get('name', plugin.name),
                    'type': widget.get('type', 'stat'),
                    'description': widget.get('description', ''),
                    'default_config': widget.get('default_config', {}),
                    'data_url': widget.get('data_url', ''),
                    'default_w': widget.get('default_w', 1),
                    'default_h': widget.get('default_h', 1),
                })

        return widgets

    @staticmethod
    def validate_manifest(manifest):
        """Validate a plugin manifest."""
        required_fields = ['name']
        for field in required_fields:
            if field not in manifest:
                return False
        return True

    @staticmethod
    def _load_plugin_module(slug, app=None):
        """Load a plugin's Python module."""
        plugins_dir = PluginService.get_plugins_dir()
        plugin_path = os.path.join(plugins_dir, slug, 'plugin.py')

        if not os.path.isfile(plugin_path):
            logger.info(f'No plugin.py found for {slug}, skipping module load')
            return

        try:
            spec = importlib.util.spec_from_file_location(f'plugins.{slug}', plugin_path)
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)

            PluginService._loaded_modules[slug] = module

            # Call the plugin's setup function if it exists
            if hasattr(module, 'setup'):
                module.setup(app=app, register_hook=lambda event, cb: PluginService.register_hook(event, slug, cb))

            logger.info(f'Loaded plugin module: {slug}')
        except Exception as e:
            logger.error(f'Error loading plugin module {slug}: {e}')
            raise

    @staticmethod
    def load_enabled_plugins(app):
        """Load all enabled plugins on app startup."""
        try:
            enabled_plugins = Plugin.query.filter_by(is_enabled=True).all()
            for plugin in enabled_plugins:
                try:
                    PluginService._load_plugin_module(plugin.slug, app)
                    logger.info(f'Loaded enabled plugin: {plugin.slug}')
                except Exception as e:
                    logger.error(f'Failed to load plugin {plugin.slug}: {e}')
        except Exception as e:
            logger.warning(f'Plugin loading skipped: {e}')
