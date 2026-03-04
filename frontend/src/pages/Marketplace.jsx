import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
    Search, Download, Star, RefreshCw, Filter, Package,
    Check, ArrowUpCircle, ExternalLink, Loader
} from 'lucide-react';

const Marketplace = () => {
    const [plugins, setPlugins] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeCategory, setActiveCategory] = useState('');
    const [installing, setInstalling] = useState(null);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        loadMarketplace();
    }, []);

    async function loadMarketplace() {
        try {
            setLoading(true);
            const [marketData, catData] = await Promise.all([
                api.getMarketplace(),
                api.getMarketplaceCategories(),
            ]);
            setPlugins(marketData.plugins || []);
            setCategories(catData.categories || []);
        } catch (err) {
            setMessage({ type: 'error', text: 'Failed to load marketplace' });
        } finally {
            setLoading(false);
        }
    }

    async function handleSearch() {
        try {
            setLoading(true);
            const data = await api.searchMarketplace(searchQuery, activeCategory);
            setPlugins(data.plugins || []);
        } catch (err) {
            setMessage({ type: 'error', text: 'Search failed' });
        } finally {
            setLoading(false);
        }
    }

    async function handleInstall(slug) {
        setInstalling(slug);
        try {
            await api.installFromMarketplace(slug);
            setMessage({ type: 'success', text: 'Plugin installed successfully!' });
            setTimeout(() => setMessage(null), 3000);
            loadMarketplace();
        } catch (err) {
            setMessage({ type: 'error', text: err.message || 'Installation failed' });
        } finally {
            setInstalling(null);
        }
    }

    async function handleRefresh() {
        try {
            await api.refreshMarketplace();
            await loadMarketplace();
            setMessage({ type: 'success', text: 'Registry refreshed' });
            setTimeout(() => setMessage(null), 3000);
        } catch (err) {
            setMessage({ type: 'error', text: 'Refresh failed' });
        }
    }

    function filterPlugins() {
        let filtered = plugins;
        if (activeCategory) {
            filtered = filtered.filter(p => p.category === activeCategory);
        }
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            filtered = filtered.filter(p =>
                p.name.toLowerCase().includes(q) ||
                (p.description || '').toLowerCase().includes(q) ||
                (p.tags || []).some(t => t.includes(q))
            );
        }
        return filtered;
    }

    const filtered = filterPlugins();

    return (
        <div className="page marketplace-page">
            <div className="page-header">
                <div>
                    <h1>Marketplace</h1>
                    <p className="page-subtitle">Discover and install extensions for ServerKit</p>
                </div>
                <div className="page-actions">
                    <button className="btn btn-secondary" onClick={handleRefresh}>
                        <RefreshCw size={16} /> Refresh
                    </button>
                </div>
            </div>

            {message && (
                <div className={`alert alert-${message.type === 'success' ? 'success' : 'danger'}`}>
                    {message.text}
                </div>
            )}

            <div className="marketplace-toolbar">
                <div className="marketplace-search">
                    <Search size={16} className="search-icon" />
                    <input
                        type="text"
                        placeholder="Search extensions..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleSearch()}
                    />
                </div>

                <div className="category-pills">
                    <button
                        className={`category-pill ${activeCategory === '' ? 'active' : ''}`}
                        onClick={() => setActiveCategory('')}
                    >
                        All
                    </button>
                    {categories.map(cat => (
                        <button
                            key={cat}
                            className={`category-pill ${activeCategory === cat ? 'active' : ''}`}
                            onClick={() => setActiveCategory(cat)}
                        >
                            {cat.charAt(0).toUpperCase() + cat.slice(1)}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="marketplace-loading">
                    <Loader size={24} className="spin" />
                    <span>Loading marketplace...</span>
                </div>
            ) : filtered.length === 0 ? (
                <div className="marketplace-empty">
                    <Package size={48} />
                    <h3>No plugins found</h3>
                    <p>Try adjusting your search or category filter.</p>
                </div>
            ) : (
                <div className="plugin-grid">
                    {filtered.map(plugin => (
                        <div key={plugin.slug} className={`plugin-card ${plugin.installed ? 'installed' : ''}`}>
                            <div className="plugin-card-header">
                                <span className="plugin-icon">{plugin.icon || '📦'}</span>
                                <div className="plugin-meta">
                                    <h3 className="plugin-name">{plugin.name}</h3>
                                    <span className="plugin-author">by {plugin.author || 'Unknown'}</span>
                                </div>
                            </div>

                            <p className="plugin-description">{plugin.description}</p>

                            <div className="plugin-card-footer">
                                <div className="plugin-stats">
                                    {plugin.rating && (
                                        <span className="plugin-rating">
                                            <Star size={12} fill="currentColor" /> {plugin.rating}
                                        </span>
                                    )}
                                    {plugin.downloads && (
                                        <span className="plugin-downloads">
                                            <Download size={12} /> {plugin.downloads >= 1000 ? `${(plugin.downloads / 1000).toFixed(1)}k` : plugin.downloads}
                                        </span>
                                    )}
                                    <span className="plugin-version">v{plugin.version}</span>
                                </div>

                                <div className="plugin-card-action">
                                    {plugin.installed ? (
                                        <span className="plugin-installed-badge">
                                            <Check size={14} /> Installed
                                        </span>
                                    ) : (
                                        <button
                                            className="btn btn-sm btn-primary"
                                            onClick={() => handleInstall(plugin.slug)}
                                            disabled={installing === plugin.slug}
                                        >
                                            {installing === plugin.slug ? (
                                                <><Loader size={14} className="spin" /> Installing...</>
                                            ) : (
                                                <><Download size={14} /> Install</>
                                            )}
                                        </button>
                                    )}
                                </div>
                            </div>

                            {plugin.update_available && (
                                <div className="plugin-update-badge">
                                    <ArrowUpCircle size={12} /> Update available
                                </div>
                            )}

                            {plugin.tags && plugin.tags.length > 0 && (
                                <div className="plugin-tags">
                                    {plugin.tags.map(tag => (
                                        <span key={tag} className="plugin-tag">{tag}</span>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Marketplace;
