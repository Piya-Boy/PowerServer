"""Custom theme model for theme customization."""
from datetime import datetime
from app import db
import json


class CustomTheme(db.Model):
    __tablename__ = 'custom_themes'

    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(100), unique=True, nullable=False, index=True)
    name = db.Column(db.String(200), nullable=False)
    base = db.Column(db.String(20), default='dark')  # 'dark' or 'light'
    colors = db.Column(db.Text, nullable=True)  # JSON map of CSS property overrides
    is_builtin = db.Column(db.Boolean, default=False)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    creator = db.relationship('User', backref='custom_themes', lazy='select')

    def get_colors(self):
        """Parse and return colors JSON."""
        if not self.colors:
            return {}
        try:
            return json.loads(self.colors)
        except (json.JSONDecodeError, TypeError):
            return {}

    def set_colors(self, data):
        """Set colors from dict."""
        self.colors = json.dumps(data)

    def to_dict(self):
        return {
            'id': self.id,
            'slug': self.slug,
            'name': self.name,
            'base': self.base,
            'colors': self.get_colors(),
            'is_builtin': self.is_builtin,
            'created_by': self.created_by,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f'<CustomTheme {self.slug}>'
