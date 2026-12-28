import os
import time
from flask import Flask, jsonify, request
import mysql.connector
from mysql.connector import Error
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

def get_connection():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "db"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        database=os.environ["DB_NAME"],
        connection_timeout=5,
    )

def wait_for_database():
    for attempt in range(30):
        try:
            conn = get_connection()
            conn.close()
            print("Connected to MySQL.")
            return
        except Error as exc:
            print(f"Waiting for MySQL ({attempt + 1}/30): {exc}")
            time.sleep(2)
    raise RuntimeError("MySQL did not become available.")

@app.get("/api/health")
def health():
    try:
        conn = get_connection()
        conn.close()
        return jsonify(status="ok", database="connected")
    except Error as exc:
        return jsonify(status="error", database="unavailable", detail=str(exc)), 503

@app.get("/api/students")
def list_students():
    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, name, email FROM students ORDER BY id DESC")
        return jsonify(cursor.fetchall())
    finally:
        conn.close()

@app.post("/api/students")
def add_student():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip()
    if not name or not email:
        return jsonify(error="Name and email are required."), 400

    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("INSERT INTO students (name, email) VALUES (%s, %s)", (name, email))
        conn.commit()
        return jsonify(id=cursor.lastrowid, name=name, email=email), 201
    except Error as exc:
        if getattr(exc, "errno", None) == 1062:
            return jsonify(error="That email address already exists."), 409
        raise
    finally:
        conn.close()

if __name__ == "__main__":
    wait_for_database()
    app.run(host="0.0.0.0", port=5000)
