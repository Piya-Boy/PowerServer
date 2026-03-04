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
        # --- 6 additional built-in themes (10 total) ---
        {
            'slug': 'nord',
            'name': 'Nord',
            'base': 'dark',
            'colors': {
                'bg_body': '#2e3440',
                'bg_sidebar': '#3b4252',
                'bg_card': '#434c5e',
                'bg_hover': '#4c566a',
                'bg_elevated': '#3b4252',
                'bg_secondary': '#4c566a',
                'bg_tertiary': '#5e81ac',
                'border_default': '#4c566a',
                'border_subtle': '#434c5e',
                'border_active': '#88c0d0',
                'border_hover': '#88c0d0',
                'text_primary': '#eceff4',
                'text_secondary': '#d8dee9',
                'text_tertiary': '#a3adc2',
            },
        },
        {
            'slug': 'dracula',
            'name': 'Dracula',
            'base': 'dark',
            'colors': {
                'bg_body': '#282a36',
                'bg_sidebar': '#21222c',
                'bg_card': '#343746',
                'bg_hover': '#44475a',
                'bg_elevated': '#343746',
                'bg_secondary': '#44475a',
                'bg_tertiary': '#6272a4',
                'border_default': '#44475a',
                'border_subtle': '#343746',
                'border_active': '#bd93f9',
                'border_hover': '#ff79c6',
                'text_primary': '#f8f8f2',
                'text_secondary': '#e2e2dc',
                'text_tertiary': '#6272a4',
            },
        },
        {
            'slug': 'amber',
            'name': 'Amber',
            'base': 'dark',
            'colors': {
                'bg_body': '#1c1917',
                'bg_sidebar': '#292524',
                'bg_card': '#44403c',
                'bg_hover': '#57534e',
                'bg_elevated': '#3c3734',
                'bg_secondary': '#57534e',
                'bg_tertiary': '#78716c',
                'border_default': '#57534e',
                'border_subtle': '#44403c',
                'border_active': '#f59e0b',
                'border_hover': '#fbbf24',
                'text_primary': '#fef3c7',
                'text_secondary': '#fde68a',
                'text_tertiary': '#d4a574',
            },
        },
        {
            'slug': 'rose',
            'name': 'Rose',
            'base': 'dark',
            'colors': {
                'bg_body': '#1f1315',
                'bg_sidebar': '#2a1a1d',
                'bg_card': '#3d2428',
                'bg_hover': '#4f2d32',
                'bg_elevated': '#352023',
                'bg_secondary': '#4f2d32',
                'bg_tertiary': '#6b3d43',
                'border_default': '#4f2d32',
                'border_subtle': '#3d2428',
                'border_active': '#f43f5e',
                'border_hover': '#fb7185',
                'text_primary': '#ffe4e6',
                'text_secondary': '#fecdd3',
                'text_tertiary': '#c4a4a8',
            },
        },
        {
            'slug': 'slate',
            'name': 'Slate',
            'base': 'dark',
            'colors': {
                'bg_body': '#0f172a',
                'bg_sidebar': '#1e293b',
                'bg_card': '#334155',
                'bg_hover': '#475569',
                'bg_elevated': '#1e293b',
                'bg_secondary': '#475569',
                'bg_tertiary': '#64748b',
                'border_default': '#334155',
                'border_subtle': '#1e293b',
                'border_active': '#38bdf8',
                'border_hover': '#7dd3fc',
                'text_primary': '#f1f5f9',
                'text_secondary': '#cbd5e1',
                'text_tertiary': '#94a3b8',
            },
        },
        {
            'slug': 'teal',
            'name': 'Teal',
            'base': 'dark',
            'colors': {
                'bg_body': '#0d1f1c',
                'bg_sidebar': '#13403a',
                'bg_card': '#1a5249',
                'bg_hover': '#20645a',
                'bg_elevated': '#164a42',
                'bg_secondary': '#20645a',
                'bg_tertiary': '#2d7a6f',
                'border_default': '#20645a',
                'border_subtle': '#1a5249',
                'border_active': '#2dd4bf',
                'border_hover': '#5eead4',
                'text_primary': '#ccfbf1',
                'text_secondary': '#99f6e4',
                'text_tertiary': '#5eead4',
            },
        },
        # --- 10 themes: สบายตา สดใส (soft, fresh, easy on the eyes) ---
        {
            'slug': 'mint',
            'name': 'Mint',
            'base': 'dark',
            'colors': {
                'bg_body': '#0f1f1a',
                'bg_sidebar': '#142a22',
                'bg_card': '#1a352c',
                'bg_hover': '#234536',
                'bg_elevated': '#1a3028',
                'bg_secondary': '#234536',
                'bg_tertiary': '#2e5545',
                'border_default': '#234536',
                'border_subtle': '#1a352c',
                'border_active': '#6ee7b7',
                'border_hover': '#99f6e4',
                'text_primary': '#ecfdf5',
                'text_secondary': '#a7f3d0',
                'text_tertiary': '#6b9b8a',
            },
        },
        {
            'slug': 'lavender',
            'name': 'Lavender',
            'base': 'dark',
            'colors': {
                'bg_body': '#1a1820',
                'bg_sidebar': '#221f2a',
                'bg_card': '#2d2938',
                'bg_hover': '#3a3548',
                'bg_elevated': '#282430',
                'bg_secondary': '#3a3548',
                'bg_tertiary': '#4a4560',
                'border_default': '#3a3548',
                'border_subtle': '#2d2938',
                'border_active': '#c4b5fd',
                'border_hover': '#ddd6fe',
                'text_primary': '#f5f3ff',
                'text_secondary': '#e9e5ff',
                'text_tertiary': '#a5a0b8',
            },
        },
        {
            'slug': 'sky',
            'name': 'Sky',
            'base': 'dark',
            'colors': {
                'bg_body': '#0f1922',
                'bg_sidebar': '#14222e',
                'bg_card': '#1a2d3d',
                'bg_hover': '#243d52',
                'bg_elevated': '#182936',
                'bg_secondary': '#243d52',
                'bg_tertiary': '#2e4d66',
                'border_default': '#243d52',
                'border_subtle': '#1a2d3d',
                'border_active': '#7dd3fc',
                'border_hover': '#bae6fd',
                'text_primary': '#f0f9ff',
                'text_secondary': '#bae6fd',
                'text_tertiary': '#7ba3c4',
            },
        },
        {
            'slug': 'sage',
            'name': 'Sage',
            'base': 'dark',
            'colors': {
                'bg_body': '#161c18',
                'bg_sidebar': '#1c2520',
                'bg_card': '#243028',
                'bg_hover': '#2e3d34',
                'bg_elevated': '#202a24',
                'bg_secondary': '#2e3d34',
                'bg_tertiary': '#3d5046',
                'border_default': '#2e3d34',
                'border_subtle': '#243028',
                'border_active': '#86efac',
                'border_hover': '#bbf7d0',
                'text_primary': '#f0fdf4',
                'text_secondary': '#bbf7d0',
                'text_tertiary': '#7a9b85',
            },
        },
        {
            'slug': 'peach',
            'name': 'Peach',
            'base': 'dark',
            'colors': {
                'bg_body': '#1f1915',
                'bg_sidebar': '#282018',
                'bg_card': '#352c22',
                'bg_hover': '#453a2e',
                'bg_elevated': '#2e2620',
                'bg_secondary': '#453a2e',
                'bg_tertiary': '#5c4d3e',
                'border_default': '#453a2e',
                'border_subtle': '#352c22',
                'border_active': '#fdba74',
                'border_hover': '#fed7aa',
                'text_primary': '#fff7ed',
                'text_secondary': '#ffedd5',
                'text_tertiary': '#c4a88a',
            },
        },
        {
            'slug': 'aqua',
            'name': 'Aqua',
            'base': 'dark',
            'colors': {
                'bg_body': '#0c1c1e',
                'bg_sidebar': '#112428',
                'bg_card': '#163035',
                'bg_hover': '#1e4248',
                'bg_elevated': '#152d32',
                'bg_secondary': '#1e4248',
                'bg_tertiary': '#28545c',
                'border_default': '#1e4248',
                'border_subtle': '#163035',
                'border_active': '#67e8f9',
                'border_hover': '#a5f3fc',
                'text_primary': '#ecfeff',
                'text_secondary': '#a5f3fc',
                'text_tertiary': '#6ba5ad',
            },
        },
        {
            'slug': 'lilac',
            'name': 'Lilac',
            'base': 'dark',
            'colors': {
                'bg_body': '#1c1920',
                'bg_sidebar': '#24202c',
                'bg_card': '#2e2a38',
                'bg_hover': '#3c3648',
                'bg_elevated': '#282430',
                'bg_secondary': '#3c3648',
                'bg_tertiary': '#4e4860',
                'border_default': '#3c3648',
                'border_subtle': '#2e2a38',
                'border_active': '#d8b4fe',
                'border_hover': '#e9d5ff',
                'text_primary': '#faf5ff',
                'text_secondary': '#e9d5ff',
                'text_tertiary': '#a89ec4',
            },
        },
        {
            'slug': 'seafoam',
            'name': 'Seafoam',
            'base': 'dark',
            'colors': {
                'bg_body': '#0e1e1c',
                'bg_sidebar': '#132824',
                'bg_card': '#1a3430',
                'bg_hover': '#22443e',
                'bg_elevated': '#162e2a',
                'bg_secondary': '#22443e',
                'bg_tertiary': '#2e5852',
                'border_default': '#22443e',
                'border_subtle': '#1a3430',
                'border_active': '#5eead4',
                'border_hover': '#99f6e4',
                'text_primary': '#f0fdfa',
                'text_secondary': '#99f6e4',
                'text_tertiary': '#6b9d96',
            },
        },
        {
            'slug': 'honey',
            'name': 'Honey',
            'base': 'dark',
            'colors': {
                'bg_body': '#1f1a0f',
                'bg_sidebar': '#282214',
                'bg_card': '#352d1a',
                'bg_hover': '#453c24',
                'bg_elevated': '#2e2618',
                'bg_secondary': '#453c24',
                'bg_tertiary': '#5c4e2e',
                'border_default': '#453c24',
                'border_subtle': '#352d1a',
                'border_active': '#fcd34d',
                'border_hover': '#fde68a',
                'text_primary': '#fffbeb',
                'text_secondary': '#fef3c7',
                'text_tertiary': '#c4b07a',
            },
        },
        {
            'slug': 'frost',
            'name': 'Frost',
            'base': 'dark',
            'colors': {
                'bg_body': '#141a1e',
                'bg_sidebar': '#1a2228',
                'bg_card': '#232d34',
                'bg_hover': '#2e3a44',
                'bg_elevated': '#1e282e',
                'bg_secondary': '#2e3a44',
                'bg_tertiary': '#3d4d5a',
                'border_default': '#2e3a44',
                'border_subtle': '#232d34',
                'border_active': '#bae6fd',
                'border_hover': '#e0f2fe',
                'text_primary': '#f8fafc',
                'text_secondary': '#e2e8f0',
                'text_tertiary': '#94a8b8',
            },
        },
        # --- โทนสว่าง (bright: honey, cream, lemon, etc.) ---
        {
            'slug': 'honey-light',
            'name': 'Honey Light',
            'base': 'light',
            'colors': {
                'bg_body': '#fffbeb',
                'bg_sidebar': '#fef3c7',
                'bg_card': '#fef9c3',
                'bg_hover': '#fde68a',
                'bg_elevated': '#fef9c3',
                'bg_secondary': '#fde68a',
                'bg_tertiary': '#fcd34d',
                'border_default': '#fde68a',
                'border_subtle': '#fef3c7',
                'border_active': '#d97706',
                'border_hover': '#b45309',
                'text_primary': '#422006',
                'text_secondary': '#78350f',
                'text_tertiary': '#92400e',
            },
        },
        {
            'slug': 'cream',
            'name': 'Cream',
            'base': 'light',
            'colors': {
                'bg_body': '#fefce8',
                'bg_sidebar': '#fef9c3',
                'bg_card': '#fef08a',
                'bg_hover': '#fde047',
                'bg_elevated': '#fef08a',
                'bg_secondary': '#fde047',
                'bg_tertiary': '#facc15',
                'border_default': '#fde047',
                'border_subtle': '#fef08a',
                'border_active': '#ca8a04',
                'border_hover': '#a16207',
                'text_primary': '#422006',
                'text_secondary': '#713f12',
                'text_tertiary': '#854d0e',
            },
        },
        {
            'slug': 'lemon',
            'name': 'Lemon',
            'base': 'light',
            'colors': {
                'bg_body': '#fefce8',
                'bg_sidebar': '#fef9c3',
                'bg_card': '#f7fee7',
                'bg_hover': '#ecfccb',
                'bg_elevated': '#f7fee7',
                'bg_secondary': '#ecfccb',
                'bg_tertiary': '#d9f99d',
                'border_default': '#ecfccb',
                'border_subtle': '#d9f99d',
                'border_active': '#65a30d',
                'border_hover': '#4d7c0f',
                'text_primary': '#365314',
                'text_secondary': '#3f6212',
                'text_tertiary': '#4d7c0f',
            },
        },
        {
            'slug': 'blossom',
            'name': 'Blossom',
            'base': 'light',
            'colors': {
                'bg_body': '#fff1f2',
                'bg_sidebar': '#ffe4e6',
                'bg_card': '#fecdd3',
                'bg_hover': '#fda4af',
                'bg_elevated': '#fecdd3',
                'bg_secondary': '#fda4af',
                'bg_tertiary': '#fb7185',
                'border_default': '#fda4af',
                'border_subtle': '#fecdd3',
                'border_active': '#e11d48',
                'border_hover': '#be123c',
                'text_primary': '#4c0519',
                'text_secondary': '#881337',
                'text_tertiary': '#9f1239',
            },
        },
        {
            'slug': 'sunshine',
            'name': 'Sunshine',
            'base': 'light',
            'colors': {
                'bg_body': '#fffbeb',
                'bg_sidebar': '#fef3c7',
                'bg_card': '#ffedd5',
                'bg_hover': '#fed7aa',
                'bg_elevated': '#ffedd5',
                'bg_secondary': '#fed7aa',
                'bg_tertiary': '#fdba74',
                'border_default': '#fed7aa',
                'border_subtle': '#fdba74',
                'border_active': '#ea580c',
                'border_hover': '#c2410c',
                'text_primary': '#431407',
                'text_secondary': '#7c2d12',
                'text_tertiary': '#9a3412',
            },
        },
        {
            'slug': 'butter',
            'name': 'Butter',
            'base': 'light',
            'colors': {
                'bg_body': '#fefce8',
                'bg_sidebar': '#fef9c3',
                'bg_card': '#fef08a',
                'bg_hover': '#fde047',
                'bg_elevated': '#fef08a',
                'bg_secondary': '#fde047',
                'bg_tertiary': '#facc15',
                'border_default': '#fde047',
                'border_subtle': '#fef08a',
                'border_active': '#eab308',
                'border_hover': '#ca8a04',
                'text_primary': '#422006',
                'text_secondary': '#713f12',
                'text_tertiary': '#854d0e',
            },
        },
        {
            'slug': 'apricot',
            'name': 'Apricot',
            'base': 'light',
            'colors': {
                'bg_body': '#fff7ed',
                'bg_sidebar': '#ffedd5',
                'bg_card': '#fed7aa',
                'bg_hover': '#fdba74',
                'bg_elevated': '#ffedd5',
                'bg_secondary': '#fdba74',
                'bg_tertiary': '#fb923c',
                'border_default': '#fdba74',
                'border_subtle': '#fed7aa',
                'border_active': '#ea580c',
                'border_hover': '#c2410c',
                'text_primary': '#431407',
                'text_secondary': '#7c2d12',
                'text_tertiary': '#9a3412',
            },
        },
        {
            'slug': 'cotton',
            'name': 'Cotton',
            'base': 'light',
            'colors': {
                'bg_body': '#faf5ff',
                'bg_sidebar': '#f3e8ff',
                'bg_card': '#e9d5ff',
                'bg_hover': '#d8b4fe',
                'bg_elevated': '#e9d5ff',
                'bg_secondary': '#d8b4fe',
                'bg_tertiary': '#c084fc',
                'border_default': '#d8b4fe',
                'border_subtle': '#e9d5ff',
                'border_active': '#9333ea',
                'border_hover': '#7e22ce',
                'text_primary': '#3b0764',
                'text_secondary': '#581c87',
                'text_tertiary': '#6b21a8',
            },
        },
        {
            'slug': 'mint-light',
            'name': 'Mint Light',
            'base': 'light',
            'colors': {
                'bg_body': '#f0fdf4',
                'bg_sidebar': '#dcfce7',
                'bg_card': '#bbf7d0',
                'bg_hover': '#86efac',
                'bg_elevated': '#dcfce7',
                'bg_secondary': '#86efac',
                'bg_tertiary': '#4ade80',
                'border_default': '#86efac',
                'border_subtle': '#bbf7d0',
                'border_active': '#16a34a',
                'border_hover': '#15803d',
                'text_primary': '#14532d',
                'text_secondary': '#166534',
                'text_tertiary': '#15803d',
            },
        },
        {
            'slug': 'sky-light',
            'name': 'Sky Light',
            'base': 'light',
            'colors': {
                'bg_body': '#f0f9ff',
                'bg_sidebar': '#e0f2fe',
                'bg_card': '#bae6fd',
                'bg_hover': '#7dd3fc',
                'bg_elevated': '#e0f2fe',
                'bg_secondary': '#7dd3fc',
                'bg_tertiary': '#38bdf8',
                'border_default': '#7dd3fc',
                'border_subtle': '#bae6fd',
                'border_active': '#0284c7',
                'border_hover': '#0369a1',
                'text_primary': '#0c4a6e',
                'text_secondary': '#075985',
                'text_tertiary': '#0369a1',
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
