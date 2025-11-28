// Configuration file for EmoLearn Dashboard

// Application Configuration
const CONFIG = {
    // API Endpoints (replace with your backend URLs)
    API: {
        BASE_URL: 'http://localhost:3000/api',
        ENDPOINTS: {
            LOGIN: '/auth/login',
            STUDENTS: '/students',
            EMOTIONS: '/emotions',
            ANALYTICS: '/analytics',
            NOTIFICATIONS: '/notifications'
        }
    },

    // WebSocket Configuration
    WEBSOCKET: {
        URL: 'ws://localhost:3001',
        RECONNECT_INTERVAL: 5000,
        MAX_RECONNECT_ATTEMPTS: 10
    },

    // Camera Settings
    CAMERA: {
        VIDEO_CONSTRAINTS: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 }
        },
        EMOTION_DETECTION_INTERVAL: 2000, // milliseconds
        CONFIDENCE_THRESHOLD: 60 // minimum confidence percentage
    },

    // Emotion Detection Settings
    EMOTIONS: {
        SUPPORTED: ['happy', 'focused', 'confused', 'sad', 'angry', 'neutral', 'surprised'],
        COLORS: {
            happy: '#4CAF50',
            focused: '#2196F3',
            confused: '#FF9800',
            sad: '#9C27B0',
            angry: '#F44336',
            neutral: '#607D8B',
            surprised: '#00BCD4'
        },
        ENGAGEMENT_WEIGHTS: {
            focused: 0.4,
            happy: 0.3,
            neutral: 0.2,
            confused: -0.1,
            distracted: -0.3,
            angry: -0.2
        }
    },

    // Dashboard Settings
    DASHBOARD: {
        UPDATE_INTERVAL: 5000, // milliseconds
        CHART_UPDATE_INTERVAL: 10000,
        MAX_CHART_DATA_POINTS: 20,
        NOTIFICATION_DURATION: 5000,
        AUTO_REFRESH: true
    },

    // Meeting Platform Integration
    PLATFORMS: {
        ZOOM: {
            SDK_KEY: 'your-zoom-sdk-key',
            SDK_SECRET: 'your-zoom-sdk-secret',
            MEETING_NUMBER: '',
            ROLE: 0 // 0 for participant, 1 for host
        },
        TEAMS: {
            CLIENT_ID: 'your-teams-client-id',
            REDIRECT_URI: 'your-redirect-uri'
        },
        MEET: {
            API_KEY: 'your-google-meet-api-key'
        }
    },

    // Analytics Configuration
    ANALYTICS: {
        ENGAGEMENT_THRESHOLDS: {
            HIGH: 80,
            MEDIUM: 60,
            LOW: 40
        },
        ALERT_THRESHOLDS: {
            CONFUSED_PERCENTAGE: 30,
            DISTRACTED_PERCENTAGE: 20,
            LOW_ENGAGEMENT: 50
        },
        REPORT_INTERVALS: {
            REAL_TIME: 5000,
            SUMMARY: 300000, // 5 minutes
            DETAILED: 900000  // 15 minutes
        }
    },

    // Performance Settings
    PERFORMANCE: {
        MAX_METRICS_HISTORY: 100,
        MEMORY_CHECK_INTERVAL: 60000,
        FPS_TARGET: 30,
        ENABLE_PERFORMANCE_MONITORING: true
    },

    // UI Settings
    UI: {
        ANIMATION_DURATION: 300,
        THEME: 'light', // 'light' or 'dark'
        LANGUAGE: 'en',
        KEYBOARD_SHORTCUTS: {
            REFRESH: 'ctrl+r',
            GENERATE_REPORT: 'ctrl+g',
            TOGGLE_FULLSCREEN: 'f11'
        }
    },

    // Security Settings
    SECURITY: {
        SESSION_TIMEOUT: 3600000, // 1 hour in milliseconds
        ENABLE_ENCRYPTION: true,
        MAX_LOGIN_ATTEMPTS: 3,
        LOCKOUT_DURATION: 300000 // 5 minutes
    },

    // Development Settings
    DEV: {
        DEBUG_MODE: true,
        MOCK_DATA: true,
        LOG_LEVEL: 'info', // 'debug', 'info', 'warn', 'error'
        ENABLE_CONSOLE_LOGS: true
    }
};

