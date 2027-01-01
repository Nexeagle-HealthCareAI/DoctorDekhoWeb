// ─────────────────────────────────────────────────────────────────────────────
// DTO shapes for the EasyHMS public API, confirmed against the live backend
// (EasyHMSAPI.Api/Controllers/PublicController.cs + its response models):
//   GET  /public/doctors                              -> GetPublicDoctorsResponseModel
//   GET  /public/doctors/{doctorId}/availability?date= -> GetPublicDoctorAvailabilityResponseModel
//   POST /public/appointments                          -> PublicBookAppointmentRequestModel / …ResponseModel
// These are exact, not guesses — if the backend contract changes, update here.
//
// The directory is platform-wide: /public/doctors returns doctors from every
// hospital that has opted into public listing (Hospital.IsPubliclyListed), not one
// hospital scoped by the API key — hence hospitalId/hospitalName/city/state below.
// ─────────────────────────────────────────────────────────────────────────────

// Public-safe field set only — no license/registration/internal scheduling data.
export interface DoctorDto {
  doctorId: string;
  fullName?: string | null;
  photoUrl?: string | null;
  qualification?: string | null;
  experienceYears?: number | null;
  bio?: string | null;
  departmentName?: string | null;
  // NMC qualification-ladder speciality (dbo.MedicalSpecialities), when the doctor has one
  // linked on their profile — a cleaner, authoritative alternative to fuzzy-matching
  // departmentName for specialty categorization. Null when unset.
  primaryMedicalSpecialityPatientFacingName?: string | null;
  primaryMedicalSpecialityCategory?: string | null;
  specializations?: string[] | null;
  languages?: string[] | null;
  hospitalId: string;
  hospitalName?: string | null;
  // Full street-level address as entered on the hospital's own profile — previously missing
  // from this DTO, so doctor cards could only ever show "City, State".
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  // The hospital's published contact number (never the doctor's own) — null when the hospital
  // has none on file.
  hospitalContact?: string | null;
  // GPS pin for a "get directions" link — inherited from the hospital, since a doctor
  // doesn't have their own address.
  latitude?: number | null;
  longitude?: number | null;
  // Computed from real, patient-submitted DoctorReviews — undefined/0 when the doctor
  // has no reviews yet.
  rating?: number | null;
  reviewCount?: number | null;
  // OPD_CONSULT DoctorFees.Amount at this doctor's hospital — null when no active fee is
  // configured, in which case the UI falls back to "Accepting patients".
  fee?: number | null;
  // CMS-controlled marketing fields — discountPercent/discountedFee are only non-null when the
  // doctor's scheduled discount window is currently active (same null-means-nothing-to-show
  // convention as fee above).
  discountPercent?: number | null;
  discountedFee?: number | null;
  isFeatured?: boolean;
  // Set by a CMS admin only after manually confirming this doctor's registration against the
  // NMC's Indian Medical Register — drives the "Verified profile" badge (see mapDoctor below).
  isRegistrationVerified?: boolean;
  // Typed by hand in 1HMS, so it can hold a placeholder such as "Pending" (see mapDoctor).
  registrationNumber?: string | null;
  // TimeOff > Override > Template precedence resolved for today's date, batched per page —
  // drives the directory card's "Available today" / "Not available today" badge.
  isAvailableToday?: boolean;
  // Manual, doctor/staff-set "online now" toggle (Doctor.IsOnlineNow) — separate from
  // isAvailableToday's schedule-derived status. Drives a distinct "Online now" badge.
  isOnlineNow?: boolean;
}

