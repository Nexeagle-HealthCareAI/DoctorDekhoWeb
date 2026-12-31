"use client";

import { useRef, useState } from "react";
import Eagle from "@/components/patient/vita/Eagle";
import { toast } from "sonner";
import ProfileShell, { Loading, LoginNeeded } from "@/components/patient/ProfileShell";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { useHealthLocker, type HealthLockerDocument, type LockerScope } from "@/hooks/useHealthLocker";
import { FileText, Upload, Trash2, LogIn, ShieldCheck, Stethoscope, User, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useFamilyMembers } from "@/hooks/useFamilyMembers";

const DOCUMENT_TYPES = ["Prescription", "Lab Report", "X-ray / Scan", "Discharge Summary", "Vaccination Record", "Other"];

/** "Dr. Rao · Rao Clinic, Lucknow · 01 Sep 2026" — the visit a record is from, whether it is a booking here or a doctor added by hand. */
const visitLine = (d: HealthLockerDocument) => {
  const doctor = d.externalDoctorName ?? d.doctorName;
  const place = d.externalDoctorName ? [d.externalClinicName, d.externalLocation].filter(Boolean).join(", ") : d.hospitalName;
  return [doctor, place, d.visitDate ? formatDate(d.visitDate) : null].filter(Boolean).join(" · ");
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default function HealthLockerClient() {
  const { isLoggedIn, isLoading: authLoading, appointments } = usePatientAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { members } = useFamilyMembers(isLoggedIn);
  // Whose records to show: ?member=me, ?member=<id> for a family member of this account, otherwise everyone's.
  const requested = useSearchParams().get("member");
  const scope: LockerScope = requested === "me" ? "me" : requested && members.some((m) => m.memberId === requested) ? requested : "all";
  const { documents, isLoading, upload, remove } = useHealthLocker(isLoggedIn, scope);
  const nameOf = (id?: string | null) => members.find((m) => m.memberId === id);

  // Whose record is being added, and which visit it is from. Starts on whoever is being looked at.
  const [forMember, setForMember] = useState<string>("");
  const ownerId = scope !== "all" && scope !== "me" ? scope : forMember;
  const who = nameOf(ownerId);
  const [visit, setVisit] = useState<"none" | "appointment" | "other">("none");
  const [apptId, setApptId] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [location, setLocation] = useState("");
  const [visitDate, setVisitDate] = useState("");

  const [documentType, setDocumentType] = useState(DOCUMENT_TYPES[0]);
  const [notes, setNotes] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (authLoading) return <ProfileShell><Loading /></ProfileShell>;
  if (!isLoggedIn) return <LoginNeeded title="Health Locker" text="Log in to keep prescriptions and reports for you and your family." next="/profile/health-locker" />;

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error("Please select a file first.");
      return;
    }
    if (visit === "appointment" && !apptId) return toast.error("Choose the visit, or pick another option.");
    if (visit === "other" && !doctorName.trim()) return toast.error("Enter the doctor's name.");
    const result = await upload.mutateAsync({
      file: selectedFile,
      documentType,
      notes: notes || undefined,
      target: {
        memberId: ownerId || null,
        apptId: visit === "appointment" ? apptId : null,
        external: visit === "other" ? { doctorName, clinicName, location } : null,
        visitDate: visit === "other" && visitDate ? visitDate : null,
      },
    });
    if (result.success) {
      toast.success(who ? `Saved to ${who.firstName}'s records.` : "Document saved to your Health Locker.");
      setSelectedFile(null);
      setNotes("");
      setDocumentType(DOCUMENT_TYPES[0]);
      setVisit("none"); setApptId(""); setDoctorName(""); setClinicName(""); setLocation(""); setVisitDate("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } else {
      toast.error(result.message || "Could not upload the document.");
    }
  };

  const handleDelete = async (documentId: string) => {
    const result = await remove.mutateAsync(documentId);
    if (result.success) {
      toast.success("Document removed.");
    } else {
      toast.error(result.message || "Could not delete the document.");
    }
  };

  return (
    <ProfileShell>
        <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] md:text-[26px] text-dd-ink mb-1">Health Locker</h1>
        <p className="text-sm text-dd-dim mb-5">
          Keep prescriptions, lab reports and other medical documents for you and your family, and link each one to the doctor visit it came from.
        </p>

        {members.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6" role="tablist" aria-label="Whose records">
            {[{ key: "all", label: "Everyone" }, { key: "me", label: "Me" }, ...members.map((m) => ({ key: m.memberId, label: m.firstName }))].map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={scope === t.key}
                onClick={() => router.replace(t.key === "all" ? pathname : `${pathname}?member=${t.key}`)}
                className={`min-h-[44px] px-4 rounded-[10px] text-sm font-semibold border ${scope === t.key ? "bg-dd-teal text-white border-dd-teal" : "bg-white text-dd-text border-dd-line hover:border-dd-teal hover:text-dd-teal"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Upload card */}
        <div className="bg-white rounded-[14px] p-5 mb-6 border border-dd-line space-y-4">
          <div>
            <label htmlFor="hl-for" className="block text-sm font-semibold text-dd-ink mb-1.5">This record is for</label>
            {scope !== "all" && scope !== "me" ? (
              <p id="hl-for" className="text-sm font-semibold text-dd-ink">{who ? `${who.fullName} (${who.relation})` : ""}</p>
            ) : (
              <select id="hl-for" value={forMember} onChange={(e) => setForMember(e.target.value)} className="w-full h-[50px] rounded-[10px] border-[1.5px] border-dd-edge bg-white px-3 text-base font-medium text-dd-ink focus:outline-none focus:ring-2 focus:ring-dd-teal focus:border-dd-teal">
                <option value="">Me</option>
                {members.map((m) => <option key={m.memberId} value={m.memberId}>{m.fullName} ({m.relation})</option>)}
              </select>
            )}
            {members.length === 0 && (
              <p className="text-[13px] text-dd-dim mt-1.5">Keeping records for your child or parent too? <Link href="/profile/family" className="font-semibold text-dd-teal hover:underline">Add a family member</Link></p>
            )}
          </div>

          <div>
            <label htmlFor="hl-visit" className="block text-sm font-semibold text-dd-ink mb-1.5">Doctor visit <span className="font-normal normal-case text-dd-dim">(optional)</span></label>
            <select id="hl-visit" value={visit} onChange={(e) => setVisit(e.target.value as typeof visit)} className="w-full h-[50px] rounded-[10px] border-[1.5px] border-dd-edge bg-white px-3 text-base font-medium text-dd-ink focus:outline-none focus:ring-2 focus:ring-dd-teal focus:border-dd-teal">
              <option value="none">Not linked to a visit</option>
              {appointments.length > 0 && <option value="appointment">A visit from my appointments</option>}
              <option value="other">A doctor who is not listed here</option>
            </select>
          </div>

          {visit === "appointment" && (
            <div>
              <label htmlFor="hl-appt" className="block text-sm font-semibold text-dd-ink mb-1.5">Which visit</label>
              <select id="hl-appt" value={apptId} onChange={(e) => setApptId(e.target.value)} className="w-full h-[50px] rounded-[10px] border-[1.5px] border-dd-edge bg-white px-3 text-base font-medium text-dd-ink focus:outline-none focus:ring-2 focus:ring-dd-teal focus:border-dd-teal">
                <option value="">Choose a visit</option>
                {appointments.map((a) => (
                  <option key={a.appointmentId} value={a.appointmentId}>{`${a.doctorName} · ${a.hospitalName} · ${formatDate(a.apptDate)}`}</option>
                ))}
              </select>
            </div>
          )}

          {visit === "other" && (
            <fieldset className="space-y-4 rounded-[14px] border border-dd-line bg-dd-ground p-4">
              <legend className="px-1 text-[13px] font-semibold text-dd-dim">Add the doctor</legend>
              <div>
                <label htmlFor="hl-doc" className="block text-sm font-semibold text-dd-ink mb-1.5">Doctor&apos;s name</label>
                <input id="hl-doc" value={doctorName} maxLength={200} onChange={(e) => setDoctorName(e.target.value)} className="w-full h-[50px] rounded-[10px] border-[1.5px] border-dd-edge bg-white px-3 text-base font-medium text-dd-ink focus:outline-none focus:ring-2 focus:ring-dd-teal focus:border-dd-teal" placeholder="For example: Dr. Rao" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="hl-clinic" className="block text-sm font-semibold text-dd-ink mb-1.5">Clinic or hospital <span className="font-normal normal-case text-dd-dim">(optional)</span></label>
                  <input id="hl-clinic" value={clinicName} maxLength={200} onChange={(e) => setClinicName(e.target.value)} className="w-full h-[50px] rounded-[10px] border-[1.5px] border-dd-edge bg-white px-3 text-base font-medium text-dd-ink focus:outline-none focus:ring-2 focus:ring-dd-teal focus:border-dd-teal" />
                </div>
                <div>
                  <label htmlFor="hl-loc" className="block text-sm font-semibold text-dd-ink mb-1.5">Location <span className="font-normal normal-case text-dd-dim">(optional)</span></label>
                  <input id="hl-loc" value={location} maxLength={300} onChange={(e) => setLocation(e.target.value)} className="w-full h-[50px] rounded-[10px] border-[1.5px] border-dd-edge bg-white px-3 text-base font-medium text-dd-ink focus:outline-none focus:ring-2 focus:ring-dd-teal focus:border-dd-teal" placeholder="Area and city" />
                </div>
              </div>
              <div>
                <label htmlFor="hl-date" className="block text-sm font-semibold text-dd-ink mb-1.5">Date of visit <span className="font-normal normal-case text-dd-dim">(optional)</span></label>
                <input id="hl-date" type="date" value={visitDate} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setVisitDate(e.target.value)} className="w-full h-[50px] rounded-[10px] border-[1.5px] border-dd-edge bg-white px-3 text-base font-medium text-dd-ink focus:outline-none focus:ring-2 focus:ring-dd-teal focus:border-dd-teal sm:w-56" />
              </div>
            </fieldset>
          )}

          <div>
            <label className="block text-sm font-semibold text-dd-ink mb-1.5">Document type</label>
            <select
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              className="w-full h-[50px] rounded-[10px] border-[1.5px] border-dd-edge bg-white px-3 text-base font-medium text-dd-ink focus:outline-none focus:ring-2 focus:ring-dd-teal focus:border-dd-teal"
            >
              {DOCUMENT_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-dd-ink mb-1.5">File</label>
            <label className="flex flex-col items-center gap-2 border-2 border-dashed border-dd-line hover:border-dd-teal rounded-xl p-5 text-sm text-dd-text cursor-pointer bg-dd-ground">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/*"
                className="hidden"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              />
              <Upload className="w-5 h-5 text-dd-dim" />
              <span>{selectedFile ? selectedFile.name : "Tap to choose a file (PDF or image)"}</span>
            </label>
          </div>

          <div>
            <label className="block text-sm font-semibold text-dd-ink mb-1.5">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="e.g. Annual checkup, Dr. Sharma's clinic"
              className="w-full rounded-xl border border-dd-line px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-dd-teal focus:border-dd-teal"
            />
          </div>

          <button
            onClick={handleUpload}
            disabled={upload.isPending || !selectedFile}
            className="w-full h-[52px] rounded-xl bg-dd-teal text-white font-bold text-sm hover:bg-dd-deep disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {upload.isPending ? "Uploading..." : "Save to Health Locker"}
          </button>
        </div>

        {/* Documents list */}
        {isLoading ? (
          <div className="flex justify-center py-10">
            <div className="w-6 h-6 border-2 border-dd-teal border-t-dd-teal rounded-full animate-spin" />
          </div>
        ) : documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-12 bg-white rounded-[14px] border border-dashed border-dd-line px-6">
            <span className="vita-peek mb-2">
              <span className="vita-peek-eagle block">
                <Eagle mood="wave" size={96} />
              </span>
            </span>
            <p className="text-sm text-dd-dim">No documents saved yet.</p>
          </div>
        ) : (
          <div className="bg-white rounded-[14px] border border-dd-line overflow-hidden">
            {documents.map((doc) => (
              <div key={doc.documentId} className="flex items-center gap-3 p-4 border-b border-dd-line last:border-b-0">
                <div className="w-10 h-10 rounded-xl bg-dd-ground flex items-center justify-center text-dd-dim shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <a
                  href={doc.storageUrl ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1"
                >
                  <p className="text-sm font-semibold text-dd-ink truncate">{doc.fileName || doc.documentType || "Document"}</p>
                  <p className="text-sm text-dd-dim">
                    {doc.documentType && <span>{doc.documentType} · </span>}
                    {formatDate(doc.uploadedAt)}
                  </p>
                  {visitLine(doc) && (
                    <p className="text-sm text-dd-dim mt-0.5 flex items-center gap-1 min-w-0">
                      <Stethoscope className="w-3 h-3 shrink-0" aria-hidden="true" /> <span className="truncate">{visitLine(doc)}</span>
                    </p>
                  )}
                  {members.length > 0 && (
                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-dd-tint text-sm font-semibold text-dd-teal">
                      {doc.memberId ? <Users className="w-3 h-3" aria-hidden="true" /> : <User className="w-3 h-3" aria-hidden="true" />}
                      {nameOf(doc.memberId)?.fullName ?? "Me"}
                    </span>
                  )}
                </a>
                <button
                  onClick={() => handleDelete(doc.documentId)}
                  disabled={remove.isPending}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-dd-dim hover:text-red-500 hover:bg-red-50 shrink-0"
                  aria-label="Delete document"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
    </ProfileShell>
  );
}
