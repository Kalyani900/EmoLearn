class StudentDashboard {
    constructor(user) {
        this.currentUser = user;
        this.videoElement = document.getElementById('studentVideo');
        this.canvas = document.createElement('canvas');
        this.socket = null;
        this.detectionInterval = null;
    }

    initialize() {
        console.log('StudentDashboard Initializing...');
        this.canvas.width = 224;
        this.canvas.height = 224;
        this.connectSocket();
        this.startCamera();
        this.setupEventListeners();
    }

    setupEventListeners() {
        if (!document.querySelector('.confused-btn')) return;
        document.querySelector('.confused-btn').addEventListener('click', () => this.signalConfusion());
        document.querySelector('.history-btn').addEventListener('click', () => this.showMyHistory());
        document.getElementById('closeStudentHistoryBtn').addEventListener('click', () => this.closeMyHistory());
        document.querySelector('#pollModal .yes').addEventListener('click', () => this.submitVote('yes'));
        document.querySelector('#pollModal .no').addEventListener('click', () => this.submitVote('no'));
    }

    async startCamera() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            this.videoElement.srcObject = stream;
            await this.videoElement.play();
            console.log("Camera started and playing.");
            document.getElementById('currentEmotion').innerText = 'Detecting...';
            this.startRealEmotionDetection();
        } catch (error) {
            console.error('Error accessing webcam:', error);
            document.getElementById('currentEmotion').innerText = 'Camera Error!';
            alert('Could not access your webcam. Please check permissions.');
        }
    }

    startRealEmotionDetection() {
        if (this.detectionInterval) return;
        const runDetection = async () => {
            const emotionDisplay = document.getElementById('currentEmotion');
            if (!emotionDisplay || this.videoElement.paused || this.videoElement.ended) return;
            const ctx = this.canvas.getContext('2d');
            ctx.drawImage(this.videoElement, 0, 0, this.canvas.width, this.canvas.height);
            const dataUrl = this.canvas.toDataURL('image/jpeg', 0.7);
            try {
                const response = await fetch('http://127.0.0.1:5000/predict-emotion', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ image: dataUrl, user: this.currentUser.email })
                });
                if (response.ok) {
                    const result = await response.json();
                    const confidence = Math.round(result.confidence);
                    emotionDisplay.innerText = `Emotion: ${result.emotion} (${confidence}% confident)`;
                } else {
                    emotionDisplay.innerText = `Server Error: ${response.status}`;
                }
            } catch (err) {
                emotionDisplay.innerText = `Connection Error`;
            }
        };
        this.detectionInterval = setInterval(runDetection, 3000);
    }

    disconnect() {
        if (this.socket) this.socket.disconnect();
        if (this.detectionInterval) clearInterval(this.detectionInterval);
        const stream = this.videoElement.srcObject;
        if (stream) stream.getTracks().forEach(track => track.stop());
    }
    
    connectSocket() {
        this.socket = io("http://127.0.0.1:5000");
        this.socket.on('connect', () => console.log('Student connected!'));
        this.socket.on('receive_poll', (data) => this.showPoll(data));
    }

    signalConfusion() {
        if (this.socket && this.socket.connected) {
            this.socket.emit('student_confused', { id: this.currentUser.email, name: this.currentUser.name });
            const btn = document.querySelector('.confused-btn');
            btn.textContent = 'Signal Sent!';
            btn.disabled = true;
            setTimeout(() => {
                btn.textContent = "Raise Hand / I'm Confused";
                btn.disabled = false;
            }, 10000);
        }
    }
    
    showPoll(pollData) {
        document.getElementById('pollQuestion').textContent = pollData.question;
        document.getElementById('pollModal').classList.remove('hidden');
    }

    submitVote(vote) {
        if (this.socket && this.socket.connected) {
            this.socket.emit('student_sends_vote', { vote: vote, user: this.currentUser });
            document.getElementById('pollModal').classList.add('hidden');
        }
    }

    async showMyHistory() {
        const modal = document.getElementById('studentHistoryModal');
        const modalBody = document.getElementById('studentHistoryBody');
        modalBody.innerHTML = `<h3>Loading...</h3>`;
        modal.classList.remove('hidden');
        try {
            const response = await fetch(`http://127.0.0.1:5000/student-history/${this.currentUser.email}`);
            const history = await response.json();
            let historyHtml = `<h3>Your Recent Emotion History</h3>`;
            if (history.length > 0) {
                historyHtml += '<ul>';
                history.forEach(item => {
                    historyHtml += `<li><strong>${item.emotion}</strong> at ${new Date(item.timestamp + 'Z').toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</li>`;
                });
                historyHtml += '</ul>';
            } else {
                historyHtml += '<p>No recent history found.</p>';
            }
            modalBody.innerHTML = historyHtml;
        } catch (error) {
            modalBody.innerHTML = '<h3>Could not load history.</h3>';
        }
    }
    
    closeMyHistory() {
        document.getElementById('studentHistoryModal').classList.add('hidden');
    }
}