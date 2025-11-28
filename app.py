import os
import base64
import sqlite3
import json
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO, emit
from deepface import DeepFace
import cv2
import numpy as np
from werkzeug.security import generate_password_hash, check_password_hash

DB_NAME = "emotions.db"
app = Flask(__name__)  # ✅ correct variable name
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*")
poll_results = {}

# -------------------- DATABASE INIT --------------------
def init_db():
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute('''
        CREATE TABLE IF NOT EXISTS emotions (
            id INTEGER PRIMARY KEY AUTOINCREMENT, 
            user TEXT, 
            emotion TEXT, 
            dominant_emotion TEXT, 
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    c.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT, 
            name TEXT NOT NULL, 
            email TEXT NOT NULL UNIQUE,
            role TEXT NOT NULL, 
            password_hash TEXT NOT NULL
        )
    ''')
    c.execute('CREATE INDEX IF NOT EXISTS idx_user ON emotions(user)')
    conn.commit()
    conn.close()

init_db()

# -------------------- CONSTANTS --------------------
ENGAGEMENT_WEIGHTS = {
    'happy': 0.3, 'neutral': 0.2, 'surprise': 0.1,
    'fear': -0.1, 'sad': -0.2, 'angry': -0.3, 'disgust': -0.4
}

# -------------------- HELPERS --------------------
def determine_status(emotion, engagement):
    if emotion == 'no_face':
        return 'not_attentive'
    if engagement > 70 and emotion in ['happy', 'neutral', 'surprise']:
        return 'focused'
    if engagement < 45 or emotion in ['sad', 'angry', 'disgust']:
        return 'distracted'
    if emotion == 'fear':
        return 'confused'
    return 'neutral'

def insert_emotion(user, all_emotions, dominant_emotion):
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    emotions_json = json.dumps(all_emotions)
    c.execute("INSERT INTO emotions (user, emotion, dominant_emotion) VALUES (?, ?, ?)",
              (user, emotions_json, dominant_emotion))
    conn.commit()
    conn.close()

# -------------------- AUTH ROUTES --------------------
@app.route("/register", methods=["POST"])
def register():
    data = request.json
    name, email, role, password = data.get("name"), data.get("email"), data.get("role"), data.get("password")
    if not all([name, email, role, password]):
        return jsonify({"error": "Missing required fields"}), 400
    password_hash = generate_password_hash(password)
    try:
        conn = sqlite3.connect(DB_NAME)
        c = conn.cursor()
        c.execute("INSERT INTO users (name, email, role, password_hash) VALUES (?, ?, ?, ?)",
                  (name, email, role, password_hash))
        conn.commit()
        conn.close()
        return jsonify({"message": "User registered successfully"}), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "This email is already registered"}), 409
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/login", methods=["POST"])
def login():
    data = request.json
    email, password = data.get("email"), data.get("password")
    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute("SELECT name, role, password_hash FROM users WHERE email = ?", (email,))
    user = c.fetchone()
    conn.close()
    if user and check_password_hash(user[2], password):
        return jsonify({
            "message": "Login successful",
            "user": {"name": user[0], "email": email, "role": user[1]}
        }), 200
    else:
        return jsonify({"error": "Invalid email or password"}), 401

