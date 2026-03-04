"""API endpoints for theme management."""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.services.theme_service import ThemeService

themes_bp = Blueprint('themes', __name__)


@themes_bp.route('/', methods=['GET'])
@jwt_required()
def list_themes():
    """List all available themes."""
    themes = ThemeService.list_themes()
    return jsonify({'themes': themes})


@themes_bp.route('/', methods=['POST'])
@jwt_required()
def create_theme():
    """Create a new custom theme."""
    try:
        data = request.get_json() or {}
        user_id = get_jwt_identity()
        theme = ThemeService.create_theme(data, user_id=user_id)
        return jsonify(theme.to_dict()), 201
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@themes_bp.route('/<slug>', methods=['GET'])
@jwt_required()
def get_theme(slug):
    """Get a theme by slug."""
    theme = ThemeService.get_theme(slug)
    if not theme:
        return jsonify({'error': 'Theme not found'}), 404
    return jsonify(theme)


@themes_bp.route('/<slug>', methods=['PUT'])
@jwt_required()
def update_theme(slug):
    """Update a custom theme."""
    try:
        data = request.get_json() or {}
        theme = ThemeService.update_theme(slug, data)
        return jsonify(theme.to_dict())
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@themes_bp.route('/<slug>', methods=['DELETE'])
@jwt_required()
def delete_theme(slug):
    """Delete a custom theme."""
    try:
        ThemeService.delete_theme(slug)
        return jsonify({'message': f'Theme "{slug}" deleted'})
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@themes_bp.route('/active', methods=['GET'])
@jwt_required()
def get_active_theme():
    """Get the current user's active theme."""
    user_id = get_jwt_identity()
    result = ThemeService.get_user_theme(user_id)
    return jsonify(result)


@themes_bp.route('/active', methods=['PUT'])
@jwt_required()
def set_active_theme():
    """Set the current user's active theme."""
    try:
        user_id = get_jwt_identity()
        data = request.get_json() or {}
        slug = data.get('slug')  # None to clear
        result = ThemeService.set_user_theme(user_id, slug)
        return jsonify(result)
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
