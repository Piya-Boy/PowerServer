import React from 'react';
import StatWidget from './StatWidget';
import ChartWidget from './ChartWidget';
import TableWidget from './TableWidget';
import StatusListWidget from './StatusListWidget';
import CustomHtmlWidget from './CustomHtmlWidget';
import { AlertTriangle } from 'lucide-react';

/**
 * WidgetRenderer dispatches rendering to the correct widget type component.
 */
const WidgetRenderer = ({ widget, config = {}, onConfigure, onRemove, editMode = false }) => {
    const mergedConfig = { ...widget.default_config, ...config };

    const renderWidget = () => {
        switch (widget.type) {
            case 'stat':
                return <StatWidget widget={widget} config={mergedConfig} />;
            case 'chart':
                return <ChartWidget widget={widget} config={mergedConfig} />;
            case 'table':
                return <TableWidget widget={widget} config={mergedConfig} />;
            case 'status-list':
                return <StatusListWidget widget={widget} config={mergedConfig} />;
            case 'custom-html':
                return <CustomHtmlWidget widget={widget} config={mergedConfig} />;
            default:
                return (
                    <div className="widget-unsupported">
                        <AlertTriangle size={20} />
                        <span>Unsupported widget type: {widget.type}</span>
                    </div>
                );
        }
    };

    return (
        <div className={`dashboard-widget widget-${widget.type} ${editMode ? 'edit-mode' : ''}`}>
            <div className="widget-header">
                <span className="widget-title">
                    {widget.icon && <span className="widget-icon">{widget.icon}</span>}
                    {widget.name}
                </span>
                {editMode && (
                    <div className="widget-actions">
                        {onConfigure && (
                            <button className="btn-icon-sm" onClick={() => onConfigure(widget)} title="Configure">
                                ⚙️
                            </button>
                        )}
                        {onRemove && (
                            <button className="btn-icon-sm danger" onClick={() => onRemove(widget.id)} title="Remove">
                                ✕
                            </button>
                        )}
                    </div>
                )}
            </div>
            <div className="widget-body">
                {renderWidget()}
            </div>
        </div>
    );
};

export default WidgetRenderer;