# -------------------- EMOTION DETECTION --------------------
@app.route("/predict-emotion", methods=["POST"])
def predict_emotion():
    data = request.json or {}
    user_email = data.get("user", "unknown")
    dominant_emotion = "neutral"
    confidence = 100.0
    all_emotions = {e: 0 for e in ENGAGEMENT_WEIGHTS.keys()}
    all_emotions["neutral"] = 100

    try:
        img_str = data.get("image", "").split(",")[1]
        img_bytes = base64.b64decode(img_str)
        nparr = np.frombuffer(img_bytes, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        # ✅ Convert and normalize for stability
        frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        frame = cv2.resize(frame, (224, 224))

        result = DeepFace.analyze(
            frame,
            actions=["emotion"],
            detector_backend="mtcnn",
            enforce_detection=True
        )

        if result and isinstance(result, list) and result[0].get("emotion"):
            raw_emotions = result[0].get("emotion")
            all_emotions = {key: float(value) for key, value in raw_emotions.items()}
            dominant_emotion = result[0].get("dominant_emotion", "neutral")
            confidence = all_emotions.get(dominant_emotion, 100.0)

    except Exception as e:
        print(f"[WARN] Could not analyze emotion: {e}")
        dominant_emotion = "no_face"  # THIS IS THE FIX

    insert_emotion(user_email, all_emotions, dominant_emotion)
    socketio.emit('student_update', {'message': f'New emotion data for {user_email}'})
    return jsonify({
        "emotion": dominant_emotion,
        "confidence": confidence,
        "user": user_email
    })

# -------------------- STUDENT + CLASS ROUTES --------------------
@app.route("/all-students", methods=["GET"])
def all_students():
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute("SELECT name, email FROM users WHERE role = 'student'")
    all_student_users = c.fetchall()
    students_data = []
    for name, email in all_student_users:
        c.execute("SELECT emotion, dominant_emotion, timestamp FROM emotions WHERE user = ? ORDER BY timestamp DESC LIMIT 1", (email,))
        latest = c.fetchone()
        if latest:
            emotions_json, dominant_emotion, timestamp = latest
            emotions_dist = json.loads(emotions_json)
            engagement = 50
            for emotion, value in emotions_dist.items():
                if emotion in ENGAGEMENT_WEIGHTS:
                    engagement += (value / 100) * ENGAGEMENT_WEIGHTS[emotion] * 100
            engagement = max(0, min(100, round(engagement)))
            students_data.append({
                "id": email, "name": name, "emotions": emotions_dist, "engagement": engagement,
                "status": determine_status(dominant_emotion, engagement),
                "connectionStatus": "connected", "timestamp": timestamp
            })
        else:
            students_data.append({
                "id": email, "name": name, "engagement": 50, "status": "neutral",
                "connectionStatus": "connected", "emotions": {e: 0 for e in ENGAGEMENT_WEIGHTS.keys()}
            })
    conn.close()
    return jsonify(students_data)


@app.route("/student-history/<email>", methods=["GET"])
def student_history(email):
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute("SELECT dominant_emotion, timestamp FROM emotions WHERE user = ? ORDER BY timestamp DESC LIMIT 10", (email,))
    history = [{"emotion": row[0], "timestamp": row[1]} for row in c.fetchall()]
    conn.close()
    return jsonify(history)


@app.route("/class-summary", methods=["GET"])
def class_summary():
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    c.execute("SELECT emotion, timestamp FROM emotions ORDER BY timestamp DESC LIMIT 20")
    records = c.fetchall()
    timestamps, engagements = [], []
    for record in reversed(records):
        emotions_dist = json.loads(record[0])
        timestamp = record[1]
        engagement = 50
        for emotion, value in emotions_dist.items():
            if emotion in ENGAGEMENT_WEIGHTS:
                engagement += (value / 100) * ENGAGEMENT_WEIGHTS[emotion] * 100
        engagements.append(max(0, min(100, round(engagement))))
        timestamps.append(timestamp)
    conn.close()
    return jsonify({"timestamps": timestamps, "engagements": engagements})

# -------------------- SOCKET EVENTS --------------------
@socketio.on('student_confused')
def handle_student_confusion(data):
    print(f"Confused signal from: {data['name']}")
    emit('show_confused_status', data, broadcast=True)

@socketio.on('teacher_sends_poll')
def handle_teacher_poll(data):
    global poll_results
    question = data.get('question')
    if question:
        poll_results = {'question': question, 'yes': 0, 'no': 0, 'votes': {}}
        emit('receive_poll', {'question': question}, broadcast=True)
        emit('poll_results_update', poll_results, broadcast=True)

@socketio.on('student_sends_vote')
def handle_student_vote(data):
    global poll_results
    student_id = data.get('user', {}).get('email')
    vote = data.get('vote')
    if not student_id or not vote or student_id in poll_results.get('votes', {}):
        return
    poll_results['votes'][student_id] = vote
    if vote == 'yes':
        poll_results['yes'] += 1
    elif vote == 'no':
        poll_results['no'] += 1
    emit('poll_results_update', poll_results, broadcast=True)

# -------------------- RUN APP --------------------
if __name__ == "__main__":
    os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"
    socketio.run(app, debug=True, port=5000)