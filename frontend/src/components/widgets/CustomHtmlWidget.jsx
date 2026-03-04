import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Terminal, FolderOpen, RefreshCw, Shield, Database, Globe } from 'lucide-react';

const QUICK_ACTIONS = [
    { icon: <Terminal size={18} />, label: 'Terminal', path: '/terminal', color: '#818cf8' },
    { icon: <FolderOpen size={18} />, label: 'File Manager', path: '/files', color: '#34d399' },
    { icon: <Database size={18} />, label: 'Databases', path: '/databases', color: '#fb923c' },
    { icon: <Globe size={18} />, label: 'Domains', path: '/domains', color: '#60a5fa' },
    { icon: <Shield size={18} />, label: 'Security', path: '/security', color: '#f472b6' },
    { icon: <RefreshCw size={18} />, label: 'Backups', path: '/backups', color: '#a78bfa' },
];

const CustomHtmlWidget = ({ widget, config }) => {
    const navigate = useNavigate();

    // Custom widget rendering based on widget ID
    if (widget.id === 'quick-actions') {
        return (
            <div className="quick-actions-grid">
                {QUICK_ACTIONS.map(action => (
                    <button
                        key={action.label}
                        className="quick-action-item"
                        onClick={() => navigate(action.path)}
                    >
                        <span className="quick-action-icon" style={{ color: action.color }}>
                            {action.icon}
                        </span>
                        <span className="quick-action-label">{action.label}</span>
                    </button>
                ))}
            </div>
        );
    }

    // Generic fallback
    return (
        <div className="custom-widget-placeholder">
            <p>Custom widget: {widget.name}</p>
        </div>
    );
};

export default CustomHtmlWidget;