export interface DoctorsResponseDto {
  success: boolean;
  message?: string | null;
  doctors: DoctorDto[];
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /public/labs -> GetPublicLabsResponseModel (PathologyLab directory).
// An INDEPENDENT listing, unlike doctors: a lab's visibility does not require
// Hospital.IsPubliclyListed. Name/address/registrationNumber already reflect
// LabConfiguration's own override-or-fall-back-to-hospital resolution server-side
// (see GetPublicLabsHandler.cs) — this DTO never distinguishes which source a
// value came from.
// ─────────────────────────────────────────────────────────────────────────────
export interface LabDto {
  labId: string;
  hospitalId: string;
  name?: string | null;
  description?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  registrationNumber?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  testCategories?: string[] | null;
}

export interface LabsResponseDto {
  success: boolean;
  message?: string | null;
  labs: LabDto[];
  page: number;
  pageSize: number;
  totalCount: number;
}

// GET /public/hospitals -> GetPublicHospitalsResponseModel (PublicHospitalInfo per hospital).
// Platform-wide, opt-in (Hospital.IsPubliclyListed) list — same gating as /public/doctors.
export interface HospitalDto {
  hospitalId: string;
  name?: string | null;
  city?: string | null;
  state?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface HospitalsResponseDto {
  success: boolean;
  hospitals: HospitalDto[];
}

// "Is the doctor generally working this day" only — no granular open-slot list,
// since a public booking is a preferred-date/time request, not a claimed slot.
export interface ShiftDto {
  name?: string | null;
  startTime?: string | null; // "HH:mm:ss"
  endTime?: string | null;
}

export interface AvailabilityDto {
  success: boolean;
  message?: string | null;
  isAvailable: boolean;
  reason?: string | null;
  shifts: ShiftDto[];
}

export interface CreateAppointmentResponseDto {
  success: boolean;
  message?: string | null;
  appointmentId?: string | null;
  patientId?: string | null;
}

// Matches GetPublicDoctorReviewsResponseModel / PublicReviewItem. comment is optional — a
// quick "tap a star" rating has none until (optionally) attached via updateReviewComment.
export interface ReviewDto {
  reviewId: string;
  authorName?: string | null;
  rating: number;
  comment?: string | null;
  helpfulCount: number;
  /** Rated from a finished visit booked on Doctor Dekho. */
  isVisitVerified?: boolean;
  createdAt: string; // ISO
}

export interface ReviewsResponseDto {
  success: boolean;
  message?: string | null;
  reviews: ReviewDto[];
  averageRating: number;
  reviewCount: number;
}

// Body sent to POST /public/doctors/{doctorId}/reviews — matches SubmitDoctorReviewRequestModel.
// DoctorId/IpAddress come from the URL/connection server-side, never sent from here. comment is
// optional — a quick star/emoji tap submits rating-only.
export interface SubmitReviewRequest {
  authorName?: string;
  rating: number;
  comment?: string;
  // Only sent by the post-booking rating flow (already collects a phone number for
  // booking, NOT OTP-verified) — hashed server-side, used as a soft one-rating-per-doctor
  // guard for that flow. Never sent by the anonymous doctor-page quick-rate flow.
  patientMobile?: string;
  // Sent by the visit page after the visit: 1HMS checks it is a finished Doctor Dekho visit with this doctor and marks the rating
  // "Visited through Doctor Dekho".
  appointmentId?: string;
}

export interface SubmitReviewResponseDto {
  success: boolean;
  message?: string | null;
  reviewId?: string | null;
}

// Body sent to PATCH /public/doctors/{doctorId}/reviews/{reviewId} — matches
// UpdateReviewCommentRequestModel. Attaches a comment to an already-submitted rating-only
// review; the reviewId is the only "ownership" proof, same trust model as submitting.
export interface UpdateReviewCommentRequest {
  comment: string;
}

export interface UpdateReviewCommentResponseDto {
  success: boolean;
  message?: string | null;
}

export interface MarkReviewHelpfulResponseDto {
  success: boolean;
  message?: string | null;
  helpfulCount: number;
}

// Body sent to POST /public/appointments — matches PublicBookAppointmentRequestModel.
// HospitalId/IpAddress are resolved server-side by the backend from the API key /
// connection, never sent from here.
export interface CreateAppointmentRequest {
  doctorId: string;
  patient: {
    fullName: string;
    mobile: string;
    age?: number;
    ageUnit?: string;
    sex?: string;
    // Optional — same GuardianName/GuardianRelation fields the hospital-side PatientForm
    // already collects (PatientRegistration.GuardianName/GuardianRelation). guardianRelation
    // is only meaningful (and only sent) alongside a non-empty guardianName.
    guardianName?: string;
    guardianRelation?: string;
  };
  preferredDate: string; // YYYY-MM-DD
  preferredTime?: string; // "HH:mm:ss", optional/non-binding
  reason?: string;
  // Booking-attribution metadata — only knowable client-side.
  referrerUrl?: string;
  utmCampaign?: string;
}