// Mock Data for Development
const MOCK_DATA = {
    STUDENTS: [
        { id: 1, name: 'Alice Johnson', status: 'focused', engagement: 92 },
        { id: 2, name: 'Bob Smith', status: 'confused', engagement: 67 },
        { id: 3, name: 'Carol Davis', status: 'focused', engagement: 88 },
        { id: 4, name: 'David Wilson', status: 'distracted', engagement: 45 },
        { id: 5, name: 'Eva Brown', status: 'focused', engagement: 91 },
        { id: 6, name: 'Frank Miller', status: 'confused', engagement: 72 },
        { id: 7, name: 'Grace Lee', status: 'focused', engagement: 85 },
        { id: 8, name: 'Henry Clark', status: 'neutral', engagement: 78 }
    ],

    EMOTION_HISTORY: {
        labels: ['5 min ago', '4 min ago', '3 min ago', '2 min ago', '1 min ago', 'Now'],
        datasets: [
            {
                label: 'Focused',
                data: [75, 78, 82, 85, 88, 85],
                color: '#2196F3'
            },
            {
                label: 'Confused',
                data: [15, 18, 12, 10, 8, 12],
                color: '#FF9800'
            },
            {
                label: 'Distracted',
                data: [10, 8, 6, 5, 4, 3],
                color: '#F44336'
            }
        ]
    },

    SAMPLE_EMOTIONS: {
        happy: { min: 20, max: 60 },
        focused: { min: 40, max: 80 },
        confused: { min: 10, max: 40 },
        sad: { min: 5, max: 25 },
        angry: { min: 2, max: 20 },
        neutral: { min: 15, max: 40 },
        surprised: { min: 5, max: 25 }
    }
};

// Utility Functions for Configuration
const ConfigUtils = {
    // Get API endpoint URL
    getApiUrl: (endpoint) => {
        return CONFIG.API.BASE_URL + CONFIG.API.ENDPOINTS[endpoint];
    },

    // Get emotion color
    getEmotionColor: (emotion) => {
        return CONFIG.EMOTIONS.COLORS[emotion] || '#607D8B';
    },

    // Check if emotion is supported
    isSupportedEmotion: (emotion) => {
        return CONFIG.EMOTIONS.SUPPORTED.includes(emotion.toLowerCase());
    },

    // Get engagement level based on score
    getEngagementLevel: (score) => {
        if (score >= CONFIG.ANALYTICS.ENGAGEMENT_THRESHOLDS.HIGH) return 'high';
        if (score >= CONFIG.ANALYTICS.ENGAGEMENT_THRESHOLDS.MEDIUM) return 'medium';
        return 'low';
    },

    // Check if alert should be triggered
    shouldTriggerAlert: (type, value) => {
        const thresholds = CONFIG.ANALYTICS.ALERT_THRESHOLDS;
        switch (type) {
            case 'confused':
                return value >= thresholds.CONFUSED_PERCENTAGE;
            case 'distracted':
                return value >= thresholds.DISTRACTED_PERCENTAGE;
            case 'engagement':
                return value <= thresholds.LOW_ENGAGEMENT;
            default:
                return false;
        }
    },

    // Get camera constraints
    getCameraConstraints: () => {
        return {
            video: CONFIG.CAMERA.VIDEO_CONSTRAINTS,
            audio: false
        };
    },

    // Validate configuration
    validateConfig: () => {
        const errors = [];
        
        // Check required API configuration
        if (!CONFIG.API.BASE_URL) {
            errors.push('API base URL is not configured');
        }

        // Check emotion configuration
        if (CONFIG.EMOTIONS.SUPPORTED.length === 0) {
            errors.push('No supported emotions configured');
        }

        // Check thresholds
        const thresholds = CONFIG.ANALYTICS.ENGAGEMENT_THRESHOLDS;
        if (thresholds.LOW >= thresholds.MEDIUM || thresholds.MEDIUM >= thresholds.HIGH) {
            errors.push('Engagement thresholds are not properly ordered');
        }

        return errors;
    }
};

// Export configuration for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CONFIG, MOCK_DATA, ConfigUtils };
} else {
    // Browser environment
    window.CONFIG = CONFIG;
    window.MOCK_DATA = MOCK_DATA;
    window.ConfigUtils = ConfigUtils;
}

// Initialize configuration validation in development mode
if (CONFIG.DEV.DEBUG_MODE) {
    const validationErrors = ConfigUtils.validateConfig();
    if (validationErrors.length > 0) {
        console.warn('Configuration validation errors:', validationErrors);
    } else {
        console.log('Configuration validated successfully');
    }
}