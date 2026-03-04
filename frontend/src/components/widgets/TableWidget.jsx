import React, { useState, useEffect } from 'react';
import api from '../../services/api';

const TableWidget = ({ widget, config }) => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, (config.refresh_interval || 30) * 1000);
        return () => clearInterval(interval);
    }, [widget.data_url, config.refresh_interval]);

    async function fetchData() {
        try {
            const result = await api.request(widget.data_url.replace('/api/v1', ''));
            const items = result.containers || result.processes || result.data || result.items || [];
            setData(Array.isArray(items) ? items.slice(0, config.max_items || 6) : []);
        } catch {
            // Keep existing data
        } finally {
            setLoading(false);
        }
    }

    if (loading) return <div className="widget-loading">Loading...</div>;
    if (!data.length) return <div className="widget-empty">No items</div>;

    // Determine columns from the data
    const columns = Object.keys(data[0] || {}).filter(k =>
        typeof data[0][k] !== 'object' || data[0][k] === null
    ).slice(0, 5);

    const getStatusClass = (value) => {
        const v = String(value).toLowerCase();
        if (['running', 'active', 'healthy', 'up', 'online'].includes(v)) return 'status-running';
        if (['stopped', 'inactive', 'exited', 'down', 'offline'].includes(v)) return 'status-stopped';
        if (['paused', 'restarting', 'warning'].includes(v)) return 'status-warning';
        return '';
    };

    return (
        <div className="table-widget">
            <table>
                <thead>
                    <tr>
                        {columns.map(col => (
                            <th key={col}>{col.replace(/_/g, ' ')}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {data.map((row, i) => (
                        <tr key={i}>
                            {columns.map(col => (
                                <td key={col} className={col === 'status' || col === 'state' ? getStatusClass(row[col]) : ''}>
                                    {row[col] !== null && row[col] !== undefined ? String(row[col]) : '-'}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default TableWidget;
