import React, { useState } from 'react';
import { X, Save } from 'lucide-react';

const WidgetConfigModal = ({ widget, config, onSave, onClose }) => {
    const [formData, setFormData] = useState({ ...config });

    function handleSave() {
        onSave(widget.id, formData);
        onClose();
    }

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>Configure: {widget.name}</h2>
                    <button className="modal-close" onClick={onClose}>&times;</button>
                </div>
                <div className="modal-body">
                    <div className="form-group">
                        <label>Refresh Interval (seconds)</label>
                        <input
                            type="number"
                            min="5"
                            max="300"
                            value={formData.refresh_interval || 30}
                            onChange={e => setFormData(prev => ({ ...prev, refresh_interval: parseInt(e.target.value) || 30 }))}
                        />
                    </div>

                    {(widget.type === 'table' || widget.type === 'status-list') && (
                        <div className="form-group">
                            <label>Max Items</label>
                            <input
                                type="number"
                                min="1"
                                max="50"
                                value={formData.max_items || 6}
                                onChange={e => setFormData(prev => ({ ...prev, max_items: parseInt(e.target.value) || 6 }))}
                            />
                        </div>
                    )}

                    {widget.type === 'chart' && (
                        <div className="form-group">
                            <label>Time Range</label>
                            <select
                                value={formData.range || '1h'}
                                onChange={e => setFormData(prev => ({ ...prev, range: e.target.value }))}
                            >
                                <option value="15m">15 Minutes</option>
                                <option value="1h">1 Hour</option>
                                <option value="6h">6 Hours</option>
                                <option value="24h">24 Hours</option>
                            </select>
                        </div>
                    )}
                </div>
                <div className="modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave}>
                        <Save size={14} /> Save
                    </button>
                </div>
            </div>
        </div>
    );
};

export default WidgetConfigModal;
