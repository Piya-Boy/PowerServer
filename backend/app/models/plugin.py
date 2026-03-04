"""Plugin model for the extension system."""
from datetime import datetime
from app import db
import json


class Plugin(db.Model):
    __tablename__ = 'plugins'

    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(100), unique=True, nullable=False, index=True)
    name = db.Column(db.String(200), nullable=False)
    version = db.Column(db.String(50), default='1.0.0')
    author = db.Column(db.String(200), nullable=True)
    description = db.Column(db.Text, nullable=True)
    icon = db.Column(db.String(500), nullable=True)
    is_enabled = db.Column(db.Boolean, default=False)
    is_builtin = db.Column(db.Boolean, default=False)
    manifest = db.Column(db.Text, nullable=True)  # JSON manifest data
    settings_values = db.Column(db.Text, nullable=True)  # JSON settings
    installed_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    installed_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    installer = db.relationship('User', backref='installed_plugins', lazy='select')

    def get_manifest(self):
        """Parse and return the manifest JSON."""
        if not self.manifest:
            return {}
        try:
            return json.loads(self.manifest)
        except (json.JSONDecodeError, TypeError):
            return {}

    def set_manifest(self, data):
        """Set manifest from dict."""
        self.manifest = json.dumps(data)

    def get_settings(self):
        """Parse and return settings values."""
        if not self.settings_values:
            return {}
        try:
            return json.loads(self.settings_values)
        except (json.JSONDecodeError, TypeError):
            return {}

    def set_settings(self, data):
        """Set settings values from dict."""
        self.settings_values = json.dumps(data)

    def get_settings_schema(self):
        """Get settings schema from manifest."""
        manifest = self.get_manifest()
        return manifest.get('settings_schema', [])

    def to_dict(self):
        manifest = self.get_manifest()
        return {
            'id': self.id,
            'slug': self.slug,
            'name': self.name,
            'version': self.version,
            'author': self.author,
            'description': self.description,
            'icon': self.icon,
            'is_enabled': self.is_enabled,
            'is_builtin': self.is_builtin,
            'settings_schema': manifest.get('settings_schema', []),
            'settings_values': self.get_settings(),
            'widgets': manifest.get('widgets', []),
            'hooks': manifest.get('hooks', []),
            'installed_by': self.installed_by,
            'installed_at': self.installed_at.isoformat() if self.installed_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f'<Plugin {self.slug}>'
