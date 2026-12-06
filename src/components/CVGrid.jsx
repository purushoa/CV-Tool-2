import React, { useState, useRef } from "react";

import { useNavigate } from "react-router-dom";

import {
  Edit3,
  Copy,
  Trash2,
  Plus
} from "lucide-react";

import { useStore } from "../store/CVStore";

import { MiniResume } from "./Shared";


export function CVGrid({
  cvs,
  onCreate,
  creating = false
}) {

  const {
    duplicateCV,
    deleteCV,
    saveStates,
    setToast
  } = useStore();

  const nav = useNavigate();

  const [busy, setBusy] = useState({});

  const busyRef = useRef(new Set());


  /* TRACK DATABASE OPERATIONS */

  function startOperation(id, operation) {

    if (busyRef.current.has(id)) {
      return false;
    }

    busyRef.current.add(id);

    setBusy(previous => ({
      ...previous,
      [id]: operation
    }));

    return true;

  }


  function finishOperation(id) {

    busyRef.current.delete(id);

    setBusy(previous => {

      const next = { ...previous };

      delete next[id];

      return next;

    });

  }


  /* DUPLICATE CV IN MYSQL */

  async function handleDuplicate(id) {

    if (!startOperation(id, "duplicating")) {
      return;
    }

    try {

      await duplicateCV(id);

      setToast("CV duplicated successfully");

    } catch (error) {

      setToast(
        error.message || "Unable to duplicate CV."
      );

    } finally {

      finishOperation(id);

    }

  }


  /* DELETE CV FROM MYSQL */

  async function handleDelete(cv) {

    if (busyRef.current.has(cv.id)) {
      return;
    }

    const confirmed = window.confirm(
      `Delete "${cv.name}"? This cannot be undone.`
    );

    if (!confirmed) return;

    if (!startOperation(cv.id, "deleting")) {
      return;
    }

    try {

      await deleteCV(cv.id);

      setToast("CV deleted successfully");

    } catch (error) {

      setToast(
        error.message || "Unable to delete CV."
      );

    } finally {

      finishOperation(cv.id);

    }

  }


  return (

    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

      {cvs.map(cv => {

        const operation = busy[cv.id];

        const saveStatus = saveStates[cv.id];

        return (

          <div
            key={cv.id}
            className="panel overflow-hidden"
          >

            {/* CV TEMPLATE PREVIEW */}

            <div className="flex h-44 items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 to-blue-50">

              <div className="origin-center scale-[.65]">

                <MiniResume type={cv.template}/>

              </div>

            </div>


            {/* CV DETAILS */}

            <div className="p-5">

              <h3 className="truncate font-bold">

                {cv.name}

              </h3>

              <p className="mt-1 text-xs text-slate-400">

                Edited{" "}

                {new Date(
                  cv.updatedAt
                ).toLocaleDateString()}

                {" · "}

                {cv.template}

              </p>


              {/* SAVE STATUS */}

              {saveStatus === "saving" && (

                <p className="mt-2 text-xs text-blue-600">

                  Saving changes...

                </p>

              )}

              {saveStatus === "unsaved" && (

                <p className="mt-2 text-xs text-amber-600">

                  Unsaved changes

                </p>

              )}

              {saveStatus === "error" && (

                <p className="mt-2 text-xs text-red-500">

                  Save failed. Open CV to retry.

                </p>

              )}


              {/* CV ACTIONS */}

              <div className="mt-5 flex flex-wrap gap-2">

                <button

                  className="btn-primary flex-1 px-3 py-2 text-xs disabled:opacity-50"

                  disabled={Boolean(operation)}

                  onClick={() =>
                    nav(`/builder/${cv.id}`)
                  }

                >

                  <Edit3 size={14}/>

                  Edit

                </button>


                <button

                  title="Duplicate"

                  aria-label="Duplicate CV"

                  className="btn-outline px-3 py-2 disabled:opacity-50"

                  disabled={Boolean(operation)}

                  onClick={() =>
                    handleDuplicate(cv.id)
                  }

                >

                  <Copy size={15}/>

                </button>


                <button

                  title="Delete"

                  aria-label="Delete CV"

                  className="btn-outline px-3 py-2 text-red-500 disabled:opacity-50"

                  disabled={Boolean(operation)}

                  onClick={() =>
                    handleDelete(cv)
                  }

                >

                  <Trash2 size={15}/>

                </button>

              </div>


              {operation && (

                <p className="mt-3 text-xs text-slate-500">

                  {operation === "duplicating"
                    ? "Duplicating CV..."
                    : "Deleting CV..."}

                </p>

              )}

            </div>

          </div>

        );

      })}


      {/* CREATE NEW CV CARD */}

      <button

        onClick={onCreate}

        disabled={creating}

        className="flex min-h-[290px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-8 text-blue-700 transition hover:bg-blue-50 disabled:opacity-50"

      >

        <span className="rounded-2xl bg-blue-100 p-4">

          <Plus size={28}/>

        </span>

        <b className="mt-4">

          {creating
            ? "Creating CV..."
            : "Create a new CV"}

        </b>

        <span className="mt-2 text-sm text-blue-500">

          Start from scratch

        </span>

      </button>

    </div>

  );

}