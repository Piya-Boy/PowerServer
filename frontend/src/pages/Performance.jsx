import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import '../styles/Performance.css';

const Performance = () => {
    const toast = useToast();
    const [activeTab, setActiveTab] = useState('cache');
    const [loading, setLoading] = useState(true);
    const [cacheStats, setCacheStats] = useState(null);
    const [jobStatus, setJobStatus] = useState(null);
    const [activeJobs, setActiveJobs] = useState(null);
    const [scheduledJobs, setScheduledJobs] = useState(null);
    const [clearing, setClearing] = useState(false);

    useEffect(() => {
        loadData();
    }, [activeTab]);

    const loadData = async () => {
        setLoading(true);
        try {
            if (activeTab === 'cache') {
                const stats = await api.getCacheStats();
                setCacheStats(stats);
            } else if (activeTab === 'jobs') {
                const [status, active, scheduled] = await Promise.all([
                    api.getJobStatus(),
                    api.getActiveJobs(),
                    api.getScheduledJobs(),
                ]);
                setJobStatus(status);
                setActiveJobs(active);
                setScheduledJobs(scheduled);
            }
        } catch (err) {
            // Silently handle - stats may not be available
            console.warn('Performance data load error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleClearCache = async () => {
        setClearing(true);
        try {
            const result = await api.clearCache();
            toast.success(result.message || 'Cache cleared');
            loadData();
        } catch (err) {
            toast.error(err.message || 'Failed to clear cache');
        } finally {
            setClearing(false);
        }
    };

    const renderCacheTab = () => {
        if (loading) return <div className="loading">Loading cache stats...</div>;

        const stats = cacheStats || {};
        const hitRate = stats.hit_rate || 0;

        return (
            <div className="perf-section">
                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-icon cache-backend">
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                                <ellipse cx="12" cy="5" rx="9" ry="3" />
                                <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                            </svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-label">Backend</span>
                            <span className="stat-value">{stats.backend || 'N/A'}</span>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon cache-hits">
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                                <polyline points="22 4 12 14.01 9 11.01" />
                            </svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-label">Hit Rate</span>
                            <span className="stat-value">{hitRate}%</span>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon cache-total">
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                            </svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-label">Total Requests</span>
                            <span className="stat-value">{stats.total_requests || 0}</span>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon cache-keys">
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="3" y="3" width="7" height="7" />
                                <rect x="14" y="3" width="7" height="7" />
                                <rect x="14" y="14" width="7" height="7" />
                                <rect x="3" y="14" width="7" height="7" />
                            </svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-label">Cached Keys</span>
                            <span className="stat-value">{stats.keys ?? stats.redis_keys ?? 0}</span>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <h3>Cache Details</h3>
                        <button
                            className="btn btn-danger btn-sm"
                            onClick={handleClearCache}
                            disabled={clearing}
                        >
                            {clearing ? 'Clearing...' : 'Clear All Cache'}
                        </button>
                    </div>
                    <div className="card-body">
                        <table className="table">
                            <tbody>
                                <tr>
                                    <td className="text-muted">Status</td>
                                    <td>
                                        <span className={`badge ${stats.enabled ? 'badge-success' : 'badge-secondary'}`}>
                                            {stats.enabled ? 'Enabled' : 'Disabled'}
                                        </span>
                                    </td>
                                </tr>
                                <tr>
                                    <td className="text-muted">Backend Type</td>
                                    <td>
                                        <span className={`badge ${stats.backend === 'redis' ? 'badge-info' : 'badge-warning'}`}>
                                            {stats.backend === 'redis' ? 'Redis' : 'In-Memory'}
                                        </span>
                                    </td>
                                </tr>
                                <tr>
                                    <td className="text-muted">Cache Hits</td>
                                    <td>{stats.hits || 0}</td>
                                </tr>
                                <tr>
                                    <td className="text-muted">Cache Misses</td>
                                    <td>{stats.misses || 0}</td>
                                </tr>
                                {stats.redis_memory && (
                                    <tr>
                                        <td className="text-muted">Redis Memory</td>
                                        <td>{stats.redis_memory}</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>

                        {/* Hit rate progress bar */}
                        <div className="perf-meter">
                            <div className="perf-meter-label">
                                <span>Hit Rate</span>
                                <span>{hitRate}%</span>
                            </div>
                            <div className="perf-meter-bar">
                                <div
                                    className={`perf-meter-fill ${hitRate >= 80 ? 'good' : hitRate >= 50 ? 'fair' : 'poor'}`}
                                    style={{ width: `${hitRate}%` }}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderJobsTab = () => {
        if (loading) return <div className="loading">Loading job status...</div>;

        const status = jobStatus || {};
        const active = activeJobs || {};
        const scheduled = scheduledJobs || {};

        return (
            <div className="perf-section">
                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-icon job-status">
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                            </svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-label">Queue Backend</span>
                            <span className="stat-value">
                                {status.available ? 'Celery' : status.fallback || 'Threading'}
                            </span>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon job-workers">
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                <circle cx="9" cy="7" r="4" />
                                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                            </svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-label">Workers</span>
                            <span className="stat-value">{status.worker_count || 0}</span>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon job-active">
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                            </svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-label">Active Tasks</span>
                            <span className="stat-value">{status.total_active || 0}</span>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon job-scheduled">
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                            </svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-label">Scheduled</span>
                            <span className="stat-value">{status.total_scheduled || 0}</span>
                        </div>
                    </div>
                </div>

                {/* Workers */}
                {status.workers && status.workers.length > 0 && (
                    <div className="card">
                        <div className="card-header">
                            <h3>Workers</h3>
                        </div>
                        <div className="card-body">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Active</th>
                                        <th>Scheduled</th>
                                        <th>PID</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {status.workers.map((worker, i) => (
                                        <tr key={i}>
                                            <td>{worker.name}</td>
                                            <td>{worker.active_tasks}</td>
                                            <td>{worker.scheduled_tasks}</td>
                                            <td><code>{worker.pid}</code></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Active Tasks */}
                <div className="card">
                    <div className="card-header">
                        <h3>Active Tasks</h3>
                        <button className="btn btn-secondary btn-sm" onClick={loadData}>
                            Refresh
                        </button>
                    </div>
                    <div className="card-body">
                        {active.tasks && active.tasks.length > 0 ? (
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Task</th>
                                        <th>Worker</th>
                                        <th>ID</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {active.tasks.map((task, i) => (
                                        <tr key={i}>
                                            <td>{task.name}</td>
                                            <td>{task.worker}</td>
                                            <td><code className="text-xs">{task.id?.substring(0, 12)}</code></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="empty-state-inline">
                                <span className="text-muted">No active tasks</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Scheduled Tasks */}
                <div className="card">
                    <div className="card-header">
                        <h3>Periodic Schedule</h3>
                    </div>
                    <div className="card-body">
                        {scheduled.schedules && scheduled.schedules.length > 0 ? (
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Task</th>
                                        <th>Schedule</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {scheduled.schedules.map((s, i) => (
                                        <tr key={i}>
                                            <td>{s.name}</td>
                                            <td><code>{s.task}</code></td>
                                            <td>{s.schedule}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : scheduled.fallback_tasks ? (
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Interval</th>
                                        <th>Method</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {scheduled.fallback_tasks.map((t, i) => (
                                        <tr key={i}>
                                            <td>{t.name}</td>
                                            <td>{t.interval}</td>
                                            <td>
                                                <span className="badge badge-warning">{t.method}</span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="empty-state-inline">
                                <span className="text-muted">No scheduled tasks</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Not available message */}
                {!status.available && (
                    <div className="perf-info-banner">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="16" x2="12" y2="12" />
                            <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                        <div>
                            <strong>Celery not available</strong>
                            <p>Background tasks are running via Python threading. Install Redis and Celery for a dedicated job queue with better reliability and monitoring.</p>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="page performance-page">
            <div className="page-header">
                <div>
                    <h1>Performance</h1>
                    <p className="page-subtitle">Cache, background jobs, and system performance</p>
                </div>
                <div className="page-actions">
                    <button className="btn btn-secondary" onClick={loadData}>
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="23 4 23 10 17 10" />
                            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                        </svg>
                        Refresh
                    </button>
                </div>
            </div>

            <div className="tabs">
                <button
                    className={`tab ${activeTab === 'cache' ? 'active' : ''}`}
                    onClick={() => setActiveTab('cache')}
                >
                    Cache
                </button>
                <button
                    className={`tab ${activeTab === 'jobs' ? 'active' : ''}`}
                    onClick={() => setActiveTab('jobs')}
                >
                    Background Jobs
                </button>
            </div>

            {activeTab === 'cache' && renderCacheTab()}
            {activeTab === 'jobs' && renderJobsTab()}
        </div>
    );
};

export default Performance;
