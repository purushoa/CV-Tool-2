import React, { useState, useRef } from "react";

import { Link, useNavigate } from "react-router-dom";

import {
  Plus,
  FileText,
  Clock,
  LayoutTemplate,
  ArrowRight,
  UserRound,
  ChevronRight
} from "lucide-react";

import { templates } from "../data";
import { useStore } from "../store/CVStore";
import { Workspace } from "../components/Shared";
import { CVGrid } from "../components/CVGrid";
import ImportCV from "../components/ImportCV";


export default function Dashboard() {

  const {
    cvs,
    createCV,
    cvLoading,
    cvError,
    loadCVs,
    setToast
  } = useStore();

  const nav = useNavigate();

  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);


  const recent = [...cvs].sort(
    (a, b) =>
      new Date(b.updatedAt) -
      new Date(a.updatedAt)
  );


  /* CREATE CV IN MYSQL */

  async function handleCreate() {

    if (
      creatingRef.current ||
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


  return (

    <Workspace

      title="Welcome to CV Tool 👋"

      subtitle="Create, manage, and perfect your professional CVs."

      action={

        <button

          className="btn-primary disabled:opacity-50"

          onClick={handleCreate}

          disabled={
            creating ||
            cvLoading ||
            Boolean(cvError)
          }

        >

          <Plus size={18}/>

          {creating
            ? "Creating CV..."
            : "Create new CV"}

        </button>

      }

    >


      {/* LOADING STATE */}

      {cvLoading && (

        <div className="panel mb-6 p-6 text-slate-500">

          Loading your CVs...

        </div>

      )}


      {/* DATABASE ERROR */}

      {cvError && (

        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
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

          >

            Try again

          </button>

        </div>

      )}


      {!cvLoading && !cvError && (

        <>

          {/* IMPORT CV */}

          <div className="mb-6">

            <ImportCV />

          </div>


          {/* DASHBOARD STATISTICS */}

          <div className="mb-8 grid gap-4 sm:grid-cols-3">

            {[

              [
                FileText,
                "Total CVs",
                cvs.length
              ],

              [
                Clock,
                "Recently updated",
                recent.length
                  ? new Date(
                      recent[0].updatedAt
                    ).toLocaleDateString()
                  : "—"
              ],

              [
                LayoutTemplate,
                "Available templates",
                templates.length
              ]

            ].map(([Icon, label, value]) => (

              <div
                key={label}
                className="panel flex items-center gap-4 p-6"
              >

                <span className="rounded-xl bg-blue-50 p-3 text-blue-600">

                  <Icon />

                </span>

                <div>

                  <p className="text-sm text-slate-500">
                    {label}
                  </p>

                  <p className="mt-1 text-xl font-extrabold">
                    {value}
                  </p>

                </div>

              </div>

            ))}

          </div>


          {/* RECENT CVS */}

          <div className="mb-5 flex items-center justify-between">

            <h2 className="text-xl font-bold">

              Your CVs

            </h2>

            <Link

              to="/my-cvs"

              className="text-sm font-bold text-blue-600"

            >

              View all{" "}

              <ArrowRight
                size={15}
                className="inline"
              />

            </Link>

          </div>


          <CVGrid

            cvs={recent.slice(0, 6)}

            onCreate={handleCreate}

            creating={creating}

          />

        </>

      )}


      {/* QUICK LINKS */}

      <div className="mt-9 grid gap-5 md:grid-cols-2">

        <Link

          to="/information"

          className="panel flex items-center gap-4 p-6 hover:border-blue-300"

        >

          <span className="rounded-xl bg-blue-50 p-4 text-blue-600">

            <UserRound />

          </span>

          <div>

            <h3 className="font-bold">

              Edit your information

            </h3>

            <p className="mt-1 text-sm text-slate-500">

              Keep your personal details ready to use.

            </p>

          </div>

          <ChevronRight className="ml-auto text-slate-400"/>

        </Link>


        <Link

          to="/templates"

          className="panel flex items-center gap-4 p-6 hover:border-blue-300"

        >

          <span className="rounded-xl bg-blue-50 p-4 text-blue-600">

            <LayoutTemplate />

          </span>

          <div>

            <h3 className="font-bold">

              Explore CV templates

            </h3>

            <p className="mt-1 text-sm text-slate-500">

              Find a fresh look for your next CV.

            </p>

          </div>

          <ChevronRight className="ml-auto text-slate-400"/>

        </Link>

      </div>

    </Workspace>

  );

}