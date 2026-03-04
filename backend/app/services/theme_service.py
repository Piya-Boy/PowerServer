"""Service for theme customization."""
import logging
from app import db
from app.models.custom_theme import CustomTheme

logger = logging.getLogger(__name__)


class ThemeService:
    """Service for managing custom themes."""

    # Map of JSON keys to CSS custom property names
    CSS_PROPERTY_MAP = {
        'bg_body': '--bg-body',
        'bg_sidebar': '--bg-sidebar',
        'bg_card': '--bg-card',
        'bg_hover': '--bg-hover',
        'bg_elevated': '--bg-elevated',
        'bg_secondary': '--bg-secondary',
        'bg_tertiary': '--bg-tertiary',
        'border_default': '--border-default',
        'border_subtle': '--border-subtle',
        'border_active': '--border-active',
        'border_hover': '--border-hover',
        'text_primary': '--text-primary',
        'text_secondary': '--text-secondary',
        'text_tertiary': '--text-tertiary',
        'shadow_sm': '--shadow-sm',
        'shadow_md': '--shadow-md',
        'shadow_lg': '--shadow-lg',
        'scrollbar_track': '--scrollbar-track',
        'scrollbar_thumb': '--scrollbar-thumb',
        'bg_code': '--bg-code',
        'text_code': '--text-code',
    }

    # Built-in themes
    BUILTIN_THEMES = [
        {
            'slug': 'midnight',
            'name': 'Midnight',
            'base': 'dark',
            'colors': {
                'bg_body': '#0a0a1a',
                'bg_sidebar': '#0d0d22',
                'bg_card': '#141432',
                'bg_hover': '#1e1e44',
                'bg_elevated': '#1a1a3e',
                'bg_secondary': '#1e1e44',
                'bg_tertiary': '#2d2d5e',
                'border_default': '#1e1e44',
                'border_subtle': '#1e1e44',
                'border_active': '#3333aa',
                'border_hover': '#3333aa',
                'text_primary': '#e8e8ff',
                'text_secondary': '#b8b8dd',
                'text_tertiary': '#8888bb',
            },
        },
        {
            'slug': 'ocean',
            'name': 'Ocean',
            'base': 'dark',
            'colors': {
                'bg_body': '#0a1628',
                'bg_sidebar': '#0d1b30',
                'bg_card': '#132740',
                'bg_hover': '#1a3352',
                'bg_elevated': '#162d48',
                'bg_secondary': '#1a3352',
                'bg_tertiary': '#234568',
                'border_default': '#1a3352',
                'border_subtle': '#1a3352',
                'border_active': '#2a7fff',
                'border_hover': '#2a7fff',
                'text_primary': '#e0f0ff',
                'text_secondary': '#a8c8e8',
                'text_tertiary': '#6a90b0',
            },
        },
        {
            'slug': 'forest',
            'name': 'Forest',
            'base': 'dark',
            'colors': {
                'bg_body': '#0a1a0e',
                'bg_sidebar': '#0d1f12',
                'bg_card': '#132a19',
                'bg_hover': '#1a3822',
                'bg_elevated': '#16301d',
                'bg_secondary': '#1a3822',
                'bg_tertiary': '#234d2e',
                'border_default': '#1a3822',
                'border_subtle': '#1a3822',
                'border_active': '#2ecc71',
                'border_hover': '#2ecc71',
                'text_primary': '#e0ffe8',
                'text_secondary': '#a8d8b2',
                'text_tertiary': '#6aab7a',
            },
        },
        {
            'slug': 'sunset',
            'name': 'Sunset',
            'base': 'dark',
            'colors': {
                'bg_body': '#1a0e0a',
                'bg_sidebar': '#1f120d',
                'bg_card': '#2a1813',
                'bg_hover': '#38221a',
                'bg_elevated': '#301c16',
                'bg_secondary': '#38221a',
                'bg_tertiary': '#4d2e23',
                'border_default': '#38221a',
                'border_subtle': '#38221a',
                'border_active': '#e67e22',
                'border_hover': '#e67e22',
                'text_primary': '#ffe8e0',
                'text_secondary': '#d8b2a8',
                'text_tertiary': '#ab7a6a',
            },
        },
    ]

    @staticmethod
    def initialize_builtin_themes():
        """Create built-in themes if they don't exist."""
        for theme_data in ThemeService.BUILTIN_THEMES:
            existing = CustomTheme.query.filter_by(slug=theme_data['slug']).first()
            if not existing:
                theme = CustomTheme(
                    slug=theme_data['slug'],
                    name=theme_data['name'],
                    base=theme_data['base'],
                    is_builtin=True,
                )
                theme.set_colors(theme_data['colors'])
                db.session.add(theme)

        try:
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            logger.warning(f'Failed to initialize builtin themes: {e}')

    @staticmethod
    def list_themes():
        """List all available themes."""
        themes = CustomTheme.query.order_by(CustomTheme.is_builtin.desc(), CustomTheme.name).all()
        return [t.to_dict() for t in themes]

    @staticmethod
    def create_theme(data, user_id=None):
        """Create a new custom theme."""
        slug = data.get('slug') or data.get('name', '').lower().replace(' ', '-')

        existing = CustomTheme.query.filter_by(slug=slug).first()
        if existing:
            raise ValueError(f'Theme with slug "{slug}" already exists')

        theme = CustomTheme(
            slug=slug,
            name=data.get('name', slug),
            base=data.get('base', 'dark'),
            is_builtin=False,
            created_by=user_id,
        )
        theme.set_colors(data.get('colors', {}))

        db.session.add(theme)
        db.session.commit()

        return theme

    @staticmethod
    def update_theme(slug, data):
        """Update an existing theme."""
        theme = CustomTheme.query.filter_by(slug=slug).first()
        if not theme:
            raise ValueError(f'Theme "{slug}" not found')

        if 'name' in data:
            theme.name = data['name']
        if 'base' in data:
            theme.base = data['base']
        if 'colors' in data:
            theme.set_colors(data['colors'])

        db.session.commit()
        return theme

    @staticmethod
    def delete_theme(slug):
        """Delete a custom theme."""
        theme = CustomTheme.query.filter_by(slug=slug).first()
        if not theme:
            raise ValueError(f'Theme "{slug}" not found')

        if theme.is_builtin:
            raise ValueError('Cannot delete built-in themes')

        db.session.delete(theme)
        db.session.commit()
        return True

    @staticmethod
    def get_theme(slug):
        """Get a theme by slug."""
        theme = CustomTheme.query.filter_by(slug=slug).first()
        if not theme:
            return None
        return theme.to_dict()

    @staticmethod
    def get_css_overrides(slug):
        """Get CSS custom property overrides for a theme."""
        theme = CustomTheme.query.filter_by(slug=slug).first()
        if not theme:
            return {}

        colors = theme.get_colors()
        overrides = {}

        for key, value in colors.items():
            css_prop = ThemeService.CSS_PROPERTY_MAP.get(key)
            if css_prop and value:
                overrides[css_prop] = value

        return overrides

    @staticmethod
    def set_user_theme(user_id, slug):
        """Set the active theme for a user."""
        from app.models.user import User

        user = User.query.get(user_id)
        if not user:
            raise ValueError('User not found')

        if slug:
            theme = CustomTheme.query.filter_by(slug=slug).first()
            if not theme:
                raise ValueError(f'Theme "{slug}" not found')

        user.theme_slug = slug
        db.session.commit()

        return {
            'slug': slug,
            'overrides': ThemeService.get_css_overrides(slug) if slug else {},
        }

    @staticmethod
    def get_user_theme(user_id):
        """Get the active theme for a user."""
        from app.models.user import User

        user = User.query.get(user_id)
        if not user or not user.theme_slug:
            return {'slug': None, 'overrides': {}}

        return {
            'slug': user.theme_slug,
            'overrides': ThemeService.get_css_overrides(user.theme_slug),
        }
