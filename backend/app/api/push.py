"""
Push Token Management API

Endpoints for registering, listing, and removing Expo push tokens
for mobile push notifications.
"""

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import db
from app.models import User
from app.models.push_token import PushToken

push_bp = Blueprint('push', __name__)


@push_bp.route('/register', methods=['POST'])
@jwt_required()
def register_token():
    """Register a push notification token for the current user's device."""
    current_user_id = get_jwt_identity()
    data = request.get_json()

    if not data or 'token' not in data:
        return jsonify({'error': 'Push token is required'}), 400

    token = data['token']
    device_name = data.get('device_name', 'Unknown Device')
    platform = data.get('platform', 'unknown')

    # Check if token already exists
    existing = PushToken.query.filter_by(token=token).first()
    if existing:
        # Update ownership and device info
        existing.user_id = current_user_id
        existing.device_name = device_name
        existing.platform = platform
        db.session.commit()
        return jsonify({
            'message': 'Push token updated',
            'device': existing.to_dict()
        }), 200

    # Create new token
    push_token = PushToken(
        user_id=current_user_id,
        token=token,
        device_name=device_name,
        platform=platform,
    )
    db.session.add(push_token)
    db.session.commit()

    return jsonify({
        'message': 'Push token registered',
        'device': push_token.to_dict()
    }), 201


@push_bp.route('/unregister', methods=['DELETE'])
@jwt_required()
def unregister_token():
    """Remove a push notification token."""
    current_user_id = get_jwt_identity()
    data = request.get_json()

    if not data or 'token' not in data:
        return jsonify({'error': 'Push token is required'}), 400

    token = data['token']
    push_token = PushToken.query.filter_by(
        token=token, user_id=current_user_id
    ).first()

    if not push_token:
        return jsonify({'error': 'Token not found'}), 404

    db.session.delete(push_token)
    db.session.commit()

    return jsonify({'message': 'Push token removed'}), 200


@push_bp.route('/devices', methods=['GET'])
@jwt_required()
def list_devices():
    """List all registered push devices for the current user."""
    current_user_id = get_jwt_identity()

    tokens = PushToken.query.filter_by(user_id=current_user_id)\
        .order_by(PushToken.last_used_at.desc()).all()

    return jsonify({
        'devices': [t.to_dict() for t in tokens],
        'count': len(tokens)
    }), 200
