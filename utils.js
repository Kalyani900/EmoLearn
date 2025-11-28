// Utility functions for EmoLearn Dashboard

// Notification System
const NotificationSystem = {
    show: function(title, message, type = 'info', duration = 5000) {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 20px;
            border-radius: 10px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
            z-index: 10000;
            font-weight: 600;
            max-width: 300px;
            transform: translateX(400px);
            transition: transform 0.3s ease;
        `;
        
        const colors = {
            info: '#5352ed',
            warning: '#ffa502',
            error: '#ff4757',
            success: '#2ed573'
        };
        
        notification.style.backgroundColor = colors[type] || colors.info;
        notification.style.color = 'white';
        
        notification.innerHTML = `
            <div style="font-size: 1.1rem; margin-bottom: 5px;">${title}</div>
            <div style="font-size: 0.9rem; opacity: 0.9;">${message}</div>
        `;
        
        document.body.appendChild(notification);
        
        // Animate in
        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 100);
        
        // Remove after duration
        setTimeout(() => {
            notification.style.transform = 'translateX(400px)';
            setTimeout(() => {
                if (document.body.contains(notification)) {
                    document.body.removeChild(notification);
                }
            }, 300);
        }, duration);
    }
};

// Performance Monitoring
const PerformanceMonitor = {
    metrics: {
        emotionDetectionLatency: [],
        uiUpdateTime: [],
        memoryUsage: []
    },

    startTimer: function(operation) {
        return performance.now();
    },

    endTimer: function(operation, startTime) {
        const endTime = performance.now();
        const duration = endTime - startTime;
        
        if (this.metrics[operation]) {
            this.metrics[operation].push(duration);
            
            // Keep only last 100 measurements
            if (this.metrics[operation].length > 100) {
                this.metrics[operation].shift();
            }
        }
        
        return duration;
    },

    getAverageTime: function(operation) {
        const times = this.metrics[operation];
        if (!times || times.length === 0) return 0;
        
        const sum = times.reduce((a, b) => a + b, 0);
        return sum / times.length;
    },

    checkMemoryUsage: function() {
        if (performance.memory) {
            const memInfo = {
                used: Math.round(performance.memory.usedJSHeapSize / 1048576), // MB
                total: Math.round(performance.memory.totalJSHeapSize / 1048576), // MB
                limit: Math.round(performance.memory.jsHeapSizeLimit / 1048576) // MB
            };
            
            this.metrics.memoryUsage.push(memInfo);
            
            // Keep only last 100 measurements
            if (this.metrics.memoryUsage.length > 100) {
                this.metrics.memoryUsage.shift();
            }
            
            return memInfo;
        }
        return null;
    }
};

// Data Processing Utilities
const DataUtils = {
    // Generate random emotion data for simulation
    generateRandomEmotions: function() {
        const emotions = {};
        Object.keys(CONFIG.EMOTIONS.COLORS).forEach(emotion => {
            const range = MOCK_DATA.SAMPLE_EMOTIONS[emotion] || { min: 10, max: 40 };
            emotions[emotion] = Math.floor(Math.random() * (range.max - range.min + 1)) + range.min;
        });
        return emotions;
    },

    // Calculate engagement score based on emotions
    calculateEngagement: function(emotions) {
        let score = 50; // base score
        
        Object.keys(CONFIG.EMOTIONS.ENGAGEMENT_WEIGHTS).forEach(emotion => {
            if (emotions[emotion]) {
                const weight = CONFIG.EMOTIONS.ENGAGEMENT_WEIGHTS[emotion];
                score += emotions[emotion] * weight;
            }
        });
        
        return Math.max(0, Math.min(100, Math.round(score)));
    },

    // Determine dominant emotion
    getDominantEmotion: function(emotions) {
        let maxEmotion = 'neutral';
        let maxValue = 0;
        
        Object.keys(emotions).forEach(emotion => {
            if (emotions[emotion] > maxValue) {
                maxValue = emotions[emotion];
                maxEmotion = emotion;
            }
        });
        
        return maxEmotion;
    },

    // Determine student status based on emotions and engagement
    determineStatus: function(emotions, engagement) {
        const dominant = this.getDominantEmotion(emotions);
        
        if (dominant === 'focused' && engagement > 80) {
            return 'focused';
        } else if (dominant === 'confused' || engagement < 60) {
            return 'confused';
        } else if (engagement < 50) {
            return 'distracted';
        } else {
            return 'focused';
        }
    },

    // Format time duration
    formatDuration: function(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        
        if (hours > 0) {
            return `${hours}h ${minutes % 60}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${seconds % 60}s`;
        } else {
            return `${seconds}s`;
        }
    },

    // Validate emotion data
    validateEmotionData: function(data) {
        const errors = [];
        
        if (!data || typeof data !== 'object') {
            errors.push('Invalid emotion data format');
            return errors;
        }
        
        // Check if all required emotions are present
        CONFIG.EMOTIONS.SUPPORTED.forEach(emotion => {
            if (typeof data[emotion] !== 'number') {
                errors.push(`Missing or invalid ${emotion} value`);
            } else if (data[emotion] < 0 || data[emotion] > 100) {
                errors.push(`${emotion} value out of range (0-100)`);
            }
        });
        
        return errors;
    }
};

// WebSocket Manager
const WebSocketManager = {
    socket: null,
    reconnectAttempts: 0,
    maxReconnectAttempts: CONFIG.WEBSOCKET.MAX_RECONNECT_ATTEMPTS,
    reconnectInterval: CONFIG.WEBSOCKET.RECONNECT_INTERVAL,
    isConnected: false,
    listeners: {},

    connect: function() {
        try {
            this.socket = new WebSocket(CONFIG.WEBSOCKET.URL);
            
            this.socket.onopen = () => {
                console.log('WebSocket connected');
                this.isConnected = true;
                this.reconnectAttempts = 0;
                NotificationSystem.show('Connected', 'Real-time connection established', 'success');
            };
            
            this.socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleMessage(data);
                } catch (error) {
                    console.error('Error parsing WebSocket message:', error);
                }
            };
            
            this.socket.onclose = () => {
                console.log('WebSocket disconnected');
                this.isConnected = false;
                this.attemptReconnect();
            };
            
            this.socket.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.isConnected = false;
            };
            
        } catch (error) {
            console.error('Error connecting to WebSocket:', error);
            this.attemptReconnect();
        }
    },

    disconnect: function() {
        if (this.socket) {
            this.socket.close();
            this.socket = null;
            this.isConnected = false;
        }
    },

    send: function(data) {
        if (this.isConnected && this.socket) {
            this.socket.send(JSON.stringify(data));
        } else {
            console.warn('WebSocket not connected, message not sent:', data);
        }
    },

    attemptReconnect: function() {
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            console.log(`Attempting to reconnect... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
            
            setTimeout(() => {
                this.connect();
            }, this.reconnectInterval);
        } else {
            console.error('Max reconnection attempts reached');
            NotificationSystem.show('Connection Failed', 'Unable to establish real-time connection', 'error');
        }
    },

    handleMessage: function(data) {
        const { type, payload } = data;
        
        if (this.listeners[type]) {
            this.listeners[type].forEach(callback => {
                try {
                    callback(payload);
                } catch (error) {
                    console.error(`Error in WebSocket listener for ${type}:`, error);
                }
            });
        }
    },

    on: function(type, callback) {
        if (!this.listeners[type]) {
            this.listeners[type] = [];
        }
        this.listeners[type].push(callback);
    },

    off: function(type, callback) {
        if (this.listeners[type]) {
            this.listeners[type] = this.listeners[type].filter(cb => cb !== callback);
        }
    }
};

