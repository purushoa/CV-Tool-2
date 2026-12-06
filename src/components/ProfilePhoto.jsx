import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  UploadCloud,
  Trash2,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { useStore } from "../store/CVStore";
import { profilePhotoAPI } from "../utils/api";

export default function ProfilePhoto({ hasProfile }) {
  const { account, setToast } = useStore();

  const inputRef = useRef(null);

  const [photo, setPhoto] = useState(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadPhoto() {
      setError("");

      if (!hasProfile) {
        setPhoto(null);
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const result = await profilePhotoAPI.get();

        if (active) {
          setPhoto(result);
        }
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadPhoto();

    return () => {
      active = false;
    };
  }, [hasProfile, account?.id, reloadKey]);

  useEffect(() => {
    if (!photo) {
      setPhotoUrl("");
      return;
    }

    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function handleUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file || busy || !hasProfile) return;

    setError("");

    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Please select a JPG or PNG image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Photo must be 5 MB or smaller.");
      return;
    }

    setBusy(true);

    try {
      await profilePhotoAPI.upload(file);

      setToast("Profile photo uploaded successfully");
      setReloadKey((previous) => previous + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    if (busy || !photo) return;

    if (!window.confirm("Remove your profile photo?")) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await profilePhotoAPI.remove();

      setPhoto(null);
      setToast("Profile photo removed successfully");
    } catch (err) {
      if (err.status === 404) {
        setPhoto(null);
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel p-6 space-y-4">
      <div className="flex items-center gap-2">
        <Camera size={20} />
        <h2 className="text-lg font-semibold">
          Profile Photo
        </h2>
      </div>

      <div className="flex flex-wrap items-center gap-5">
        <div className="w-24 h-24 rounded-full bg-blue-100 flex items-center justify-center overflow-hidden">
          {loading ? (
            <Loader2 className="animate-spin text-blue-600" />
          ) : photoUrl ? (
            <img
              src={photoUrl}
              alt="Profile"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-3xl font-semibold text-blue-600">
              {account?.name?.charAt(0)?.toUpperCase() || "U"}
            </span>
          )}
        </div>

        <div className="flex-1 space-y-3">
          <p className="text-sm text-slate-500">
            Upload a professional profile photo.
            JPG or PNG, maximum 5 MB.
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary flex items-center gap-2 disabled:opacity-50"
              disabled={!hasProfile || loading || busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <UploadCloud size={16} />
              )}

              {photo ? "Change Photo" : "Upload Photo"}
            </button>

            {photo && (
              <button
                type="button"
                disabled={busy || loading}
                onClick={handleRemove}
                className="flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 size={16} />
                Remove
              </button>
            )}
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png"
            onChange={handleUpload}
            className="hidden"
          />

          {!hasProfile && (
            <p className="text-sm text-amber-600">
              Save your personal information before uploading
              a profile photo.
            </p>
          )}
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-600">
          <AlertCircle size={16} />

          <span className="flex-1">{error}</span>

          <button
            type="button"
            disabled={busy || loading}
            onClick={() => setReloadKey((previous) => previous + 1)}
            className="flex items-center gap-1"
          >
            <RefreshCw size={14} />
            Retry
          </button>
        </div>
      )}
    </div>
  );
}