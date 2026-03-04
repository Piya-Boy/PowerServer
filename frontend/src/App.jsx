import React, { Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ResourceTierProvider } from './contexts/ResourceTierContext';
import { ToastContainer } from './components/Toast';
import DashboardLayout from './layouts/DashboardLayout';
import LoadingSpinner from './components/LoadingSpinner';

// Lazy-loaded pages for code splitting
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const Login = React.lazy(() => import('./pages/Login'));
const Register = React.lazy(() => import('./pages/Register'));
const Setup = React.lazy(() => import('./pages/Setup'));
const Applications = React.lazy(() => import('./pages/Applications'));
const ApplicationDetail = React.lazy(() => import('./pages/ApplicationDetail'));
const Docker = React.lazy(() => import('./pages/Docker'));
const Databases = React.lazy(() => import('./pages/Databases'));
const Domains = React.lazy(() => import('./pages/Domains'));
const Monitoring = React.lazy(() => import('./pages/Monitoring'));
const Backups = React.lazy(() => import('./pages/Backups'));
const Terminal = React.lazy(() => import('./pages/Terminal'));
const Settings = React.lazy(() => import('./pages/Settings'));
const FileManager = React.lazy(() => import('./pages/FileManager'));
const FTPServer = React.lazy(() => import('./pages/FTPServer'));
// Firewall is now part of Security page
const Git = React.lazy(() => import('./pages/Git'));
const CronJobs = React.lazy(() => import('./pages/CronJobs'));
const Security = React.lazy(() => import('./pages/Security'));
const Templates = React.lazy(() => import('./pages/Templates'));
const WorkflowBuilder = React.lazy(() => import('./pages/WorkflowBuilder'));
const Servers = React.lazy(() => import('./pages/Servers'));
const ServerDetail = React.lazy(() => import('./pages/ServerDetail'));
const Downloads = React.lazy(() => import('./pages/Downloads'));
const WordPress = React.lazy(() => import('./pages/WordPress'));
const WordPressDetail = React.lazy(() => import('./pages/WordPressDetail'));
const WordPressProjects = React.lazy(() => import('./pages/WordPressProjects'));
const WordPressProject = React.lazy(() => import('./pages/WordPressProject'));
const SSLCertificates = React.lazy(() => import('./pages/SSLCertificates'));
const Email = React.lazy(() => import('./pages/Email'));
const Performance = React.lazy(() => import('./pages/Performance'));
const Marketplace = React.lazy(() => import('./pages/Marketplace'));
const PluginManager = React.lazy(() => import('./pages/PluginManager'));

// Page title mapping
const PAGE_TITLES = {
    '/': 'Dashboard',
    '/login': 'Login',
    '/register': 'Register',
    '/setup': 'Setup',
    '/apps': 'Applications',
    '/wordpress': 'WordPress Sites',
    '/wordpress/projects': 'WordPress Projects',
    '/templates': 'Templates',
    '/workflow': 'Workflow Builder',
    '/domains': 'Domains',
    '/databases': 'Databases',
    '/ssl': 'SSL Certificates',
    '/docker': 'Docker',
    '/servers': 'Servers',
    '/downloads': 'Downloads',
    '/git': 'Git Repositories',
    '/files': 'File Manager',
    '/ftp': 'FTP Server',
    '/email': 'Email Server',
    '/monitoring': 'Monitoring',
    '/backups': 'Backups',
    '/cron': 'Cron Jobs',
    '/security': 'Security',
    '/terminal': 'Terminal',
    '/performance': 'Performance',
    '/settings': 'Settings',
    '/marketplace': 'Marketplace',
    '/plugins': 'Plugins',
};

function PageTitleUpdater() {
    const location = useLocation();

    useEffect(() => {
        const path = location.pathname;
        let title = PAGE_TITLES[path];

        // Handle dynamic routes
        if (!title) {
            if (path.startsWith('/apps/')) title = 'Application Details';
            else if (path.startsWith('/servers/')) title = 'Server Details';
            else if (path.startsWith('/wordpress/projects/')) title = 'WordPress Pipeline';
            else if (path.startsWith('/wordpress/')) title = 'WordPress Site';
            else title = 'ServerKit';
        }

        document.title = title ? `${title} | ServerKit` : 'ServerKit';
    }, [location]);

    return null;
}

