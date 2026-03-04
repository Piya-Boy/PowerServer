"""API endpoints for dashboard widget management."""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.services.widget_service import WidgetService

dashboard_bp = Blueprint('dashboard', __name__)


@dashboard_bp.route('/widgets', methods=['GET'])
@jwt_required()
def get_widgets():
    """Get all available dashboard widgets."""
    widgets = WidgetService.get_available_widgets()
    return jsonify({'widgets': widgets})


@dashboard_bp.route('/layout', methods=['GET'])
@jwt_required()
def get_layout():
    """Get the current user's dashboard layout."""
    user_id = get_jwt_identity()
    layout = WidgetService.get_user_layout(user_id)
    return jsonify({'layout': layout})


@dashboard_bp.route('/layout', methods=['PUT'])
@jwt_required()
def save_layout():
    """Save the current user's dashboard layout."""
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    layout_data = data.get('layout', [])

    result = WidgetService.save_user_layout(user_id, layout_data)
    return jsonify(result.to_dict())


@dashboard_bp.route('/layout/reset', methods=['POST'])
@jwt_required()
def reset_layout():
    """Reset the current user's dashboard layout to default."""
    user_id = get_jwt_identity()
    layout = WidgetService.reset_layout(user_id)
    return jsonify({'layout': layout, 'message': 'Layout reset to defaults'})
