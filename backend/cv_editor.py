
import json
import base64
import binascii

from io import BytesIO
from datetime import timezone

from flask import Blueprint, jsonify, request
from PIL import Image, UnidentifiedImageError

from db import get_db_connection, fetch_all, fetch_one


MAX_EDITOR_PHOTO_BYTES = 2 * 1024 * 1024


def validate_editor_photo(data):
    photo = data["personal"].get("photo", "")

    if not photo:
        return None

    allowed_types = {
        "data:image/jpeg;base64": "JPEG",
        "data:image/png;base64": "PNG",
        "data:image/webp;base64": "WEBP",
    }

    try:
        header, encoded = photo.split(",", 1)

        if header not in allowed_types:
            return "CV photo must be JPEG, PNG or WebP"

        image_bytes = base64.b64decode(
            encoded,
            validate=True
        )

        if len(image_bytes) > MAX_EDITOR_PHOTO_BYTES:
            return "CV photo exceeds the 2 MB limit"

        with Image.open(BytesIO(image_bytes)) as image:
            if image.format != allowed_types[header]:
                return "Invalid CV photo format"

            if image.width * image.height > 20000000:
                return "CV photo dimensions are too large"

            image.verify()

    except (
        ValueError,
        binascii.Error,
        OSError,
        UnidentifiedImageError,
        Image.DecompressionBombError,
    ):
        return "Invalid or corrupted CV photo"

    return None


def serialize_cv(row):
    data = row["editor_data"]

    if isinstance(data, (str, bytes, bytearray)):
        data = json.loads(data)

    result = dict(data)

    result["id"] = str(row["id"])
    result["name"] = row["name"]
    result["template"] = row["template"]
    result["accent"] = row["color"]

    updated_at = row.get("updated_at")

    if updated_at:
        if updated_at.tzinfo is None:
            updated_at = updated_at.replace(
                tzinfo=timezone.utc
            )

        result["updatedAt"] = updated_at.isoformat()

    return result


def register_cv_editor_routes(
    app,
    login_required,
    current_user_id,
    validate_editor_data,
):
    editor = Blueprint(
        "cv_editor",
        __name__,
        url_prefix="/api/editor-cvs"
    )

    def error_response(message, status=400):
        return jsonify({"error": message}), status

    def find_cv(cv_id):
        row = fetch_one(
            """
            SELECT cv_id AS id,
                   cv_title AS name,
                   template,
                   color,
                   editor_data,
                   updated_at
            FROM cvs
            WHERE cv_id = %s
              AND user_id = %s
              AND editor_data IS NOT NULL
            """,
            (cv_id, current_user_id())
        )

        return serialize_cv(row) if row else None

    def prepare_data(data):
        error = validate_editor_data(data)

        if error:
            return None, error

        error = validate_editor_photo(data)

        if error:
            return None, error

        result = dict(data)

        result.pop("id", None)
        result.pop("updatedAt", None)

        result["name"] = (
            result["name"].strip() or "Untitled CV"
        )

        return result, None

    def insert_editor_cv(data):
        connection = get_db_connection()

        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO cvs (
                        user_id,
                        cv_title,
                        template,
                        color,
                        include_personal_info,
                        editor_data
                    )
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (
                        current_user_id(),
                        data["name"],
                        data["template"],
                        data["accent"],
                        data["selected"].get("personal", True),
                        json.dumps(
                            data,
                            ensure_ascii=False,
                            allow_nan=False
                        ),
                    )
                )

                cv_id = cursor.lastrowid

            connection.commit()

            return cv_id

        except Exception:
            connection.rollback()
            raise

        finally:
            connection.close()

    # List saved CVs

    @editor.route("", methods=["GET"])
    @login_required
    def list_editor_cvs():
        rows = fetch_all(
            """
            SELECT cv_id AS id,
                   cv_title AS name,
                   template,
                   color,
                   editor_data,
                   updated_at
            FROM cvs
            WHERE user_id = %s
              AND editor_data IS NOT NULL
            ORDER BY updated_at DESC, cv_id DESC
            """,
            (current_user_id(),)
        )

        items = [serialize_cv(row) for row in rows]

        return jsonify({
            "data": items,
            "count": len(items),
        }), 200

    # Create a new CV

    @editor.route("", methods=["POST"])
    @login_required
    def create_editor_cv():
        data = request.get_json(silent=True)

        data, error = prepare_data(data)

        if error:
            return error_response(error)

        cv_id = insert_editor_cv(data)

        return jsonify({
            "message": "CV created successfully",
            "data": find_cv(cv_id),
        }), 201

    # Open an existing CV

    @editor.route("/<int:cv_id>", methods=["GET"])
    @login_required
    def get_editor_cv(cv_id):
        cv = find_cv(cv_id)

        if cv is None:
            return error_response("CV not found", 404)

        return jsonify(cv), 200

    # Update an existing CV

    @editor.route("/<int:cv_id>", methods=["PUT"])
    @login_required
    def update_editor_cv(cv_id):
        data = request.get_json(silent=True)

        data, error = prepare_data(data)

        if error:
            return error_response(error)

        connection = get_db_connection()

        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT cv_id
                    FROM cvs
                    WHERE cv_id = %s
                      AND user_id = %s
                      AND editor_data IS NOT NULL
                    FOR UPDATE
                    """,
                    (cv_id, current_user_id())
                )

                if cursor.fetchone() is None:
                    connection.rollback()

                    return error_response(
                        "CV not found",
                        404
                    )

                cursor.execute(
                    """
                    UPDATE cvs
                    SET cv_title = %s,
                        template = %s,
                        color = %s,
                        include_personal_info = %s,
                        editor_data = %s,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE cv_id = %s
                      AND user_id = %s
                      AND editor_data IS NOT NULL
                    """,
                    (
                        data["name"],
                        data["template"],
                        data["accent"],
                        data["selected"].get("personal", True),
                        json.dumps(
                            data,
                            ensure_ascii=False,
                            allow_nan=False
                        ),
                        cv_id,
                        current_user_id(),
                    )
                )

            connection.commit()

        except Exception:
            connection.rollback()
            raise

        finally:
            connection.close()

        return jsonify({
            "message": "CV saved successfully",
            "data": find_cv(cv_id),
        }), 200

    # Delete a saved CV

    @editor.route("/<int:cv_id>", methods=["DELETE"])
    @login_required
    def delete_editor_cv(cv_id):
        connection = get_db_connection()

        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    DELETE FROM cvs
                    WHERE cv_id = %s
                      AND user_id = %s
                      AND editor_data IS NOT NULL
                    """,
                    (cv_id, current_user_id())
                )

                deleted = cursor.rowcount

            connection.commit()

        except Exception:
            connection.rollback()
            raise

        finally:
            connection.close()

        if not deleted:
            return error_response("CV not found", 404)

        return jsonify({
            "message": "CV deleted successfully"
        }), 200

    # Duplicate a saved CV

    @editor.route(
        "/<int:cv_id>/duplicate",
        methods=["POST"]
    )
    @login_required
    def duplicate_editor_cv(cv_id):
        original = find_cv(cv_id)

        if original is None:
            return error_response("CV not found", 404)

        original["name"] = (
            original["name"][:93] + " (Copy)"
        )

        data, error = prepare_data(original)

        if error:
            return error_response(error)

        duplicate_id = insert_editor_cv(data)

        return jsonify({
            "message": "CV duplicated successfully",
            "data": find_cv(duplicate_id),
        }), 201

    app.register_blueprint(editor)