// Local Storage Manager
const StorageManager = {
    // Save data to localStorage
    save: function(key, data) {
        try {
            localStorage.setItem(`emolearn_${key}`, JSON.stringify(data));
        } catch (error) {
            console.error('Error saving to localStorage:', error);
        }
    },

    // Load data from localStorage
    load: function(key, defaultValue = null) {
        try {
            const item = localStorage.getItem(`emolearn_${key}`);
            return item ? JSON.parse(item) : defaultValue;
        } catch (error) {
            console.error('Error loading from localStorage:', error);
            return defaultValue;
        }
    },

    // Remove data from localStorage
    remove: function(key) {
        try {
            localStorage.removeItem(`emolearn_${key}`);
        } catch (error) {
            console.error('Error removing from localStorage:', error);
        }
    },

    // Clear all EmoLearn data
    clear: function() {
        try {
            Object.keys(localStorage).forEach(key => {
                if (key.startsWith('emolearn_')) {
                    localStorage.removeItem(key);
                }
            });
        } catch (error) {
            console.error('Error clearing localStorage:', error);
        }
    }
};

// Animation Utilities
const AnimationUtils = {
    // Fade in element
    fadeIn: function(element, duration = 300) {
        element.style.opacity = '0';
        element.style.display = 'block';
        
        let start = null;
        function animate(timestamp) {
            if (!start) start = timestamp;
            const progress = (timestamp - start) / duration;
            
            element.style.opacity = Math.min(progress, 1);
            
            if (progress < 1) {
                requestAnimationFrame(animate);
            }
        }
        
        requestAnimationFrame(animate);
    },

    // Fade out element
    fadeOut: function(element, duration = 300) {
        let start = null;
        const initialOpacity = parseFloat(element.style.opacity) || 1;
        
        function animate(timestamp) {
            if (!start) start = timestamp;
            const progress = (timestamp - start) / duration;
            
            element.style.opacity = initialOpacity * (1 - Math.min(progress, 1));
            
            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                element.style.display = 'none';
            }
        }
        
        requestAnimationFrame(animate);
    },

    // Slide in from right
    slideInRight: function(element, duration = 300) {
        element.style.transform = 'translateX(100%)';
        element.style.display = 'block';
        
        let start = null;
        function animate(timestamp) {
            if (!start) start = timestamp;
            const progress = (timestamp - start) / duration;
            
            const translateX = 100 * (1 - Math.min(progress, 1));
            element.style.transform = `translateX(${translateX}%)`;
            
            if (progress < 1) {
                requestAnimationFrame(animate);
            }
        }
        
        requestAnimationFrame(animate);
    },

    // Bounce animation
    bounce: function(element, duration = 600) {
        const keyframes = [
            { transform: 'translateY(0)', offset: 0 },
            { transform: 'translateY(-20px)', offset: 0.5 },
            { transform: 'translateY(0)', offset: 1 }
        ];
        
        element.animate(keyframes, {
            duration: duration,
            easing: 'ease-in-out'
        });
    }
};

