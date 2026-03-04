import React, { useState, useEffect } from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import api from '../../services/api';
import { Palette, Plus, Check, X, Save, Trash2, Edit3 } from 'lucide-react';

const COLOR_FIELDS = [
    { key: 'bg_body', label: 'Background', category: 'Background' },
    { key: 'bg_sidebar', label: 'Sidebar', category: 'Background' },
    { key: 'bg_card', label: 'Card', category: 'Background' },
    { key: 'bg_hover', label: 'Hover', category: 'Background' },
    { key: 'bg_elevated', label: 'Elevated', category: 'Background' },
    { key: 'bg_secondary', label: 'Secondary', category: 'Background' },
    { key: 'bg_tertiary', label: 'Tertiary', category: 'Background' },
    { key: 'border_default', label: 'Default', category: 'Border' },
    { key: 'border_subtle', label: 'Subtle', category: 'Border' },
    { key: 'border_active', label: 'Active', category: 'Border' },
    { key: 'border_hover', label: 'Hover', category: 'Border' },
    { key: 'text_primary', label: 'Primary', category: 'Text' },
    { key: 'text_secondary', label: 'Secondary', category: 'Text' },
    { key: 'text_tertiary', label: 'Tertiary', category: 'Text' },
];

const ThemesTab = () => {
    const { customTheme, setTheme, applyCustomColors, clearCustomColors } = useTheme();
    const [themes, setThemes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeSlug, setActiveSlug] = useState(customTheme?.slug || null);
    const [showEditor, setShowEditor] = useState(false);
    const [editingTheme, setEditingTheme] = useState(null);
    const [editorColors, setEditorColors] = useState({});
    const [editorName, setEditorName] = useState('');
    const [editorBase, setEditorBase] = useState('dark');
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        loadThemes();
    }, []);

    async function loadThemes() {
        try {
            const data = await api.getThemes();
            setThemes(data.themes || []);
            const active = await api.getActiveTheme();
            setActiveSlug(active.slug || null);
        } catch (err) {
            console.error('Failed to load themes:', err);
        } finally {
            setLoading(false);
        }
    }

    async function applyTheme(slug) {
        try {
            const result = await api.setActiveTheme(slug);
            setActiveSlug(slug);
            if (slug && result.overrides) {
                const base = themes.find(t => t.slug === slug)?.base || 'dark';
                setTheme(base, { slug, overrides: result.overrides });
            } else {
                clearCustomColors();
            }
            setMessage({ type: 'success', text: slug ? 'Theme applied!' : 'Reset to default' });
            setTimeout(() => setMessage(null), 3000);
        } catch (err) {
            setMessage({ type: 'error', text: err.message });
        }
    }

    function openEditor(theme = null) {
        if (theme) {
            setEditingTheme(theme);
            setEditorName(theme.name);
            setEditorBase(theme.base);
            setEditorColors({ ...theme.colors });
        } else {
            setEditingTheme(null);
            setEditorName('');
            setEditorBase('dark');
            setEditorColors({});
        }
        setShowEditor(true);
    }

    async function saveTheme() {
        setSaving(true);
        try {
            const data = {
                name: editorName,
                base: editorBase,
                colors: editorColors,
            };
            if (editingTheme) {
                await api.updateTheme(editingTheme.slug, data);
            } else {
                await api.createTheme(data);
            }
            setShowEditor(false);
            loadThemes();
            setMessage({ type: 'success', text: editingTheme ? 'Theme updated!' : 'Theme created!' });
            setTimeout(() => setMessage(null), 3000);
        } catch (err) {
            setMessage({ type: 'error', text: err.message });
        } finally {
            setSaving(false);
        }
    }

    async function deleteTheme(slug) {
        if (!confirm('Delete this theme?')) return;
        try {
            await api.deleteTheme(slug);
            if (activeSlug === slug) {
                await applyTheme(null);
            }
            loadThemes();
            setMessage({ type: 'success', text: 'Theme deleted' });
            setTimeout(() => setMessage(null), 3000);
        } catch (err) {
            setMessage({ type: 'error', text: err.message });
        }
    }

    // Live preview: apply colors as user edits
    function handleColorChange(key, value) {
        setEditorColors(prev => ({ ...prev, [key]: value }));
        // Live preview
        const CSS_MAP = {
            bg_body: '--bg-body', bg_sidebar: '--bg-sidebar', bg_card: '--bg-card',
            bg_hover: '--bg-hover', bg_elevated: '--bg-elevated', bg_secondary: '--bg-secondary',
            bg_tertiary: '--bg-tertiary', border_default: '--border-default',
            border_subtle: '--border-subtle', border_active: '--border-active',
            border_hover: '--border-hover', text_primary: '--text-primary',
            text_secondary: '--text-secondary', text_tertiary: '--text-tertiary',
        };
        const prop = CSS_MAP[key];
        if (prop) {
            document.documentElement.style.setProperty(prop, value);
        }
    }

    // Group color fields by category
    const categories = COLOR_FIELDS.reduce((acc, field) => {
        if (!acc[field.category]) acc[field.category] = [];
        acc[field.category].push(field);
        return acc;
    }, {});

    if (loading) return <div className="loading-sm">Loading themes...</div>;

    return (
        <div className="settings-section">
            <div className="section-header">
                <h2>Custom Themes</h2>
                <p>Choose a color theme or create your own</p>
            </div>

            {message && (
                <div className={`alert alert-${message.type === 'success' ? 'success' : 'danger'}`}>
                    {message.text}
                </div>
            )}

            <div className="theme-grid">
                {/* Default theme card */}
                <div
                    className={`theme-card ${!activeSlug ? 'active' : ''}`}
                    onClick={() => applyTheme(null)}
                >
                    <div className="theme-card-swatches">
                        <span className="swatch" style={{ background: '#09090b' }} />
                        <span className="swatch" style={{ background: '#18181b' }} />
                        <span className="swatch" style={{ background: '#27272a' }} />
                        <span className="swatch" style={{ background: '#f4f4f5' }} />
                    </div>
                    <div className="theme-card-info">
                        <span className="theme-card-name">Default Dark</span>
                        {!activeSlug && <Check size={14} className="theme-active-check" />}
                    </div>
                </div>

                {themes.map(theme => (
                    <div
                        key={theme.slug}
                        className={`theme-card ${activeSlug === theme.slug ? 'active' : ''}`}
                        onClick={() => applyTheme(theme.slug)}
                    >
                        <div className="theme-card-swatches">
                            {Object.values(theme.colors || {}).slice(0, 4).map((color, i) => (
                                <span key={i} className="swatch" style={{ background: color }} />
                            ))}
                        </div>
                        <div className="theme-card-info">
                            <span className="theme-card-name">{theme.name}</span>
                            <div className="theme-card-actions">
                                {activeSlug === theme.slug && <Check size={14} className="theme-active-check" />}
                                {!theme.is_builtin && (
                                    <>
                                        <button className="btn-icon-sm" onClick={(e) => { e.stopPropagation(); openEditor(theme); }} title="Edit">
                                            <Edit3 size={12} />
                                        </button>
                                        <button className="btn-icon-sm danger" onClick={(e) => { e.stopPropagation(); deleteTheme(theme.slug); }} title="Delete">
                                            <Trash2 size={12} />
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                        {theme.is_builtin && <span className="theme-card-badge">Built-in</span>}
                    </div>
                ))}

                {/* Create new theme card */}
                <div className="theme-card theme-card-new" onClick={() => openEditor()}>
                    <Plus size={24} />
                    <span>Create Theme</span>
                </div>
            </div>

            {/* Theme Editor Modal */}
            {showEditor && (
                <div className="modal-overlay" onClick={() => { setShowEditor(false); clearCustomColors(); if (activeSlug) applyTheme(activeSlug); }}>
                    <div className="modal modal-lg" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editingTheme ? 'Edit Theme' : 'Create New Theme'}</h2>
                            <button className="modal-close" onClick={() => { setShowEditor(false); clearCustomColors(); if (activeSlug) applyTheme(activeSlug); }}>&times;</button>
                        </div>
                        <div className="modal-body">
                            <div className="form-group">
                                <label>Theme Name</label>
                                <input
                                    type="text"
                                    value={editorName}
                                    onChange={e => setEditorName(e.target.value)}
                                    placeholder="My Custom Theme"
                                />
                            </div>
                            <div className="form-group">
                                <label>Base Theme</label>
                                <select value={editorBase} onChange={e => setEditorBase(e.target.value)}>
                                    <option value="dark">Dark</option>
                                    <option value="light">Light</option>
                                </select>
                            </div>

                            <div className="theme-editor-colors">
                                {Object.entries(categories).map(([category, fields]) => (
                                    <div key={category} className="color-category">
                                        <h4>{category} Colors</h4>
                                        <div className="color-grid">
                                            {fields.map(field => (
                                                <div key={field.key} className="color-field">
                                                    <label>{field.label}</label>
                                                    <div className="color-input-wrap">
                                                        <input
                                                            type="color"
                                                            value={editorColors[field.key] || '#000000'}
                                                            onChange={e => handleColorChange(field.key, e.target.value)}
                                                        />
                                                        <input
                                                            type="text"
                                                            value={editorColors[field.key] || ''}
                                                            onChange={e => handleColorChange(field.key, e.target.value)}
                                                            placeholder="#000000"
                                                            className="color-hex-input"
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-secondary" onClick={() => { setShowEditor(false); clearCustomColors(); if (activeSlug) applyTheme(activeSlug); }}>Cancel</button>
                            <button className="btn btn-primary" onClick={saveTheme} disabled={saving || !editorName}>
                                <Save size={14} />
                                {saving ? 'Saving...' : 'Save Theme'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ThemesTab;
