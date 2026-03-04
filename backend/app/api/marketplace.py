"""API endpoints for the plugin marketplace."""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.services.marketplace_service import MarketplaceService

marketplace_bp = Blueprint('marketplace', __name__)


@marketplace_bp.route('/', methods=['GET'])
@jwt_required()
def list_marketplace():
    """List all plugins in the marketplace."""
    registry = MarketplaceService.fetch_registry()
    return jsonify({'plugins': registry})


@marketplace_bp.route('/search', methods=['GET'])
@jwt_required()
def search_marketplace():
    """Search marketplace plugins."""
    q = request.args.get('q', '')
    category = request.args.get('category', '')
    results = MarketplaceService.search(q=q or None, category=category or None)
    return jsonify({'plugins': results})


@marketplace_bp.route('/categories', methods=['GET'])
@jwt_required()
def get_categories():
    """Get marketplace plugin categories."""
    categories = MarketplaceService.get_categories()
    return jsonify({'categories': categories})


@marketplace_bp.route('/<slug>', methods=['GET'])
@jwt_required()
def get_plugin_detail(slug):
    """Get details of a marketplace plugin."""
    registry = MarketplaceService.fetch_registry()
    plugin = next((p for p in registry if p['slug'] == slug), None)
    if not plugin:
        return jsonify({'error': 'Plugin not found'}), 404
    return jsonify(plugin)


@marketplace_bp.route('/<slug>/install', methods=['POST'])
@jwt_required()
def install_from_marketplace(slug):
    """Install a plugin from the marketplace."""
    try:
        user_id = get_jwt_identity()
        plugin = MarketplaceService.download_and_install(slug, user_id=user_id)
        return jsonify(plugin.to_dict()), 201
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@marketplace_bp.route('/updates', methods=['GET'])
@jwt_required()
def check_updates():
    """Check for plugin updates."""
    updates = MarketplaceService.check_updates()
    return jsonify({'updates': updates})


@marketplace_bp.route('/refresh', methods=['POST'])
@jwt_required()
def refresh_registry():
    """Force refresh the marketplace registry cache."""
    registry = MarketplaceService.fetch_registry(force=True)
    return jsonify({'plugins': registry, 'message': 'Registry refreshed'})
