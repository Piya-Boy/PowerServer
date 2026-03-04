import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';

const ChartWidget = ({ widget, config }) => {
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
            // Handle different response formats
            const chartData = result.data || result.history || result.metrics || [];
            setData(Array.isArray(chartData) ? chartData : []);
        } catch {
            // Keep existing data on error
        } finally {
            setLoading(false);
        }
    }

    if (loading) return <div className="widget-loading">Loading chart...</div>;
    if (!data.length) {
        return (
            <div className="widget-empty-chart">
                <span>No chart data available</span>
            </div>
        );
    }

    // Determine the data keys for the chart
    const samplePoint = data[0] || {};
    const numericKeys = Object.keys(samplePoint).filter(
        k => k !== 'timestamp' && k !== 'time' && k !== 'label' && typeof samplePoint[k] === 'number'
    );
    const xKey = samplePoint.timestamp ? 'timestamp' : samplePoint.time ? 'time' : samplePoint.label ? 'label' : Object.keys(samplePoint)[0];

    const colors = ['#818cf8', '#34d399', '#fb923c', '#f472b6', '#60a5fa'];

    return (
        <div className="chart-widget-container">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data}>
                    <defs>
                        {numericKeys.map((key, i) => (
                            <linearGradient key={key} id={`grad-${key}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={colors[i % colors.length]} stopOpacity={0.3} />
                                <stop offset="95%" stopColor={colors[i % colors.length]} stopOpacity={0} />
                            </linearGradient>
                        ))}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                    <XAxis
                        dataKey={xKey}
                        stroke="var(--text-tertiary)"
                        fontSize={11}
                        tickFormatter={(val) => {
                            if (typeof val === 'number' && val > 1e9) {
                                return new Date(val * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                            }
                            return String(val).slice(-8);
                        }}
                    />
                    <YAxis stroke="var(--text-tertiary)" fontSize={11} />
                    <Tooltip
                        contentStyle={{
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border-default)',
                            borderRadius: '8px',
                            color: 'var(--text-primary)',
                        }}
                    />
                    {numericKeys.slice(0, 3).map((key, i) => (
                        <Area
                            key={key}
                            type="monotone"
                            dataKey={key}
                            stroke={colors[i % colors.length]}
                            fill={`url(#grad-${key})`}
                            strokeWidth={2}
                        />
                    ))}
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
};

export default ChartWidget;
