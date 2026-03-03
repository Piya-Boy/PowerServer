"""Push Token model for Expo push notifications."""

from datetime import datetime
from app import db


class PushToken(db.Model):
    """Stores Expo push tokens for mobile device notifications."""
    __tablename__ = 'push_tokens'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    token = db.Column(db.String(256), unique=True, nullable=False, index=True)
    device_name = db.Column(db.String(128), default='Unknown Device')
    platform = db.Column(db.String(20), default='unknown')  # 'ios', 'android', 'web'
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_used_at = db.Column(db.DateTime, default=datetime.utcnow)

    # Relationship
    user = db.relationship('User', backref=db.backref('push_tokens', lazy='dynamic'))

    def to_dict(self):
        return {
            'id': self.id,
            'device_name': self.device_name,
            'platform': self.platform,
            'created_at': self.created_at.isoformat(),
            'last_used_at': self.last_used_at.isoformat() if self.last_used_at else None,
            # Don't expose the full token for security
            'token_prefix': self.token[:20] + '...' if self.token else None,
        }

    def __repr__(self):
        return f'<PushToken {self.device_name} ({self.platform})>'
