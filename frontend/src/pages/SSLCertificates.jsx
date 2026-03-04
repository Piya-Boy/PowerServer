import React, { useState, useEffect } from 'react';
import {
    ShieldCheck, ShieldOff, RefreshCw, Plus, Trash2,
    Lock, Clock, Globe, CheckCircle, AlertTriangle,
    Settings, Download, Upload, Shield, Bell, BellOff,
    ChevronDown, ChevronUp, FileKey
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../contexts/ToastContext';

const CERT_TYPE_LABELS = {
    letsencrypt: "Let's Encrypt",
    wildcard: 'Wildcard',
    san: 'SAN',
    custom: 'Custom',
};

const CERT_TYPE_CLASSES = {
    letsencrypt: 'badge-letsencrypt',
    wildcard: 'badge-wildcard',
    san: 'badge-san',
    custom: 'badge-custom',
};

const SSLCertificates = () => {
    const toast = useToast();
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [renewingDomain, setRenewingDomain] = useState(null);

    // Expiry data
    const [expiryData, setExpiryData] = useState([]);

    // Modal states
    const [showObtainModal, setShowObtainModal] = useState(false);
    const [showUploadModal, setShowUploadModal] = useState(false);

    // Monitoring panel
    const [showMonitoring, setShowMonitoring] = useState(false);
    const [monitoringConfig, setMonitoringConfig] = useState(null);
    const [monitoringLoading, setMonitoringLoading] = useState(false);

    // Obtain form states
    const [domains, setDomains] = useState('');
    const [email, setEmail] = useState('');
    const [useNginx, setUseNginx] = useState(true);
    const [webrootPath, setWebrootPath] = useState('');
    const [certType, setCertType] = useState('standard');
    const [dnsProvider, setDnsProvider] = useState('');

    // Upload form states
    const [uploadDomain, setUploadDomain] = useState('');
    const [uploadCert, setUploadCert] = useState('');
    const [uploadKey, setUploadKey] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    async function loadData() {
        try {
            setLoading(true);
            const [statusData, expiryResult] = await Promise.allSettled([
                api.getSSLStatus(),
                api.getCertificateExpiry(),
            ]);
            if (statusData.status === 'fulfilled') setStatus(statusData.value);
            if (expiryResult.status === 'fulfilled') setExpiryData(expiryResult.value?.certificates || []);
        } catch (err) {
            console.error('Failed to load SSL status:', err);
        } finally {
            setLoading(false);
        }
    }

    async function handleObtainCertificate(e) {
        e.preventDefault();
        const domainList = domains.split(',').map(d => d.trim()).filter(Boolean);
        if (domainList.length === 0 || !email) return;

        try {
            setActionLoading(true);
            const data = {
                domains: domainList,
                email,
                use_nginx: useNginx,
                cert_type: certType,
            };
            if (certType === 'wildcard' && dnsProvider) {
                data.dns_provider = dnsProvider;
            }
            if (!useNginx && webrootPath) {
                data.webroot_path = webrootPath;
            }
            const result = await api.obtainCertificate(data);
            if (result.success) {
                toast.success('Certificate obtained successfully');
                setShowObtainModal(false);
                setDomains('');
                setEmail('');
                setCertType('standard');
                setDnsProvider('');
                loadData();
            } else {
                toast.error(result.error || 'Failed to obtain certificate');
            }
        } catch (err) {
            toast.error(err.message || 'Failed to obtain certificate');
        } finally {
            setActionLoading(false);
        }
    }

    async function handleUploadCertificate(e) {
        e.preventDefault();
        if (!uploadDomain || !uploadCert || !uploadKey) return;

        try {
            setActionLoading(true);
            const result = await api.uploadCertificate({
                domain: uploadDomain,
                certificate: uploadCert,
                private_key: uploadKey,
            });
            if (result.success) {
                toast.success(result.message || 'Certificate uploaded successfully');
                setShowUploadModal(false);
                setUploadDomain('');
                setUploadCert('');
                setUploadKey('');
                loadData();
            } else {
                toast.error(result.error || 'Failed to upload certificate');
            }
        } catch (err) {
            toast.error(err.message || 'Failed to upload certificate');
        } finally {
            setActionLoading(false);
        }
    }

    async function handleRenewCertificate(domain) {
        try {
            setRenewingDomain(domain);
            const result = await api.renewCertificate(domain);
            if (result.success) {
                toast.success(`Certificate for ${domain} renewed`);
                loadData();
            } else {
                toast.error(result.error || 'Renewal failed');
            }
        } catch (err) {
            toast.error(err.message || 'Renewal failed');
        } finally {
            setRenewingDomain(null);
        }
    }

    async function handleRenewAll() {
        try {
            setActionLoading(true);
            const result = await api.renewAllCertificates();
            if (result.success) {
                toast.success('All certificates renewed');
                loadData();
            } else {
                toast.error(result.error || 'Renewal failed');
            }
        } catch (err) {
            toast.error(err.message || 'Renewal failed');
        } finally {
            setActionLoading(false);
        }
    }

    async function handleRevokeCertificate(domain) {
        if (!confirm(`Revoke and delete the certificate for ${domain}? This cannot be undone.`)) return;

        try {
            setActionLoading(true);
            const result = await api.revokeCertificate(domain);
            if (result.success) {
                toast.success(`Certificate for ${domain} revoked`);
                loadData();
            } else {
                toast.error(result.error || 'Revocation failed');
            }
        } catch (err) {
            toast.error(err.message || 'Revocation failed');
        } finally {
            setActionLoading(false);
        }
    }

    async function handleSetupAutoRenewal() {
        try {
            setActionLoading(true);
            const result = await api.setupAutoRenewal();
            if (result.success) {
                toast.success(result.message || 'Auto-renewal configured');
            } else {
                toast.error(result.error || 'Failed to setup auto-renewal');
            }
        } catch (err) {
            toast.error(err.message || 'Failed to setup auto-renewal');
        } finally {
            setActionLoading(false);
        }
    }

    async function handleInstallCertbot() {
        try {
            setActionLoading(true);
            toast.info('Installing Certbot... This may take a moment.');
            const result = await api.installCertbot();
            if (result.success) {
                toast.success('Certbot installed successfully');
                loadData();
            } else {
                toast.error(result.error || 'Failed to install Certbot');
            }
        } catch (err) {
            toast.error(err.message || 'Failed to install Certbot');
        } finally {
            setActionLoading(false);
        }
    }

    async function loadMonitoringConfig() {
        try {
            setMonitoringLoading(true);
            const data = await api.getSSLMonitoring();
            setMonitoringConfig(data?.config || { warning_days: 30, critical_days: 7, notifications_enabled: true });
        } catch (err) {
            console.error('Failed to load monitoring config:', err);
        } finally {
            setMonitoringLoading(false);
        }
    }

    async function handleSaveMonitoring() {
        if (!monitoringConfig) return;
        try {
            setMonitoringLoading(true);
            const result = await api.updateSSLMonitoring(monitoringConfig);
            if (result.success) {
                toast.success('Monitoring settings saved');
            } else {
                toast.error(result.error || 'Failed to save monitoring settings');
            }
        } catch (err) {
            toast.error(err.message || 'Failed to save monitoring settings');
        } finally {
            setMonitoringLoading(false);
        }
    }

    function toggleMonitoring() {
        if (!showMonitoring) {
            loadMonitoringConfig();
        }
        setShowMonitoring(!showMonitoring);
    }

    function getExpiryForDomain(certName) {
        return expiryData.find(e => e.domain === certName);
    }

    function getExpiryBarWidth(days) {
        if (days === null || days === undefined) return 0;
        // Max 90 days = 100%
        return Math.min(100, Math.max(0, (days / 90) * 100));
    }

    function getExpiryBarClass(status) {
        if (status === 'expired') return 'ssl-expiry-bar-expired';
        if (status === 'critical') return 'ssl-expiry-bar-critical';
        if (status === 'warning') return 'ssl-expiry-bar-warning';
        return 'ssl-expiry-bar-valid';
    }

    if (loading) {
        return (
            <div className="ssl-page">
                <header className="top-bar">
                    <div>
                        <h1>SSL Certificates</h1>
                        <p className="subtitle">Manage SSL certificates and monitoring</p>
                    </div>
                </header>
                <div className="ssl-status-bar">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="ssl-status-item">
                            <div className="skeleton-box" style={{ width: 48, height: 48, borderRadius: 12 }} />
                            <div>
                                <div className="skeleton-box" style={{ width: 80, height: 14, marginBottom: 6 }} />
                                <div className="skeleton-box" style={{ width: 50, height: 12 }} />
                            </div>
                        </div>
                    ))}
                </div>
                <div className="ssl-cert-list">
                    {[1, 2].map(i => (
                        <div key={i} className="ssl-cert-item">
                            <div className="skeleton-box" style={{ width: 40, height: 40, borderRadius: 10 }} />
                            <div style={{ flex: 1 }}>
                                <div className="skeleton-box" style={{ width: 200, height: 14, marginBottom: 8 }} />
                                <div className="skeleton-box" style={{ width: 300, height: 12 }} />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    const certificates = status?.certificates || [];
    const expiringSoon = status?.expiring_soon || [];
    const certbotInstalled = status?.certbot_installed ?? false;

    return (
        <div className="ssl-page">
            <header className="top-bar">
                <div>
                    <h1>SSL Certificates</h1>
                    <p className="subtitle">Manage SSL certificates and monitoring</p>
                </div>
                <div className="top-bar-actions">
                    <button
                        className="btn btn-secondary"
                        onClick={handleSetupAutoRenewal}
                        disabled={actionLoading || !certbotInstalled}
                        title="Configure automatic renewal via systemd or cron"
                    >
                        <Settings size={16} />
                        Auto-Renew
                    </button>
                    {certificates.length > 0 && (
                        <button
                            className="btn btn-secondary"
                            onClick={handleRenewAll}
                            disabled={actionLoading}
                        >
                            <RefreshCw size={16} />
                            Renew All
                        </button>
                    )}
                    <button className="btn btn-secondary" onClick={loadData}>
                        <RefreshCw size={16} />
                        Refresh
                    </button>
                    <button
                        className="btn btn-secondary"
                        onClick={() => setShowUploadModal(true)}
                    >
                        <Upload size={16} />
                        Upload
                    </button>
                    <button
                        className="btn btn-primary"
                        onClick={() => setShowObtainModal(true)}
                        disabled={!certbotInstalled}
                    >
                        <Plus size={16} />
                        New Certificate
                    </button>
                </div>
            </header>

            {/* Status Cards */}
            <div className="ssl-status-bar">
                <div className="ssl-status-item">
                    <div className={`ssl-status-icon ${certbotInstalled ? 'active' : 'inactive'}`}>
                        {certbotInstalled ? <ShieldCheck size={24} /> : <ShieldOff size={24} />}
                    </div>
                    <div className="ssl-status-info">
                        <h4>Certbot</h4>
                        <span>{certbotInstalled ? 'Installed' : 'Not Installed'}</span>
                    </div>
                    {!certbotInstalled && (
                        <button
                            className="btn btn-primary btn-sm"
                            onClick={handleInstallCertbot}
                            disabled={actionLoading}
                            style={{ marginLeft: 'auto' }}
                        >
                            <Download size={14} />
                            Install
                        </button>
                    )}
                </div>
                <div className="ssl-status-item">
                    <div className="ssl-status-icon active">
                        <Lock size={24} />
                    </div>
                    <div className="ssl-status-info">
                        <h4>Certificates</h4>
                        <span>{status?.total_certificates || 0} active</span>
                    </div>
                </div>
                <div className="ssl-status-item">
                    <div className={`ssl-status-icon ${expiringSoon.length > 0 ? 'warning' : 'active'}`}>
                        {expiringSoon.length > 0 ? <AlertTriangle size={24} /> : <CheckCircle size={24} />}
                    </div>
                    <div className="ssl-status-info">
                        <h4>Expiring Soon</h4>
                        <span>
                            {expiringSoon.length > 0
                                ? `${expiringSoon.length} certificate${expiringSoon.length > 1 ? 's' : ''}`
                                : 'All healthy'
                            }
                        </span>
                    </div>
                </div>
            </div>

            {/* Monitoring Settings Panel */}
            <div className="ssl-monitoring-panel">
                <button
                    className="ssl-monitoring-toggle"
                    onClick={toggleMonitoring}
                >
                    <div className="ssl-monitoring-toggle-left">
                        <Bell size={18} />
                        <span>Expiry Monitoring & Notifications</span>
                    </div>
                    {showMonitoring ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {showMonitoring && monitoringConfig && (
                    <div className="ssl-monitoring-content">
                        <div className="ssl-monitoring-row">
                            <div className="form-group">
                                <label>Warning Threshold (days)</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="365"
                                    value={monitoringConfig.warning_days}
                                    onChange={e => setMonitoringConfig({
                                        ...monitoringConfig,
                                        warning_days: parseInt(e.target.value) || 30
                                    })}
                                />
                                <p className="hint">Alert when certificate expires within this many days</p>
                            </div>
                            <div className="form-group">
                                <label>Critical Threshold (days)</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="365"
                                    value={monitoringConfig.critical_days}
                                    onChange={e => setMonitoringConfig({
                                        ...monitoringConfig,
                                        critical_days: parseInt(e.target.value) || 7
                                    })}
                                />
                                <p className="hint">Critical alert when certificate expires within this many days</p>
                            </div>
                        </div>
                        <div className="ssl-monitoring-actions">
                            <label className="checkbox-label">
                                <input
                                    type="checkbox"
                                    checked={monitoringConfig.notifications_enabled}
                                    onChange={e => setMonitoringConfig({
                                        ...monitoringConfig,
                                        notifications_enabled: e.target.checked
                                    })}
                                />
                                {monitoringConfig.notifications_enabled
                                    ? <><Bell size={14} /> Notifications enabled</>
                                    : <><BellOff size={14} /> Notifications disabled</>
                                }
                            </label>
                            <button
                                className="btn btn-primary btn-sm"
                                onClick={handleSaveMonitoring}
                                disabled={monitoringLoading}
                            >
                                {monitoringLoading ? 'Saving...' : 'Save Settings'}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Certificates List */}
            {certificates.length === 0 ? (
                <div className="empty-state">
                    <Lock size={48} />
                    <h3>No SSL certificates</h3>
                    <p>Obtain a Let's Encrypt certificate or upload your own to secure your domains.</p>
                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                        {certbotInstalled ? (
                            <button className="btn btn-primary" onClick={() => setShowObtainModal(true)}>
                                <Plus size={16} />
                                New Certificate
                            </button>
                        ) : (
                            <button className="btn btn-primary" onClick={handleInstallCertbot} disabled={actionLoading}>
                                <Download size={16} />
                                Install Certbot First
                            </button>
                        )}
                        <button className="btn btn-secondary" onClick={() => setShowUploadModal(true)}>
                            <Upload size={16} />
                            Upload Certificate
                        </button>
                    </div>
                </div>
            ) : (
                <div className="ssl-cert-list">
                    {certificates.map((cert, index) => {
                        const expiry = getExpiryForDomain(cert.name);
                        const daysRemaining = expiry?.days_remaining;
                        const expiryStatus = expiry?.status || 'unknown';

                        return (
                            <div key={index} className="ssl-cert-item">
                                <div className="ssl-cert-item-info">
                                    <div className={`ssl-cert-item-icon ${cert.expiry_valid ? '' : 'expiring'}`}>
                                        <ShieldCheck size={20} />
                                    </div>
                                    <div className="ssl-cert-item-details">
                                        <div className="ssl-cert-item-title-row">
                                            <h3>{cert.name}</h3>
                                            <span className={`ssl-cert-type-badge ${CERT_TYPE_CLASSES[cert.cert_type] || 'badge-letsencrypt'}`}>
                                                {CERT_TYPE_LABELS[cert.cert_type] || cert.cert_type}
                                            </span>
                                        </div>
                                        <div className="ssl-cert-item-meta">
                                            <span>
                                                <Globe size={12} />
                                                {cert.domains?.join(', ') || cert.name}
                                            </span>
                                            {cert.expiry && (
                                                <span className={cert.expiry_valid ? 'valid' : 'expiring'}>
                                                    <Clock size={12} />
                                                    Expires: {cert.expiry}
                                                </span>
                                            )}
                                        </div>
                                        {/* Expiry Progress Bar */}
                                        {daysRemaining !== null && daysRemaining !== undefined && (
                                            <div className="ssl-expiry-bar-container">
                                                <div className="ssl-expiry-bar-track">
                                                    <div
                                                        className={`ssl-expiry-bar-fill ${getExpiryBarClass(expiryStatus)}`}
                                                        style={{ width: `${getExpiryBarWidth(daysRemaining)}%` }}
                                                    />
                                                </div>
                                                <span className={`ssl-expiry-bar-label ${getExpiryBarClass(expiryStatus)}`}>
                                                    {daysRemaining <= 0
                                                        ? 'Expired'
                                                        : `${daysRemaining} day${daysRemaining !== 1 ? 's' : ''} remaining`
                                                    }
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="ssl-cert-item-status">
                                    {cert.expiry_valid ? (
                                        <span className="status-badge status-active">
                                            <CheckCircle size={14} />
                                            Valid
                                        </span>
                                    ) : (
                                        <span className="status-badge status-warning">
                                            <AlertTriangle size={14} />
                                            Expiring
                                        </span>
                                    )}
                                </div>
                                <div className="ssl-cert-item-actions">
                                    {cert.cert_type !== 'custom' && (
                                        <button
                                            className="btn btn-secondary btn-sm"
                                            onClick={() => handleRenewCertificate(cert.name)}
                                            disabled={renewingDomain === cert.name || actionLoading}
                                        >
                                            <RefreshCw size={14} className={renewingDomain === cert.name ? 'spin' : ''} />
                                            {renewingDomain === cert.name ? 'Renewing...' : 'Renew'}
                                        </button>
                                    )}
                                    <button
                                        className="btn btn-secondary btn-sm"
                                        onClick={() => handleRevokeCertificate(cert.name)}
                                        disabled={actionLoading}
                                    >
                                        <Trash2 size={14} />
                                        {cert.cert_type === 'custom' ? 'Delete' : 'Revoke'}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Expiring Soon Warning */}
            {expiringSoon.length > 0 && (
                <div className="ssl-warning-banner">
                    <AlertTriangle size={18} />
                    <div>
                        <strong>Certificates expiring soon:</strong>{' '}
                        {expiringSoon.join(', ')}
                    </div>
                    <button
                        className="btn btn-primary btn-sm"
                        onClick={handleRenewAll}
                        disabled={actionLoading}
                    >
                        <RefreshCw size={14} />
                        Renew All
                    </button>
                </div>
            )}

            {/* Obtain Certificate Modal */}
            {showObtainModal && (
                <div className="modal-overlay" onClick={() => setShowObtainModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Obtain SSL Certificate</h2>
                            <button className="modal-close" onClick={() => setShowObtainModal(false)}>×</button>
                        </div>
                        <form onSubmit={handleObtainCertificate}>
                            <div className="ssl-info-box">
                                <ShieldCheck size={32} />
                                <div>
                                    <h4>Free SSL from Let's Encrypt</h4>
                                    <p>Obtain a free, automatically-renewed SSL certificate for your domains.</p>
                                </div>
                            </div>

                            {/* Certificate Type Selector */}
                            <div className="form-group">
                                <label>Certificate Type</label>
                                <div className="ssl-cert-type-selector">
                                    {[
                                        { value: 'standard', label: 'Standard', desc: 'Single or multiple specific domains' },
                                        { value: 'wildcard', label: 'Wildcard', desc: 'All subdomains (*.example.com)' },
                                        { value: 'san', label: 'SAN / Multi-Domain', desc: 'Multiple different domains in one cert' },
                                    ].map(opt => (
                                        <label
                                            key={opt.value}
                                            className={`ssl-cert-type-option ${certType === opt.value ? 'selected' : ''}`}
                                        >
                                            <input
                                                type="radio"
                                                name="certType"
                                                value={opt.value}
                                                checked={certType === opt.value}
                                                onChange={() => setCertType(opt.value)}
                                            />
                                            <div>
                                                <strong>{opt.label}</strong>
                                                <span>{opt.desc}</span>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* DNS Provider for Wildcard */}
                            {certType === 'wildcard' && (
                                <div className="form-group">
                                    <label>DNS Provider</label>
                                    <select
                                        value={dnsProvider}
                                        onChange={e => setDnsProvider(e.target.value)}
                                    >
                                        <option value="">Manual DNS (add TXT records yourself)</option>
                                        <option value="cloudflare">Cloudflare (automatic)</option>
                                        <option value="route53">AWS Route 53 (automatic)</option>
                                    </select>
                                    <p className="hint">
                                        {dnsProvider
                                            ? 'DNS credentials must be pre-configured on the server'
                                            : 'You will need to manually add DNS TXT records for verification'
                                        }
                                    </p>
                                </div>
                            )}

                            <div className="form-group">
                                <label>Domains</label>
                                <input
                                    type="text"
                                    placeholder={certType === 'wildcard'
                                        ? '*.example.com, example.com'
                                        : 'example.com, www.example.com'
                                    }
                                    value={domains}
                                    onChange={e => setDomains(e.target.value)}
                                    required
                                />
                                <p className="hint">Comma-separated list of domains</p>
                            </div>
                            <div className="form-group">
                                <label>Email Address</label>
                                <input
                                    type="email"
                                    placeholder="admin@example.com"
                                    value={email}
                                    onChange={e => setEmail(e.target.value)}
                                    required
                                />
                                <p className="hint">For certificate expiration notifications</p>
                            </div>

                            {certType !== 'wildcard' && (
                                <>
                                    <div className="form-group">
                                        <label className="checkbox-label">
                                            <input
                                                type="checkbox"
                                                checked={useNginx}
                                                onChange={e => setUseNginx(e.target.checked)}
                                            />
                                            Use Nginx plugin (recommended)
                                        </label>
                                    </div>
                                    {!useNginx && (
                                        <div className="form-group">
                                            <label>Webroot Path</label>
                                            <input
                                                type="text"
                                                placeholder="/var/www/html"
                                                value={webrootPath}
                                                onChange={e => setWebrootPath(e.target.value)}
                                                required={!useNginx}
                                            />
                                            <p className="hint">Document root for HTTP validation</p>
                                        </div>
                                    )}
                                </>
                            )}

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setShowObtainModal(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={actionLoading}
                                >
                                    {actionLoading ? 'Obtaining...' : 'Obtain Certificate'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Upload Certificate Modal */}
            {showUploadModal && (
                <div className="modal-overlay" onClick={() => setShowUploadModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Upload SSL Certificate</h2>
                            <button className="modal-close" onClick={() => setShowUploadModal(false)}>×</button>
                        </div>
                        <form onSubmit={handleUploadCertificate}>
                            <div className="ssl-info-box">
                                <FileKey size={32} />
                                <div>
                                    <h4>Custom SSL Certificate</h4>
                                    <p>Upload your own certificate and private key in PEM format.</p>
                                </div>
                            </div>
                            <div className="form-group">
                                <label>Domain</label>
                                <input
                                    type="text"
                                    placeholder="example.com"
                                    value={uploadDomain}
                                    onChange={e => setUploadDomain(e.target.value)}
                                    required
                                />
                                <p className="hint">The primary domain for this certificate</p>
                            </div>
                            <div className="form-group">
                                <label>Certificate (PEM)</label>
                                <textarea
                                    className="ssl-upload-textarea"
                                    placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                                    value={uploadCert}
                                    onChange={e => setUploadCert(e.target.value)}
                                    required
                                    rows={6}
                                />
                                <p className="hint">Paste the full certificate chain (fullchain.pem)</p>
                            </div>
                            <div className="form-group">
                                <label>Private Key (PEM)</label>
                                <textarea
                                    className="ssl-upload-textarea"
                                    placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                                    value={uploadKey}
                                    onChange={e => setUploadKey(e.target.value)}
                                    required
                                    rows={6}
                                />
                                <p className="hint">Paste the private key (privkey.pem)</p>
                            </div>
                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setShowUploadModal(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={actionLoading}
                                >
                                    {actionLoading ? 'Uploading...' : 'Upload Certificate'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SSLCertificates;