// DOM Utilities
const DOMUtils = {
    // Get element by ID with error handling
    getElementById: function(id) {
        const element = document.getElementById(id);
        if (!element && CONFIG.DEV.DEBUG_MODE) {
            console.warn(`Element with ID '${id}' not found`);
        }
        return element;
    },

    // Create element with attributes and content
    createElement: function(tag, attributes = {}, content = '') {
        const element = document.createElement(tag);
        
        Object.keys(attributes).forEach(attr => {
            if (attr === 'className') {
                element.className = attributes[attr];
            } else if (attr === 'style' && typeof attributes[attr] === 'object') {
                Object.assign(element.style, attributes[attr]);
            } else {
                element.setAttribute(attr, attributes[attr]);
            }
        });
        
        if (content) {
            element.innerHTML = content;
        }
        
        return element;
    },

    // Add event listener with automatic cleanup
    addEventListener: function(element, event, handler, options = {}) {
        element.addEventListener(event, handler, options);
        
        // Return cleanup function
        return () => {
            element.removeEventListener(event, handler, options);
        };
    },

    // Toggle class on element
    toggleClass: function(element, className) {
        if (element.classList.contains(className)) {
            element.classList.remove(className);
            return false;
        } else {
            element.classList.add(className);
            return true;
        }
    }
};

// Math Utilities
const MathUtils = {
    // Clamp value between min and max
    clamp: function(value, min, max) {
        return Math.min(Math.max(value, min), max);
    },

    // Linear interpolation
    lerp: function(start, end, factor) {
        return start + (end - start) * factor;
    },

    // Map value from one range to another
    map: function(value, inMin, inMax, outMin, outMax) {
        return (value - inMin) * (outMax - outMin) / (inMax - inMin) + outMin;
    },

    // Calculate average of array
    average: function(array) {
        if (array.length === 0) return 0;
        return array.reduce((sum, val) => sum + val, 0) / array.length;
    },

    // Calculate standard deviation
    standardDeviation: function(array) {
        const avg = this.average(array);
        const squareDiffs = array.map(value => Math.pow(value - avg, 2));
        return Math.sqrt(this.average(squareDiffs));
    }
};

// Export utilities
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        NotificationSystem,
        PerformanceMonitor,
        DataUtils,
        WebSocketManager,
        StorageManager,
        AnimationUtils,
        DOMUtils,
        MathUtils
    };
} else {
    // Browser environment
    window.NotificationSystem = NotificationSystem;
    window.PerformanceMonitor = PerformanceMonitor;
    window.DataUtils = DataUtils;
    window.WebSocketManager = WebSocketManager;
    window.StorageManager = StorageManager;
    window.AnimationUtils = AnimationUtils;
    window.DOMUtils = DOMUtils;
    window.MathUtils = MathUtils;
}