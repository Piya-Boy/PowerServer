import React, { useState, useEffect } from 'react';
import api from '../../services/api';

const StatusListWidget = ({ widget, config }) => {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, (config.refresh_interval || 30) * 1000);
        return () => clearInterval(interval);
    }, [widget.data_url, config.refresh_interval]);

    async function fetchData() {
        try {
            const result = await api.request(widget.data_url.replace('/api/v1', ''));
            const list = result.apps || result.alerts || result.items || result.data || [];
            setItems(Array.isArray(list) ? list.slice(0, config.max_items || 8) : []);
        } catch {
            // Keep existing data
        } finally {
            setLoading(false);
        }
    }

    if (loading) return <div className="widget-loading">Loading...</div>;
    if (!items.length) return <div className="widget-empty">No items</div>;

    const getStatusColor = (status) => {
        const s = String(status).toLowerCase();
        if (['running', 'active', 'healthy', 'online', 'resolved'].includes(s)) return 'var(--color-success, #22c55e)';
        if (['stopped', 'error', 'critical', 'offline'].includes(s)) return 'var(--color-danger, #ef4444)';
        if (['warning', 'paused', 'pending'].includes(s)) return 'var(--color-warning, #f59e0b)';
        return 'var(--text-tertiary)';
    };

    return (
        <div className="status-list-widget">
            {items.map((item, i) => {
                const name = item.name || item.title || item.label || `Item ${i + 1}`;
                const status = item.status || item.state || item.severity || 'unknown';
                const detail = item.description || item.message || item.type || '';

                return (
                    <div key={i} className="status-list-item">
                        <div className="status-dot" style={{ background: getStatusColor(status) }} />
                        <div className="status-info">
                            <span className="status-name">{name}</span>
                            {detail && <span className="status-detail">{detail}</span>}
                        </div>
                        <span className="status-badge" style={{ color: getStatusColor(status) }}>
                            {status}
                        </span>
                    </div>
                );
            })}
        </div>
    );
};

export default StatusListWidget;