function PrivateRoute({ children }) {
    const { isAuthenticated, loading, needsSetup } = useAuth();

    if (loading) {
        return <div className="loading">Loading...</div>;
    }

    // If setup is needed, redirect to setup
    if (needsSetup) {
        return <Navigate to="/setup" />;
    }

    return isAuthenticated ? children : <Navigate to="/login" />;
}

function PublicRoute({ children }) {
    const { isAuthenticated, loading, needsSetup } = useAuth();

    if (loading) {
        return <div className="loading">Loading...</div>;
    }

    // If setup is needed, redirect to setup
    if (needsSetup) {
        return <Navigate to="/setup" />;
    }

    return isAuthenticated ? <Navigate to="/" /> : children;
}

function SetupRoute({ children }) {
    const { loading, needsSetup, isAuthenticated } = useAuth();

    if (loading) {
        return <div className="loading">Loading...</div>;
    }

    // If setup is not needed, redirect appropriately
    if (!needsSetup) {
        return isAuthenticated ? <Navigate to="/" /> : <Navigate to="/login" />;
    }

    return children;
}

function AppRoutes() {
    const { registrationEnabled } = useAuth();

    return (
        <Suspense fallback={<LoadingSpinner />}>
            <Routes>
                <Route path="/setup" element={
                    <SetupRoute>
                        <Setup />
                    </SetupRoute>
                } />
                <Route path="/login" element={
                    <PublicRoute>
                        <Login />
                    </PublicRoute>
                } />
                {registrationEnabled && (
                    <Route path="/register" element={
                        <PublicRoute>
                            <Register />
                        </PublicRoute>
                    } />
                )}
                <Route path="/" element={
                    <PrivateRoute>
                        <DashboardLayout />
                    </PrivateRoute>
                }>
                    <Route index element={<Dashboard />} />
                    <Route path="apps" element={<Applications />} />
                    <Route path="apps/:id" element={<ApplicationDetail />} />
                    <Route path="wordpress" element={<WordPress />} />
                    <Route path="wordpress/projects" element={<WordPressProjects />} />
                    <Route path="wordpress/projects/:id" element={<WordPressProject />} />
                    <Route path="wordpress/:id" element={<WordPressDetail />} />
                    <Route path="templates" element={<Templates />} />
                    <Route path="workflow" element={<WorkflowBuilder />} />
                    <Route path="domains" element={<Domains />} />
                    <Route path="databases" element={<Databases />} />
                    <Route path="ssl" element={<SSLCertificates />} />
                    <Route path="docker" element={<Docker />} />
                    <Route path="servers" element={<Servers />} />
                    <Route path="servers/:id" element={<ServerDetail />} />
                    <Route path="servers/:id/docker" element={<ServerDetail />} />
                    <Route path="downloads" element={<Downloads />} />
                    <Route path="firewall" element={<Navigate to="/security" replace />} />
                    <Route path="git" element={<Git />} />
                    <Route path="files" element={<FileManager />} />
                    <Route path="ftp" element={<FTPServer />} />
                    <Route path="email" element={<Email />} />
                    <Route path="monitoring" element={<Monitoring />} />
                    <Route path="backups" element={<Backups />} />
                    <Route path="cron" element={<CronJobs />} />
                    <Route path="security" element={<Security />} />
                    <Route path="terminal" element={<Terminal />} />
                    <Route path="performance" element={<Performance />} />
                    <Route path="settings" element={<Settings />} />
                    <Route path="marketplace" element={<Marketplace />} />
                    <Route path="plugins" element={<PluginManager />} />
                </Route>
            </Routes>
        </Suspense>
    );
}

function App() {
    return (
        <Router>
            <PageTitleUpdater />
            <ThemeProvider>
                <AuthProvider>
                    <ResourceTierProvider>
                        <ToastProvider>
                            <AppRoutes />
                            <ToastContainer />
                        </ToastProvider>
                    </ResourceTierProvider>
                </AuthProvider>
            </ThemeProvider>
        </Router>
    );
}

export default App;
