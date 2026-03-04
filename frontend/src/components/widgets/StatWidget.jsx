import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

const StatWidget = ({ widget, config }) => {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, (config.refresh_interval || 10) * 1000);
        return () => clearInterval(interval);
    }, [widget.data_url, config.refresh_interval]);

    async function fetchData() {
        try {
            const result = await api.request(widget.data_url.replace('/api/v1', ''));
            setData(result);
        } catch {
            // Keep existing data on error
        } finally {
            setLoading(false);
        }
    }

    if (loading) return <div className="widget-loading">Loading...</div>;
    if (!data) return <div className="widget-empty">No data</div>;

    // Helper: get numeric value from either a number or object with .percent / .value
    const toNumber = (v) => (typeof v === 'number' && !Number.isNaN(v) ? v : (v?.percent ?? v?.value ?? 0));
    const formatPct = (n) => `${Number(n).toFixed(1)}%`;

    // Extract metrics based on the widget id (matches /api/v1/system/metrics shape)
    const metrics = [];
    if (widget.id === 'system-metrics' || widget.id === 'disk-usage') {
        if (data.cpu !== undefined) {
            const cpuVal = toNumber(data.cpu);
            metrics.push({ label: 'CPU', value: formatPct(cpuVal), trend: cpuVal > 80 ? 'up' : 'neutral' });
        }
        if (data.memory !== undefined) {
            // API: { ram: { percent, ... }, swap: { percent } }
            const memPct = data.memory?.ram?.percent ?? toNumber(data.memory);
            metrics.push({ label: 'Memory', value: formatPct(memPct), trend: 'neutral' });
        }
        if (data.disk !== undefined) {
            // API: { partitions: [ { percent, ... } ] }
            const diskPct = data.disk?.partitions?.[0]?.percent ?? toNumber(data.disk);
            metrics.push({ label: 'Disk', value: formatPct(diskPct), trend: 'neutral' });
        }
        if (data.load_average !== undefined) {
            // API: { 1min, 5min, 15min } (object) or array [a, b, c]
            const raw = data.load_average;
            const loadNum = typeof raw === 'object' && raw !== null && !Array.isArray(raw)
                ? (raw['1min'] ?? raw['5min'] ?? raw['15min'] ?? 0)
                : (Array.isArray(raw) ? raw[0] : raw);
            const loadStr = typeof loadNum === 'number' ? loadNum.toFixed(2) : String(loadNum ?? '');
            metrics.push({ label: 'Load', value: loadStr, trend: 'neutral' });
        }
    }

    // Fallback: treat data as key-value pairs
    if (metrics.length === 0 && typeof data === 'object') {
        Object.entries(data).slice(0, 6).forEach(([key, val]) => {
            if (typeof val === 'number' || typeof val === 'string') {
                metrics.push({ label: key.replace(/_/g, ' '), value: String(val), trend: 'neutral' });
            }
        });
    }

    const TrendIcon = ({ trend }) => {
        if (trend === 'up') return <TrendingUp size={14} className="trend-up" />;
        if (trend === 'down') return <TrendingDown size={14} className="trend-down" />;
        return <Minus size={14} className="trend-neutral" />;
    };

    return (
        <div className="stat-tiles">
            {metrics.map((m, i) => (
                <div key={i} className="stat-tile">
                    <span className="stat-label">{m.label}</span>
                    <span className="stat-value">{m.value}</span>
                    <TrendIcon trend={m.trend} />
                </div>
            ))}
        </div>
    );
};

export default StatWidget;
