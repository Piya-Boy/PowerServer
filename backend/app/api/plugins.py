"""API endpoints for plugin management."""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.services.plugin_service import PluginService
from app.models.plugin import Plugin

plugins_bp = Blueprint('plugins', __name__)


@plugins_bp.route('/', methods=['GET'])
@jwt_required()
def list_plugins():
    """List all installed plugins."""
    plugins = Plugin.query.order_by(Plugin.name).all()
    return jsonify({'plugins': [p.to_dict() for p in plugins]})


@plugins_bp.route('/discover', methods=['GET'])
@jwt_required()
def discover_plugins():
    """Discover available plugins in the plugins/ directory."""
    discovered = PluginService.discover()
    return jsonify({'plugins': discovered})


@plugins_bp.route('/<slug>/install', methods=['POST'])
@jwt_required()
def install_plugin(slug):
    """Install a plugin from the plugins/ directory."""
    try:
        user_id = get_jwt_identity()
        plugin = PluginService.install(slug, user_id=user_id)
        return jsonify(plugin.to_dict()), 201
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@plugins_bp.route('/<slug>/enable', methods=['POST'])
@jwt_required()
def enable_plugin(slug):
    """Enable an installed plugin."""
    try:
        from flask import current_app
        plugin = PluginService.enable(slug, app=current_app._get_current_object())
        return jsonify(plugin.to_dict())
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@plugins_bp.route('/<slug>/disable', methods=['POST'])
@jwt_required()
def disable_plugin(slug):
    """Disable an installed plugin."""
    try:
        plugin = PluginService.disable(slug)
        return jsonify(plugin.to_dict())
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@plugins_bp.route('/<slug>', methods=['DELETE'])
@jwt_required()
def uninstall_plugin(slug):
    """Uninstall a plugin."""
    try:
        PluginService.uninstall(slug)
        return jsonify({'message': f'Plugin {slug} uninstalled'})
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@plugins_bp.route('/<slug>/settings', methods=['GET'])
@jwt_required()
def get_plugin_settings(slug):
    """Get plugin settings schema and values."""
    try:
        settings = PluginService.get_settings(slug)
        return jsonify(settings)
    except ValueError as e:
        return jsonify({'error': str(e)}), 404


@plugins_bp.route('/<slug>/settings', methods=['PUT'])
@jwt_required()
def update_plugin_settings(slug):
    """Update plugin settings values."""
    try:
        data = request.get_json() or {}
        plugin = PluginService.update_settings(slug, data)
        return jsonify(plugin.to_dict())
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@plugins_bp.route('/widgets', methods=['GET'])
@jwt_required()
def get_plugin_widgets():
    """Get all widgets from enabled plugins."""
    widgets = PluginService.get_widgets()
    return jsonify({'widgets': widgets})
