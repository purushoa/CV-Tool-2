import os
import mysql.connector


# Database Connection
def get_db_connection():
    return mysql.connector.connect(
        host=os.environ.get("CV_DB_HOST", os.environ.get("DB_HOST", "localhost")),
        port=int(os.environ.get("CV_DB_PORT", os.environ.get("DB_PORT", "3306"))),
        user=os.environ.get("CV_DB_USER", os.environ.get("DB_USER", "cv_backend")),
        password=os.environ["CV_DB_PASSWORD"],
        database=os.environ.get("CV_DB_NAME", os.environ.get("DB_NAME", "CV_Tool")),
        time_zone="+00:00"
    )


# Read Database Records
def fetch_all(query, params=()):
    conn = get_db_connection()

    try:
        with conn.cursor(dictionary=True) as cursor:
            cursor.execute(query, params)
            return cursor.fetchall()
    finally:
        conn.close()


# Read Single Record
def fetch_one(query, params=()):
    conn = get_db_connection()

    try:
        with conn.cursor(dictionary=True) as cursor:
            cursor.execute(query, params)
            return cursor.fetchone()
    finally:
        conn.close()


# Insert, Update and Delete Records
def execute_query(query, params=()):
    conn = get_db_connection()

    try:
        with conn.cursor() as cursor:
            cursor.execute(query, params)
            record_id = cursor.lastrowid
            conn.commit()
            return record_id

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()