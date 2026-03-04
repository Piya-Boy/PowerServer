import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
    Package, Settings, Trash2, ToggleLeft, ToggleRight,
    RefreshCw, Search, FolderOpen, Loader, AlertCircle,
    Save, X
} from 'lucide-react';

const PluginManager = () => {
    const [plugins, setPlugins] = useState([]);
    const [discovered, setDiscovered] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [activePlugin, setActivePlugin] = useState(null);
    const [showSettings, setShowSettings] = useState(false);
    const [settingsData, setSettingsData] = useState(null);
    const [savingSettings, setSavingSettings] = useState(false);
    const [message, setMessage] = useState(null);
    const [toggling, setToggling] = useState(null);

    useEffect(() => {
        loadPlugins();
    }, []);

    async function loadPlugins() {
        try {
            setLoading(true);
            const data = await api.getPlugins();
            setPlugins(data.plugins || []);
        } catch (err) {
            setMessage({ type: 'error', text: 'Failed to load plugins' });
        } finally {
            setLoading(false);
        }
    }

    async function discoverLocal() {
        try {
            const data = await api.discoverPlugins();
            setDiscovered(data.plugins || []);
            setMessage({ type: 'success', text: `Found ${(data.plugins || []).length} plugins in plugins/ directory` });
            setTimeout(() => setMessage(null), 3000);
        } catch (err) {
            setMessage({ type: 'error', text: 'Discovery failed' });
        }
    }

    async function togglePlugin(slug, currentEnabled) {
        setToggling(slug);
        try {
            if (currentEnabled) {
                await api.disablePlugin(slug);
            } else {
                await api.enablePlugin(slug);
            }
            loadPlugins();
        } catch (err) {
            setMessage({ type: 'error', text: err.message || 'Toggle failed' });
        } finally {
            setToggling(null);
        }
    }

    async function uninstallPlugin(slug) {
        if (!confirm(`Uninstall plugin "${slug}"? This action cannot be undone.`)) return;
        try {
            await api.uninstallPlugin(slug);
            setMessage({ type: 'success', text: 'Plugin uninstalled' });
            setTimeout(() => setMessage(null), 3000);
            loadPlugins();
        } catch (err) {
            setMessage({ type: 'error', text: err.message || 'Uninstall failed' });
        }
    }

    async function openSettings(plugin) {
        try {
            const data = await api.getPluginSettings(plugin.slug);
            setSettingsData(data);
            setActivePlugin(plugin);
            setShowSettings(true);
        } catch (err) {
            setMessage({ type: 'error', text: err.message || 'Failed to load settings' });
        }
    }

    async function saveSettings() {
        if (!activePlugin || !settingsData) return;
        setSavingSettings(true);
        try {
            await api.updatePluginSettings(activePlugin.slug, settingsData.values);
            setShowSettings(false);
            setMessage({ type: 'success', text: 'Settings saved!' });
            setTimeout(() => setMessage(null), 3000);
            loadPlugins();
        } catch (err) {
            setMessage({ type: 'error', text: err.message || 'Save failed' });
        } finally {
            setSavingSettings(false);
        }
    }

    async function installLocal(slug) {
        try {
            await api.installPlugin(slug);
            setMessage({ type: 'success', text: `Plugin "${slug}" installed` });
            setTimeout(() => setMessage(null), 3000);
            loadPlugins();
            discoverLocal();
        } catch (err) {
            setMessage({ type: 'error', text: err.message || 'Install failed' });
        }
    }

    const filteredPlugins = plugins.filter(p =>
        !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.slug.includes(searchQuery.toLowerCase())
    );

    return (
        <div className="page plugin-manager-page">
            <div className="page-header">
                <div>
                    <h1>Plugin Manager</h1>
                    <p className="page-subtitle">Manage installed plugins & extensions</p>
                </div>
                <div className="page-actions">
                    <button className="btn btn-secondary" onClick={discoverLocal}>
                        <FolderOpen size={16} /> Discover Local
                    </button>
                    <button className="btn btn-secondary" onClick={loadPlugins}>
                        <RefreshCw size={16} /> Refresh
                    </button>
                </div>
            </div>

            {message && (
                <div className={`alert alert-${message.type === 'success' ? 'success' : 'danger'}`}>
                    {message.text}
                </div>
            )}

            <div className="plugin-manager-search">
                <Search size={16} className="search-icon" />
                <input
                    type="text"
                    placeholder="Search installed plugins..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                />
            </div>

            {loading ? (
                <div className="plugin-manager-loading">
                    <Loader size={24} className="spin" />
                    <span>Loading plugins...</span>
                </div>
            ) : filteredPlugins.length === 0 ? (
                <div className="plugin-manager-empty">
                    <Package size={48} />
                    <h3>No plugins installed</h3>
                    <p>Visit the Marketplace to browse and install extensions, or click "Discover Local" to find plugins in the plugins/ directory.</p>
                </div>
            ) : (
                <div className="plugin-list">
                    {filteredPlugins.map(plugin => (
                        <div key={plugin.slug} className={`plugin-list-item ${plugin.is_enabled ? 'enabled' : 'disabled'}`}>
                            <div className="plugin-list-icon">
                                {plugin.icon || '📦'}
                            </div>
                            <div className="plugin-list-info">
                                <div className="plugin-list-header">
                                    <span className="plugin-list-name">{plugin.name}</span>
                                    <span className="plugin-list-version">v{plugin.version}</span>
                                    {plugin.is_builtin && <span className="badge badge-info">Built-in</span>}
                                </div>
                                <p className="plugin-list-desc">{plugin.description}</p>
                                {plugin.author && <span className="plugin-list-author">by {plugin.author}</span>}
                            </div>
                            <div className="plugin-list-actions">
                                <button
                                    className={`plugin-toggle ${plugin.is_enabled ? 'on' : 'off'}`}
                                    onClick={() => togglePlugin(plugin.slug, plugin.is_enabled)}
                                    disabled={toggling === plugin.slug}
                                    title={plugin.is_enabled ? 'Disable' : 'Enable'}
                                >
                                    {toggling === plugin.slug ? (
                                        <Loader size={18} className="spin" />
                                    ) : plugin.is_enabled ? (
                                        <ToggleRight size={24} />
                                    ) : (
                                        <ToggleLeft size={24} />
                                    )}
                                </button>
                                {plugin.settings_schema?.length > 0 && (
                                    <button
                                        className="btn-icon-sm"
                                        onClick={() => openSettings(plugin)}
                                        title="Settings"
                                    >
                                        <Settings size={16} />
                                    </button>
                                )}
                                {!plugin.is_builtin && (
                                    <button
                                        className="btn-icon-sm danger"
                                        onClick={() => uninstallPlugin(plugin.slug)}
                                        title="Uninstall"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Discovered Local Plugins */}
            {discovered.length > 0 && (
                <div className="discovered-section">
                    <h3>Discovered Local Plugins</h3>
                    <div className="discovered-list">
                        {discovered.filter(d => !d.installed).map(plugin => (
                            <div key={plugin.slug} className="discovered-item">
                                <div className="discovered-info">
                                    <span className="discovered-name">{plugin.name}</span>
                                    <span className="discovered-desc">{plugin.description}</span>
                                </div>
                                <button
                                    className="btn btn-sm btn-primary"
                                    onClick={() => installLocal(plugin.slug)}
                                >
                                    Install
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Settings Modal */}
            {showSettings && activePlugin && settingsData && (
                <div className="modal-overlay" onClick={() => setShowSettings(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{activePlugin.name} Settings</h2>
                            <button className="modal-close" onClick={() => setShowSettings(false)}>&times;</button>
                        </div>
                        <div className="modal-body">
                            {(settingsData.schema || []).map(field => (
                                <div key={field.key} className="form-group">
                                    <label>{field.label || field.key}</label>
                                    {field.type === 'boolean' ? (
                                        <label className="toggle-label">
                                            <input
                                                type="checkbox"
                                                checked={settingsData.values[field.key] ?? field.default ?? false}
                                                onChange={e => setSettingsData(prev => ({
                                                    ...prev,
                                                    values: { ...prev.values, [field.key]: e.target.checked }
                                                }))}
                                            />
                                            <span>{field.description || ''}</span>
                                        </label>
                                    ) : field.type === 'select' ? (
                                        <select
                                            value={settingsData.values[field.key] ?? field.default ?? ''}
                                            onChange={e => setSettingsData(prev => ({
                                                ...prev,
                                                values: { ...prev.values, [field.key]: e.target.value }
                                            }))}
                                        >
                                            {(field.options || []).map(opt => (
                                                <option key={opt.value || opt} value={opt.value || opt}>{opt.label || opt}</option>
                                            ))}
                                        </select>
                                    ) : (
                                        <input
                                            type={field.type === 'number' ? 'number' : 'text'}
                                            value={settingsData.values[field.key] ?? field.default ?? ''}
                                            onChange={e => setSettingsData(prev => ({
                                                ...prev,
                                                values: { ...prev.values, [field.key]: e.target.value }
                                            }))}
                                            placeholder={field.placeholder || ''}
                                        />
                                    )}
                                    {field.description && field.type !== 'boolean' && (
                                        <span className="form-help">{field.description}</span>
                                    )}
                                </div>
                            ))}
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-secondary" onClick={() => setShowSettings(false)}>Cancel</button>
                            <button className="btn btn-primary" onClick={saveSettings} disabled={savingSettings}>
                                <Save size={14} /> {savingSettings ? 'Saving...' : 'Save'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PluginManager;
