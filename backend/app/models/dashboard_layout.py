"""Dashboard layout model for customizable widget layouts."""
from datetime import datetime
from app import db
import json


class DashboardLayout(db.Model):
    __tablename__ = 'dashboard_layouts'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True, index=True)
    layout = db.Column(db.Text, nullable=True)  # JSON array of widget positions
    is_default = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    user = db.relationship('User', backref='dashboard_layouts', lazy='select')

    def get_layout(self):
        """Parse and return layout JSON."""
        if not self.layout:
            return []
        try:
            return json.loads(self.layout)
        except (json.JSONDecodeError, TypeError):
            return []

    def set_layout(self, data):
        """Set layout from list of widget positions."""
        self.layout = json.dumps(data)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'layout': self.get_layout(),
            'is_default': self.is_default,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f'<DashboardLayout user_id={self.user_id}>'
