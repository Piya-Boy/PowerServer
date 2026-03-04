"""Cache management API endpoints."""

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models import User
from app.services.cache_service import CacheService

cache_bp = Blueprint('cache', __name__)


@cache_bp.route('/stats', methods=['GET'])
@jwt_required()
def get_cache_stats():
    """Get cache statistics (hit/miss ratio, backend type, etc.)."""
    user = User.query.get(get_jwt_identity())
    if not user or not user.is_admin:
        return jsonify({'error': 'Admin access required'}), 403

    cache = CacheService.get_instance()
    return jsonify(cache.get_stats())


@cache_bp.route('/clear', methods=['POST'])
@jwt_required()
def clear_cache():
    """Clear all cached data."""
    user = User.query.get(get_jwt_identity())
    if not user or not user.is_admin:
        return jsonify({'error': 'Admin access required'}), 403

    cache = CacheService.get_instance()
    cleared = cache.clear()
    return jsonify({
        'message': f'Cleared {cleared} cached entries',
        'cleared': cleared
    })


@cache_bp.route('/key/<path:key>', methods=['DELETE'])
@jwt_required()
def invalidate_key(key):
    """Invalidate a specific cache key."""
    user = User.query.get(get_jwt_identity())
    if not user or not user.is_admin:
        return jsonify({'error': 'Admin access required'}), 403

    cache = CacheService.get_instance()
    deleted = cache.delete(key)
    return jsonify({
        'message': f'Key {"deleted" if deleted else "not found"}',
        'deleted': deleted
    })
