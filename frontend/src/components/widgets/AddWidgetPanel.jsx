import React from 'react';
import { Plus, X } from 'lucide-react';

const AddWidgetPanel = ({ availableWidgets, currentLayout, onAdd, onClose }) => {
    // Filter out widgets already in the layout
    const currentIds = new Set(currentLayout.map(item => item.widget_id));
    const addable = availableWidgets.filter(w => !currentIds.has(w.id));

    return (
        <div className="add-widget-panel">
            <div className="add-widget-header">
                <h3>Add Widget</h3>
                <button className="btn-icon-sm" onClick={onClose}><X size={16} /></button>
            </div>
            <div className="add-widget-list">
                {addable.length === 0 ? (
                    <p className="add-widget-empty">All available widgets are already on your dashboard.</p>
                ) : (
                    addable.map(widget => (
                        <div key={widget.id} className="add-widget-item">
                            <div className="add-widget-info">
                                <span className="add-widget-icon">{widget.icon || '📦'}</span>
                                <div>
                                    <span className="add-widget-name">{widget.name}</span>
                                    <span className="add-widget-desc">{widget.description}</span>
                                </div>
                            </div>
                            <button
                                className="btn btn-sm btn-primary"
                                onClick={() => onAdd(widget)}
                            >
                                <Plus size={14} /> Add
                            </button>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default AddWidgetPanel;
