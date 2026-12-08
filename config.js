// ===== Chip-A-Holic settings: the only file you need to edit =====
window.CONFIG = {
  CLOSED: false,        // true = registration closed (capacity reached); false = open
  ONLINE_ONLY: true,
  CONFIRM_ENDPOINT: "",  // separate confirm-only script URL (paste here)
  CONFIRM_DEADLINE: "2026-12-08T21:00:00+08:00",
  PROMO_DEADLINE: "2026-12-09T12:00:00+08:00",   // deadline for waitlisted people invited by email at 9 PM Dec 8
  // slot confirmation deadline shown on confirm.html     // true = onsite hands-on full; only online (talks) registration open
  // Google Apps Script Web App URL (see README). Leave "" for preview mode.
  ENDPOINT: "https://script.google.com/macros/s/AKfycbxtpptYAIVitMP8QgjFNu1EPYvz04HgrDejtZnNXiTuzmNkpi1WwJHkLURm9IEkBEPmCA/exec",
  VENUE: "TIP Quezon City",
  SEATS: "Limited slots",
  CONTACT: "",          // e.g. "Questions? Message IEEE CS Philippines on Facebook"
  PRIVACY_CONTACT: ""   // email shown in the Data Privacy Notice
};
