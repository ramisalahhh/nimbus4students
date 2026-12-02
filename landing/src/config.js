// Every value that may change later lives here, so going live is a one-line edit.
// Values marked TODO are still to be confirmed by the team (see landing/README.md).
window.NIMBUS_CONFIG = {
  // Where the "Log in" button and the app server address point.
  // Planned: Nextcloud moves from the apex to this subdomain before the landing goes live.
  NEXTCLOUD_URL: "https://cloud.nimbus4students.online",

  // TODO: "university email self-signup" | "invite-only" | "accounts created by admin"
  SIGNUP_POLICY: "TO_BE_CONFIRMED",

  // TODO: real support address
  SUPPORT_EMAIL: "support@nimbus4students.online",

  // Provisional until all the servers are ready. Keep it equal to the default
  // quota set in Nextcloud.
  STORAGE_QUOTA: "5 GB",

  SUPERVISOR: "Prof. Hussein Abd El Atty Elsayed",

  TEAM_MEMBERS: ["Fady Sameh", "Malak Sameh", "Abdullah Karam", "Rawan Waleed", "Rami Mohamed Salah"],
};
