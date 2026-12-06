import React, {
  useEffect,
  useState
} from "react";

import {
  UserRound,
  Mail,
  Phone,
  MapPin,
  FileText,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw
} from "lucide-react";

import { useStore } from "../store/CVStore";

import { Workspace } from "../components/Shared";

import { personalInfoAPI } from "../utils/api";
import ProfilePhoto from "../components/ProfilePhoto";


/* =========================================
   PERSONAL INFORMATION PAGE
========================================= */

export default function Information() {

  const {

    account,

    setToast

  } = useStore();


  /* PROFILE FORM STATE */

  const [profile, setProfile] = useState({

    full_name: account?.name || "",

    email: account?.email || "",

    phone: "",

    address: "",

    professional_summary: ""

  });


  /* REQUEST STATES */

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [loadFailed, setLoadFailed] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const [hasProfile, setHasProfile] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);


  /* =========================================
     LOAD PERSONAL INFORMATION FROM BACKEND
  ========================================= */

  useEffect(() => {

    let active = true;

    async function loadProfile() {

      setLoading(true);

      setLoadFailed(false);

      setError("");

      setSuccess("");

      try {

        const data = await personalInfoAPI.get();

        if (!active) return;


        if (data) {

          setProfile({

            full_name: data.full_name || "",

            email: data.email || "",

            phone: data.phone || "",

            address: data.address || "",

            professional_summary:
              data.professional_summary || ""

          });

          setHasProfile(true);

        } else {

          // First-time user with no saved profile.

          setProfile({

            full_name: account?.name || "",

            email: account?.email || "",

            phone: "",

            address: "",

            professional_summary: ""

          });

          setHasProfile(false);

        }

      } catch (err) {

        if (!active) return;

        setLoadFailed(true);

        setError(

          err.message ||
          "Unable to load your personal information."

        );

      } finally {

        if (active) {

          setLoading(false);

        }

      }

    }

    loadProfile();

    return () => {

      active = false;

    };

  }, [
    account?.id,
    account?.name,
    account?.email,
    reloadKey
  ]);


  /* =========================================
     UPDATE FORM FIELD
  ========================================= */

  function updateField(key, value) {

    setProfile(previous => ({

      ...previous,

      [key]: value

    }));

    setSuccess("");

    setError("");

  }


  /* =========================================
     SAVE PERSONAL INFORMATION TO MYSQL
  ========================================= */

  async function handleSave(event) {

    event.preventDefault();

    if (saving || loading || loadFailed) return;

    setError("");

    setSuccess("");


    /* PREPARE BACKEND REQUEST */

    const payload = {

      full_name: profile.full_name.trim(),

      email: profile.email.trim(),

      phone: profile.phone.trim(),

      address: profile.address.trim(),

      professional_summary:
        profile.professional_summary.trim()

    };


    /* VALIDATE REQUIRED FIELDS */

    if (!payload.full_name || !payload.email) {

      setError("Full name and contact email are required.");

      return;

    }


    /* SAVE REQUEST */

    setSaving(true);

    try {

      const result = await personalInfoAPI.save(payload);


      /* UPDATE FORM WITH SAVED DATABASE VALUES */

      const saved = result.data || payload;

      setProfile({

        full_name: saved.full_name || "",

        email: saved.email || "",

        phone: saved.phone || "",

        address: saved.address || "",

        professional_summary:
          saved.professional_summary || ""

      });

      setHasProfile(true);

      setSuccess(

        result.message ||
        "Personal information saved successfully."

      );

      setToast("Personal information saved successfully");

    } catch (err) {

      setError(

        err.message ||
        "Unable to save your personal information."

      );

    } finally {

      setSaving(false);

    }

  }


  /* =========================================
     PAGE INTERFACE
  ========================================= */

  return (

    <Workspace

      title="My Information"

      subtitle="Manage your personal and professional profile for your CV workspace."

    >

      <div className="max-w-3xl space-y-6">


        {/* PROFILE HEADER */}

        <div className="panel flex flex-wrap items-center gap-5 p-7">

          <div className="cv-user-avatar flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-2xl font-bold">

            {(account?.name || "U")[0].toUpperCase()}

          </div>

          <div className="min-w-0 flex-1">

            <h2 className="text-xl font-extrabold">

              {account?.name || "My Profile"}

            </h2>

            <p className="mt-1 break-all text-sm text-slate-500">

              {account?.email}

            </p>

            {account?.email_verified && (

              <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-green-600">

                <CheckCircle2 size={15} />

                Verified account

              </div>

            )}

          </div>

        </div>

{!loading && !loadFailed && (

  <ProfilePhoto hasProfile={hasProfile} />

)}
        {/* LOADING STATE */}

        {loading ? (

          <div

            role="status"

            className="panel flex flex-col items-center justify-center gap-4 p-12 text-center"

          >

            <Loader2

              size={30}

              className="animate-spin text-blue-600"

            />

            <h3 className="font-bold">

              Loading your information

            </h3>

            <p className="text-sm text-slate-500">

              Retrieving your profile from the database.

            </p>

          </div>

        ) : loadFailed ? (

          <div className="panel space-y-5 p-7">

            <div

              role="alert"

              className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"

            >

              <AlertCircle

                size={19}

                className="shrink-0"

              />

              {error}

            </div>

            <button

              type="button"

              className="btn-primary"

              onClick={() =>
                setReloadKey(previous => previous + 1)
              }

            >

              <RefreshCw size={17} />

              Try again

            </button>

          </div>

        ) : (

          <form

            className="panel space-y-6 p-7"

            onSubmit={handleSave}

          >


            {/* FORM HEADING */}

            <div>

              <h2 className="text-lg font-extrabold">

                Personal details

              </h2>

              <p className="mt-1 text-sm text-slate-500">

                {hasProfile

                  ? "Update your saved profile information."

                  : "Complete your profile to save your personal information."

                }

              </p>

            </div>


            {/* FULL NAME */}

            <div>

              <label

                htmlFor="profile-name"

                className="label flex items-center gap-2"

              >

                <UserRound size={16} />

                Full name *

              </label>

              <input

                id="profile-name"

                type="text"

                className="field"

                placeholder="Enter your full name"

                required

                maxLength={100}

                autoComplete="name"

                disabled={saving}

                value={profile.full_name}

                onChange={event =>

                  updateField(
                    "full_name",
                    event.target.value
                  )

                }

              />

            </div>


            {/* CONTACT EMAIL AND PHONE */}

            <div className="grid gap-5 md:grid-cols-2">

              <div>

                <label

                  htmlFor="profile-email"

                  className="label flex items-center gap-2"

                >

                  <Mail size={16} />

                  Contact email *

                </label>

                <input

                  id="profile-email"

                  type="email"

                  className="field"

                  placeholder="your@email.com"

                  required

                  maxLength={100}

                  autoComplete="email"

                  disabled={saving}

                  value={profile.email}

                  onChange={event =>

                    updateField(
                      "email",
                      event.target.value
                    )

                  }

                />

              </div>


              <div>

                <label

                  htmlFor="profile-phone"

                  className="label flex items-center gap-2"

                >

                  <Phone size={16} />

                  Phone number

                </label>

                <input

                  id="profile-phone"

                  type="tel"

                  className="field"

                  placeholder="Enter your phone number"

                  maxLength={100}

                  autoComplete="tel"

                  disabled={saving}

                  value={profile.phone}

                  onChange={event =>

                    updateField(
                      "phone",
                      event.target.value
                    )

                  }

                />

              </div>

            </div>


            {/* ADDRESS */}

            <div>

              <label

                htmlFor="profile-address"

                className="label flex items-center gap-2"

              >

                <MapPin size={16} />

                Address

              </label>

              <input

                id="profile-address"

                type="text"

                className="field"

                placeholder="City, country or address"

                maxLength={250}

                autoComplete="street-address"

                disabled={saving}

                value={profile.address}

                onChange={event =>

                  updateField(
                    "address",
                    event.target.value
                  )

                }

              />

            </div>


            {/* PROFESSIONAL SUMMARY */}

            <div>

              <label

                htmlFor="profile-summary"

                className="label flex items-center gap-2"

              >

                <FileText size={16} />

                Professional summary

              </label>

              <textarea

                id="profile-summary"

                className="field min-h-[140px] resize-y"

                rows={5}

                placeholder="Write a short summary of your professional background, skills and career goals..."

                disabled={saving}

                value={profile.professional_summary}

                onChange={event =>

                  updateField(
                    "professional_summary",
                    event.target.value
                  )

                }

              />

              <p className="mt-2 text-right text-xs text-slate-500">

                {profile.professional_summary.length} characters

              </p>

            </div>


            {/* INFORMATION NOTE */}

            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700">

              Your profile information is saved separately
              from your login account. Changing your contact
              email here will not change your login email.

              You can also customize contact information
              for individual CVs in the CV editor.

            </div>


            {/* ERROR MESSAGE */}

            {error && (

              <div

                role="alert"

                className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"

              >

                <AlertCircle

                  size={18}

                  className="shrink-0"

                />

                {error}

              </div>

            )}


            {/* SUCCESS MESSAGE */}

            {success && (

              <div

                role="status"

                className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700"

              >

                <CheckCircle2

                  size={18}

                  className="shrink-0"

                />

                {success}

              </div>

            )}


            {/* SAVE BUTTON */}

            <div className="flex justify-end border-t pt-5">

              <button

                type="submit"

                disabled={saving}

                className="btn-primary disabled:cursor-not-allowed disabled:opacity-60"

              >

                {saving ? (

                  <>

                    <Loader2

                      size={17}

                      className="animate-spin"

                    />

                    Saving changes...

                  </>

                ) : (

                  <>

                    <Save size={17} />

                    Save changes

                  </>

                )}

              </button>

            </div>

          </form>

        )}

      </div>

    </Workspace>

  );

}