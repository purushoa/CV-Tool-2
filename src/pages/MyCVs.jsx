import React, { useState, useRef } from "react";

import { useNavigate } from "react-router-dom";

import {
  Plus,
  Search,
  Database,
  History,
  AlertCircle,
  RefreshCw,
  FileText,
  Trash2,
  Loader2
} from "lucide-react";

import { useStore } from "../store/CVStore";

import { Workspace } from "../components/Shared";

import { CVGrid } from "../components/CVGrid";


export default function MyCVs() {

  const {
    cvs,
    createCV,
    cvLoading,
    cvError,
    loadCVs,
    setToast,

    legacyCVs,
    recoverableDrafts,
    recoveryError,
    refreshRecoveryData,

    migrateLegacyCV,
    recoverDraftAsCopy,
    discardRecoveryDraft

  } = useStore();


  const nav = useNavigate();


  /* =========================================
     PAGE STATE
  ========================================= */

  const [query, setQuery] = useState("");

  const [creating, setCreating] = useState(false);

  const [busy, setBusy] = useState("");

  const creatingRef = useRef(false);

  const busyRef = useRef(false);


  /* =========================================
     CREATE CV IN MYSQL
  ========================================= */

  async function handleCreate() {

    if (
      creatingRef.current ||
      busyRef.current ||
      cvLoading ||
      cvError
    ) {
      return;
    }

    creatingRef.current = true;

    setCreating(true);

    try {

      const id = await createCV();

      nav(`/builder/${id}`);

    } catch (error) {

      setToast(
        error.message || "Unable to create CV."
      );

    } finally {

      creatingRef.current = false;

      setCreating(false);

    }

  }


  /* =========================================
     RECOVERY OPERATION PROTECTION
  ========================================= */

  function startRecoveryOperation(key) {

    if (
      busyRef.current ||
      creatingRef.current ||
      cvLoading ||
      cvError
    ) {
      return false;
    }

    busyRef.current = true;

    setBusy(key);

    return true;

  }


  function finishRecoveryOperation() {

    busyRef.current = false;

    setBusy("");

  }


  /* =========================================
     MIGRATE OLD BROWSER CV
  ========================================= */

  async function handleMigration(cv) {

    const confirmed = window.confirm(

      `Import "${cv.name || "Untitled CV"}" into your database?\n\n` +

      "Your original browser copy will be retained."

    );

    if (!confirmed) return;

    const key = `migration:${cv.id}`;

    if (!startRecoveryOperation(key)) return;

    try {

      await migrateLegacyCV(cv.id);

      // Preserve migration warnings from the store.

    } catch (error) {

      setToast(

        error.message || "Unable to migrate CV."

      );

    } finally {

      finishRecoveryOperation();

    }

  }


  /* =========================================
     RECOVER UNSAVED DRAFT
  ========================================= */

  async function handleRecover(cv) {

    const confirmed = window.confirm(

      `Recover "${cv.name || "Untitled CV"}" as a new CV?\n\n` +

      "Your existing database CV will not be overwritten."

    );

    if (!confirmed) return;

    const key = `recovery:${cv.id}`;

    if (!startRecoveryOperation(key)) return;

    try {

      const id = await recoverDraftAsCopy(cv.id);

      // Preserve recovery warnings from the store.

      nav(`/builder/${id}`);

    } catch (error) {

      setToast(

        error.message || "Unable to recover draft."

      );

    } finally {

      finishRecoveryOperation();

    }

  }


  /* =========================================
     DISCARD LOCAL RECOVERY DRAFT
  ========================================= */

  function handleDiscard(cv) {

    const confirmed = window.confirm(

      `Discard the unsaved draft of "${cv.name || "Untitled CV"}"?\n\n` +

      "This will permanently remove the local draft.\n" +

      "Your existing database CV will not be deleted."

    );

    if (!confirmed) return;

    const key = `discard:${cv.id}`;

    if (!startRecoveryOperation(key)) return;

    try {

      discardRecoveryDraft(cv.id);

      setToast("Local draft discarded.");

    } catch (error) {

      setToast(

        error.message || "Unable to discard draft."

      );

    } finally {

      finishRecoveryOperation();

    }

  }


  /* =========================================
     FORMAT CV DATE
  ========================================= */

  function formatDate(value) {

    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {

      return "Date unavailable";

    }

    return date.toLocaleString();

  }


  /* =========================================
     SEARCH CVS
  ========================================= */

  const filteredCVs = cvs.filter(cv =>

    String(cv.name || "")
      .toLowerCase()
      .includes(query.toLowerCase())

  );


  const actionsDisabled =

    creating ||

    Boolean(busy) ||

    cvLoading ||

    Boolean(cvError);


  /* =========================================
     PAGE INTERFACE
  ========================================= */

  return (

    <Workspace

      title="My CVs"

      subtitle="All your CVs, organized in one place."

      action={

        <button

          className="btn-primary disabled:opacity-50"

          onClick={handleCreate}

          disabled={actionsDisabled}

        >

          {creating ? (

            <Loader2
              size={17}
              className="animate-spin"
            />

          ) : (

            <Plus size={17} />

          )}

          {creating
            ? "Creating CV..."
            : "New CV"}

        </button>

      }

    >


      {/* =====================================
          LOADING STATE
      ===================================== */}

      {cvLoading && (

        <div className="panel flex items-center gap-3 p-6 text-slate-500">

          <Loader2
            size={20}
            className="animate-spin"
          />

          Loading your CVs...

        </div>

      )}


      {/* =====================================
          DATABASE ERROR
      ===================================== */}

      {cvError && (

        <div

          role="alert"

          className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"

        >

          <p className="font-bold">

            Unable to load your CVs

          </p>

          <p className="mt-2 text-sm">

            {cvError}

          </p>

          <button

            className="btn-outline mt-4"

            onClick={loadCVs}

            disabled={cvLoading}

          >

            Try again

          </button>

        </div>

      )}


      {!cvLoading && !cvError && (

        <>


          {/* =================================
              LOCAL STORAGE ERROR
          ================================= */}

          {recoveryError && (

            <div

              role="alert"

              className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800"

            >

              <div className="flex items-center gap-2 font-bold">

                <AlertCircle size={19} />

                Local recovery warning

              </div>

              <p className="mt-2 text-sm">

                {recoveryError}

              </p>

              <button

                className="btn-outline mt-4"

                onClick={refreshRecoveryData}

                disabled={actionsDisabled}

              >

                <RefreshCw size={16} />

                Check again

              </button>

            </div>

          )}


          {/* =================================
              LEGACY CV MIGRATION
          ================================= */}

          {legacyCVs.length > 0 && (

            <section className="panel mb-6 p-5">

              <div className="mb-5 flex items-start gap-3">

                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600">

                  <Database size={22} />

                </span>

                <div>

                  <h2 className="text-lg font-bold">

                    Previously saved CVs

                  </h2>

                  <p className="mt-1 text-sm text-slate-500">

                    Import CVs previously saved in this
                    browser into your database account.

                  </p>

                  <p className="mt-1 text-xs text-slate-500">

                    Your original browser copies will
                    be retained.

                  </p>

                </div>

              </div>


              <div className="space-y-3">

                {legacyCVs.map(cv => (

                  <div

                    key={cv.id}

                    className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"

                  >

                    <div className="flex min-w-0 items-center gap-3">

                      <FileText

                        size={22}

                        className="shrink-0 text-blue-600"

                      />

                      <div className="min-w-0">

                        <p className="truncate text-sm font-bold">

                          {cv.name || "Untitled CV"}

                        </p>

                        <p className="mt-1 text-xs text-slate-500">

                          Last modified: {formatDate(cv.updatedAt)}

                        </p>

                      </div>

                    </div>


                    <button

                      className="btn-primary shrink-0 disabled:opacity-50"

                      onClick={() => handleMigration(cv)}

                      disabled={actionsDisabled}

                    >

                      {busy === `migration:${cv.id}` ? (

                        <>

                          <Loader2

                            size={16}

                            className="animate-spin"

                          />

                          Migrating...

                        </>

                      ) : (

                        <>

                          <Database size={16} />

                          Migrate to database

                        </>

                      )}

                    </button>

                  </div>

                ))}

              </div>

            </section>

          )}


          {/* =================================
              UNSAVED DRAFT RECOVERY
          ================================= */}

          {recoverableDrafts.length > 0 && (

            <section className="panel mb-6 p-5">

              <div className="mb-5 flex items-start gap-3">

                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">

                  <History size={22} />

                </span>

                <div>

                  <h2 className="text-lg font-bold">

                    Unsaved CV recovery

                  </h2>

                  <p className="mt-1 text-sm text-slate-500">

                    Unsaved changes were found in
                    this browser.

                  </p>

                  <p className="mt-1 text-xs text-slate-500">

                    Recover them as separate CVs
                    without overwriting existing
                    database versions.

                  </p>

                </div>

              </div>


              <div className="space-y-3">

                {recoverableDrafts.map(cv => {

                  const original = cvs.find(

                    item => item.id === cv.id

                  );

                  return (

                    <div

                      key={cv.id}

                      className="rounded-xl border border-amber-200 p-4"

                    >

                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

                        <div className="min-w-0">

                          <p className="font-bold">

                            {cv.name || "Untitled CV"}

                          </p>

                          <p className="mt-1 text-xs text-slate-500">

                            Draft modified: {formatDate(cv.updatedAt)}

                          </p>

                          {original ? (

                            <p className="mt-1 text-xs text-slate-500">

                              Database version: {formatDate(original.updatedAt)}

                            </p>

                          ) : (

                            <p className="mt-1 text-xs text-amber-600">

                              Original database CV
                              is unavailable.

                            </p>

                          )}

                        </div>


                        <div className="flex flex-wrap gap-2">

                          <button

                            className="btn-primary disabled:opacity-50"

                            onClick={() => handleRecover(cv)}

                            disabled={actionsDisabled}

                          >

                            {busy === `recovery:${cv.id}` ? (

                              <>

                                <Loader2

                                  size={16}

                                  className="animate-spin"

                                />

                                Recovering...

                              </>

                            ) : (

                              <>

                                <History size={16} />

                                Recover as copy

                              </>

                            )}

                          </button>


                          <button

                            className="btn-outline text-red-600 disabled:opacity-50"

                            onClick={() => handleDiscard(cv)}

                            disabled={actionsDisabled}

                          >

                            <Trash2 size={16} />

                            Discard draft

                          </button>

                        </div>

                      </div>

                    </div>

                  );

                })}

              </div>

            </section>

          )}


          {/* =================================
              SEARCH FIELD
          ================================= */}

          <div className="relative mb-6 max-w-sm">

            <Search

              size={18}

              className="absolute left-4 top-3.5 text-slate-400"

            />

            <input

              className="field pl-11"

              placeholder="Search your CVs..."

              value={query}

              onChange={event =>

                setQuery(event.target.value)

              }

            />

          </div>


          {/* =================================
              SEARCH RESULTS
          ================================= */}

          {query && filteredCVs.length === 0 && (

            <p className="mb-6 text-sm text-slate-500">

              No CVs match your search.

            </p>

          )}


          {/* =================================
              EXISTING DATABASE CV GRID
          ================================= */}

          <CVGrid

            cvs={filteredCVs}

            onCreate={handleCreate}

            creating={creating || Boolean(busy)}

          />

        </>

      )}

    </Workspace>

  );

}