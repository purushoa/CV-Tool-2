import React, { useRef, useState } from "react";

import {
  UploadCloud,
  FileText,
  X
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import { useStore } from "../store/CVStore";

import {
  readCVFile,
  parseCVText
} from "../utils/importCV";


export default function ImportCV() {

  const inputRef = useRef(null);

  const importingRef = useRef(false);

  const navigate = useNavigate();

  const {
    importCV,
    setToast
  } = useStore();

  const [loading, setLoading] = useState(false);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  const [draft, setDraft] = useState(null);


  /* READ IMPORTED CV FILE */

  async function handleFile(event) {

    const file = event.target.files?.[0];

    if (!file || importingRef.current) {
      return;
    }

    importingRef.current = true;

    setLoading(true);
    setError("");
    setDraft(null);

    try {

      const text = await readCVFile(file);

      const parsed = parseCVText(
        text,
        file.name
      );

      setDraft(parsed);

    } catch (error) {

      setError(
        error.message || "Unable to read this CV."
      );

    } finally {

      importingRef.current = false;

      setLoading(false);

      if (inputRef.current) {

        inputRef.current.value = "";

      }

    }

  }


  /* SAVE IMPORTED CV TO MYSQL */

  async function openEditor() {

    if (
      !draft ||
      importingRef.current
    ) {
      return;
    }

    importingRef.current = true;

    setSaving(true);
    setError("");

    try {

      const id = await importCV(draft);

      setDraft(null);

      setToast(
        "CV imported. Please review the extracted details."
      );

      navigate(`/builder/${id}`);

    } catch (error) {

      setError(
        error.message || "Unable to save imported CV."
      );

    } finally {

      importingRef.current = false;

      setSaving(false);

    }

  }


  return (

    <div className="panel p-5">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h3 className="font-bold">

            Import Existing CV

          </h3>

          <p className="mt-1 text-sm text-slate-500">

            Upload a PDF or Word document to get started.

          </p>

        </div>


        <input

          ref={inputRef}

          type="file"

          accept=".pdf,.docx"

          className="hidden"

          onChange={handleFile}

          disabled={loading || saving}

        />


        <button

          className="btn-outline disabled:opacity-50"

          disabled={loading || saving}

          onClick={() =>
            inputRef.current?.click()
          }

        >

          <UploadCloud size={18}/>

          {loading
            ? "Reading CV..."
            : "Import Existing CV"}

        </button>

      </div>


      {/* IMPORT ERROR */}

      {error && (

        <div

          role="alert"

          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"

        >

          {error}

        </div>

      )}


      {/* IMPORTED CV PREVIEW */}

      {draft && (

        <div className="mt-5 rounded-xl border border-slate-200 p-5">

          <div className="flex items-start justify-between gap-3">

            <div className="flex items-center gap-3">

              <span className="rounded-xl bg-blue-50 p-3 text-blue-600">

                <FileText size={22}/>

              </span>

              <div>

                <h4 className="font-bold">

                  {draft.name}

                </h4>

                <p className="text-sm text-slate-500">

                  CV extracted successfully

                </p>

              </div>

            </div>


            <button

              aria-label="Dismiss imported CV"

              disabled={saving}

              className="text-slate-400 disabled:opacity-50"

              onClick={() => {

                setDraft(null);

                setError("");

              }}

            >

              <X size={20}/>

            </button>

          </div>


          <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">

            <p>

              <b>Name:</b>{" "}

              {draft.personal?.fullName || "Not detected"}

            </p>

            <p>

              <b>Email:</b>{" "}

              {draft.personal?.email || "Not detected"}

            </p>

            <p>

              <b>Experience:</b>{" "}

              {draft.experience?.length || 0}

            </p>

            <p>

              <b>Education:</b>{" "}

              {draft.education?.length || 0}

            </p>

          </div>


          <p className="mt-4 text-sm text-slate-500">

            Automatic extraction may miss some details.
            Please review your CV in the editor.

          </p>


          <button

            className="btn-primary mt-5 disabled:opacity-50"

            disabled={saving}

            onClick={openEditor}

          >

            {saving
              ? "Saving imported CV..."
              : "Open in CV Editor"}

          </button>

        </div>

      )}

    </div>

  );

}