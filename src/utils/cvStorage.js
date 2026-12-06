import { editorCVAPI } from "./api";


/* =========================================
   AUTOMATIC SAVE CONFIGURATION
========================================= */

export const CV_SAVE_DELAY = 1000;


/* =========================================
   MYSQL CV STORAGE API
========================================= */

export const cvStorageAPI = {

  async list() {

    const items = await editorCVAPI.list();

    if (!Array.isArray(items)) {
      throw new Error(
        "Invalid CV list received from server."
      );
    }

    return items;

  },


  async create(cv) {

    const result = await editorCVAPI.create(cv);

    if (!result.data?.id) {
      throw new Error(
        "Created CV was not returned by server."
      );
    }

    return result.data;

  },


  async update(id, cv) {

    const result = await editorCVAPI.update(id, cv);

    if (!result.data?.id) {
      throw new Error(
        "Saved CV was not returned by server."
      );
    }

    return result.data;

  },


  async duplicate(id) {

    const result = await editorCVAPI.duplicate(id);

    if (!result.data?.id) {
      throw new Error(
        "Duplicated CV was not returned by server."
      );
    }

    return result.data;

  },


  async remove(id) {

    return await editorCVAPI.remove(id);

  },


  async get(id) {

    return await editorCVAPI.get(id);

  }

};


/* =========================================
   USER-SPECIFIC STORAGE KEYS
========================================= */

export function getDraftKey(userId) {

  return `cvtool_pending_drafts_${userId}`;

}


export function getLegacyKey(userId) {

  return `cvtool_cvs_user_${userId}`;

}


export function getMigrationKey(userId) {

  return `cvtool_migrated_cvs_${userId}`;

}


/* =========================================
   SAFE LOCAL STORAGE READING
========================================= */

function readObject(key, errorMessage) {

  const raw = localStorage.getItem(key);

  if (!raw) {
    return Object.create(null);
  }

  let parsed;

  try {

    parsed = JSON.parse(raw);

  } catch {

    throw new Error(errorMessage);

  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(errorMessage);
  }

  return Object.assign(
    Object.create(null),
    parsed
  );

}


/* =========================================
   READ UNSAVED CV DRAFTS
========================================= */

export function readPendingDrafts(userId) {

  return readObject(

    getDraftKey(userId),

    "Invalid local draft storage."

  );

}


/* =========================================
   SAVE UNSAVED CV DRAFT
========================================= */

export function savePendingDraft(userId, cv) {

  if (!cv || cv.id == null) {

    throw new Error(
      "Cannot save a draft without a CV ID."
    );

  }

  const drafts = readPendingDrafts(userId);

  drafts[String(cv.id)] = cv;

  localStorage.setItem(

    getDraftKey(userId),

    JSON.stringify(drafts)

  );

}


/* =========================================
   REMOVE SAVED OR DISCARDED DRAFT
========================================= */

export function removePendingDraft(userId, cvId) {

  const drafts = readPendingDrafts(userId);

  delete drafts[String(cvId)];

  if (Object.keys(drafts).length === 0) {

    localStorage.removeItem(
      getDraftKey(userId)
    );

    return;

  }

  localStorage.setItem(

    getDraftKey(userId),

    JSON.stringify(drafts)

  );

}


/* =========================================
   READ PREVIOUSLY SAVED BROWSER CVS
========================================= */

export function readLegacyCVs(userId) {

  const raw = localStorage.getItem(
    getLegacyKey(userId)
  );

  if (!raw) {
    return [];
  }

  let items;

  try {

    items = JSON.parse(raw);

  } catch {

    throw new Error(
      "Invalid previously saved CV data."
    );

  }

  if (!Array.isArray(items)) {

    throw new Error(
      "Invalid previously saved CV data."
    );

  }

  return items;

}


/* =========================================
   READ COMPLETED CV MIGRATIONS
========================================= */

export function readMigratedCVs(userId) {

  return readObject(

    getMigrationKey(userId),

    "Invalid CV migration history."

  );

}


/* =========================================
   RECORD SUCCESSFUL CV MIGRATION
========================================= */

export function markLegacyMigrated(
  userId,
  legacyId,
  databaseId
) {

  if (
    legacyId == null ||
    databaseId == null
  ) {

    throw new Error(
      "Invalid CV migration identifiers."
    );

  }

  const migrations = readMigratedCVs(userId);

  migrations[String(legacyId)] = {

    databaseId: String(databaseId),

    migratedAt: new Date().toISOString()

  };

  localStorage.setItem(

    getMigrationKey(userId),

    JSON.stringify(migrations)

  );

}


/* =========================================
   GET CVS THAT STILL NEED MIGRATION
========================================= */

export function readUnmigratedLegacyCVs(userId) {

  const items = readLegacyCVs(userId);

  const migrations = readMigratedCVs(userId);

  const seen = new Set();

  return items.filter(cv => {

    if (
      !cv ||
      typeof cv !== "object" ||
      cv.id == null
    ) {
      return false;
    }

    const id = String(cv.id);

    if (
      seen.has(id) ||
      Object.prototype.hasOwnProperty.call(
        migrations,
        id
      )
    ) {
      return false;
    }

    seen.add(id);

    return true;

  });

}


/* =========================================
   PREPARE CV COPY FOR DATABASE IMPORT
========================================= */

export function prepareCVForImport(
  cv,
  suffix = ""
) {

  if (
    !cv ||
    typeof cv !== "object" ||
    Array.isArray(cv)
  ) {

    throw new Error(
      "Invalid CV data."
    );

  }

  const copy = JSON.parse(
    JSON.stringify(cv)
  );

  const name = (
    typeof copy.name === "string"
      ? copy.name.trim()
      : ""
  ) || "Untitled CV";

  const ending = String(suffix).slice(0, 40);

  copy.name = (
    name.slice(0, 100 - ending.length) +
    ending
  );

  // MySQL will assign a new CV ID.

  delete copy.id;

  // The backend will assign the database timestamp.

  delete copy.updatedAt;

  return copy;

}


/* =========================================
   READ RECOVERABLE DRAFTS
========================================= */

export function readRecoverableDrafts(userId) {

  const drafts = readPendingDrafts(userId);

  return Object.entries(drafts)

    .filter(([id, cv]) =>

      cv &&
      typeof cv === "object" &&
      cv.id != null &&
      String(cv.id) === id

    )

    .map(([id, cv]) => ({

      ...cv,

      id

    }));

}