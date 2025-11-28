class TeacherDashboard {
    constructor(user) {
        this.currentUser = user;
        this.studentsData = [];
        this.socket = null;
        this.chartInstance = null;
    }

    initialize() {
        console.log('Initializing teacher dashboard...');
        this.fetchRealTimeData();
        this.connectSocket();
        this.initializeChart();
        this.setupEventListeners();
    }

    setupEventListeners() {
        if (!document.querySelector('.poll-button')) return;
        document.querySelector('.poll-button:nth-of-type(1)').addEventListener('click', () => this.sendPoll('Are you following along?'));
        document.querySelector('.poll-button:nth-of-type(2)').addEventListener('click', () => this.sendPoll('Is the pace okay?'));
    }

    connectSocket() {
        this.socket = io("http://127.0.0.1:5000");
        this.socket.on('connect', () => console.log('Teacher connected to real-time server!'));
        this.socket.on('student_update', () => {
            this.fetchRealTimeData();
            this.updateClassChart();
        });
        this.socket.on('show_confused_status', (data) => {
            const studentCard = document.getElementById(`student-card-${data.id}`);
            if (studentCard) {
                studentCard.classList.add('needs-help');
                setTimeout(() => studentCard.classList.remove('needs-help'), 10000);
            }
        });
        this.socket.on('poll_results_update', (data) => this.updatePollResults(data));
    }
    
    disconnect() {
        if (this.socket) this.socket.disconnect();
    }

    async fetchRealTimeData() {
        try {
            const response = await fetch('http://127.0.0.1:5000/all-students');
            const data = await response.json();
            this.studentsData = data || [];
            this.updateClassStats();
            this.updateStudentList();
            if (typeof updateTeachingTips === 'function') {
                updateTeachingTips(this.generateClassRecommendations());
            }
        } catch (error) {
            console.error('Error fetching student data:', error);
        }
    }
    
    sendPoll(question) {
        if (this.socket && this.socket.connected) {
            this.socket.emit('teacher_sends_poll', { question: question });
        }
    }

    updatePollResults(results) {
        const resultsContainer = document.getElementById('pollResults');
        if (!resultsContainer) return;
        const totalVotes = results.yes + results.no;
        const yesPercentage = totalVotes === 0 ? 0 : Math.round((results.yes / totalVotes) * 100);
        const noPercentage = totalVotes === 0 ? 0 : Math.round((results.no / totalVotes) * 100);
        resultsContainer.innerHTML = `<h4>${results.question}</h4><div class="poll-result-bar"><div class="yes-bar" style="width: ${yesPercentage}%">${yesPercentage > 10 ? yesPercentage + '% Yes' : ''}</div><div class="no-bar" style="width: ${noPercentage}%">${noPercentage > 10 ? noPercentage + '% No' : ''}</div></div><p>${totalVotes} student(s) have voted.</p>`;
    }
    
    // This is the new, corrected updateStudentList function for teacher.js
updateStudentList() {
    const listContainer = document.getElementById('studentList');
    if (!listContainer) return;

    // --- NEW: Remember which students have their hand raised before the refresh ---
    const raisedHandStudentIds = new Set();
    document.querySelectorAll('.student-card.needs-help').forEach(card => {
        const studentId = card.id.replace('student-card-', '');
        if (studentId) {
            raisedHandStudentIds.add(studentId);
        }
    });
    // --- End of new code ---

    if (this.studentsData.length === 0) {
        listContainer.innerHTML = '<p>No students have connected yet.</p>';
        return;
    }

    listContainer.innerHTML = ''; // This line used to clear the alert
    
    this.studentsData.forEach(student => {
        const card = document.createElement('div');
        card.id = `student-card-${student.id}`;
        card.className = `student-card status-${student.status}`;
        card.style.cursor = 'pointer';
        card.addEventListener('click', () => this.showStudentDetails(student.id, student.name));
        card.innerHTML = `<div class="details"><div class="name">${student.name}</div><div class="metric">Engagement: <strong>${student.engagement}%</strong></div></div><div class="action-btn">View History</div>`;

        // --- NEW: If student had hand raised, re-apply the alert after refresh ---
        if (raisedHandStudentIds.has(student.id)) {
            card.classList.add('needs-help');
        }
        // --- End of new code ---

        listContainer.appendChild(card);
    });
}

    async showStudentDetails(studentEmail, studentName) {
        const modal = document.getElementById('detailModal');
        const modalBody = document.getElementById('modalBody');
        modalBody.innerHTML = `<h3>Loading history...</h3>`;
        modal.classList.remove('hidden');
        try {
            const response = await fetch(`http://127.0.0.1:5000/student-history/${studentEmail}`);
            const history = await response.json();
            let historyHtml = `<h3>Recent Emotion History for ${studentName}</h3>`;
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

    updateClassStats() {
        const totalStudents = this.studentsData.length;
        document.getElementById('studentsOnline').textContent = totalStudents;
        if (totalStudents === 0) {
            document.getElementById('avgEngagement').textContent = '0%';
            document.getElementById('focusedStudents').textContent = '0';
            document.getElementById('confusedStudents').textContent = '0';
            document.getElementById('distractedStudents').textContent = '0';
            return;
        }
        const avgEngagement = Math.round(this.studentsData.reduce((sum, s) => sum + s.engagement, 0) / totalStudents);
        const statusCounts = this.studentsData.reduce((counts, s) => {
            counts[s.status] = (counts[s.status] || 0) + 1;
            return counts;
        }, {});
        document.getElementById('avgEngagement').textContent = `${avgEngagement}%`;
        document.getElementById('focusedStudents').textContent = statusCounts.focused || 0;
        document.getElementById('confusedStudents').textContent = statusCounts.confused || 0;
        document.getElementById('distractedStudents').textContent = statusCounts.distracted || 0;
    }

    generateClassRecommendations() {
        if (this.studentsData.length === 0) return ["Waiting for students to connect..."];
        const total = this.studentsData.length;
        const distractedCount = this.studentsData.filter(s => s.status === 'distracted').length;
        const confusedCount = this.studentsData.filter(s => s.status === 'confused').length;
        const recommendations = [];
        if (distractedCount / total > 0.4) recommendations.push("A large part of the class seems distracted. Consider a short break.");
        if (confusedCount / total > 0.3) recommendations.push("Several students appear confused. Review the last key concept.");
        if (recommendations.length === 0) recommendations.push("✅ Class engagement looks good. Keep up the great work!");
        return recommendations;
    }

    async updateClassChart() {
        try {
            const response = await fetch('http://127.0.0.1:5000/class-summary');
            if (!response.ok) throw new Error('Failed to fetch chart data');
            const data = await response.json();
            if (this.chartInstance) {
               this.chartInstance.data.labels = data.timestamps.map(t => new Date(t + 'Z').toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }));
                this.chartInstance.data.datasets[0].data = data.engagements;
                this.chartInstance.update();
            }
        } catch (error) {
            console.error('Error updating class chart:', error);
        }
    }

    initializeChart() {
        const ctx = document.getElementById('classChart').getContext('2d');
        this.chartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Average Class Engagement',
                    data: [],
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    fill: true,
                    tension: 0.4
                }]
            },
            options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } } }
        });
        this.updateClassChart();
    }
}