import React from 'react';
import '../styles/LoadingSpinner.css';

const LoadingSpinner = ({ message = 'Loading...' }) => {
    return (
        <div className="loading-spinner-container">
            <div className="loading-spinner-wrapper">
                <div className="loading-spinner-ring">
                    <div className="spinner-arc"></div>
                </div>
                <div className="loading-spinner-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                    </svg>
                </div>
            </div>
            <p className="loading-spinner-text">{message}</p>
        </div>
    );
};

export default LoadingSpinner;
