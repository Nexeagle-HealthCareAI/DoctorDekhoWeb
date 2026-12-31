"use client";

import { useState } from "react";
import { Cake, Droplet, Mail, Pencil, User, Users } from "lucide-react";
import { toast } from "sonner";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { BLOOD_GROUPS, usePatientProfile, useSavePatientProfile, type PatientProfile, type PatientProfileInput } from "@/hooks/usePatientProfile";

const FIELD = "h-[50px] w-full rounded-[10px] border-[1.5px] border-dd-edge bg-white px-3 text-base font-medium text-dd-ink focus:outline-none focus:ring-2 focus:ring-dd-teal";
const LABEL = "mb-1.5 block text-sm font-semibold text-dd-ink";
const UNIT_LABEL = { Y: "Years", M: "Months", D: "Days" } as const;

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-4 p-5 border-b border-dd-line last:border-b-0">
      <div className="w-10 h-10 rounded-xl bg-dd-ground flex items-center justify-center text-dd-dim shrink-0">{icon}</div>
      <div className="min-w-0">
        <span className="block text-sm font-semibold text-dd-dim">{label}</span>
        <span className="block font-semibold text-dd-ink text-sm break-words">{value}</span>
      </div>
    </div>
  );
}

/** An older record may only have one full name: its first word is the first name, the rest the last name. */
const splitName = (p?: PatientProfile): [string, string | null] => {
  if (p?.firstName) return [p.firstName, p.lastName ?? null];
  const full = (p?.fullName ?? "").trim();
  const i = full.indexOf(" ");
  return i < 0 ? [full, null] : [full.slice(0, i), full.slice(i + 1).trim() || null];
};

const asInput = (p?: PatientProfile): PatientProfileInput => ({
  firstName: splitName(p)[0],
  lastName: splitName(p)[1],
  bloodGroup: p?.bloodGroup ?? null,
  age: p?.age ?? null,
  ageUnit: (p?.ageUnit as PatientProfileInput["ageUnit"]) ?? (p?.age != null ? "Y" : null),
  sex: (p?.sex as PatientProfileInput["sex"]) ?? null,
  email: p?.email ?? null,
  guardianName: p?.guardianName ?? null,
  guardianRelation: p?.guardianRelation ?? null,
});

function EditForm({ initial, onDone }: { initial: PatientProfileInput; onDone: () => void }) {
  const save = useSavePatientProfile();
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof PatientProfileInput>(k: K, value: PatientProfileInput[K]) => setV((x) => ({ ...x, [k]: value }));
  const blank = (s: string) => (s.trim() === "" ? null : s);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (v.firstName.trim().length < 1) return setError("Enter your first name.");
    if (v.age != null && (v.age < 0 || v.age > 120)) return setError("Age must be between 0 and 120.");
    setError(null);
    save.mutate(
      { ...v, firstName: v.firstName.trim(), lastName: v.lastName?.trim() || null, ageUnit: v.age != null ? v.ageUnit ?? "Y" : null },
      { onSuccess: () => { toast.success("Your details are saved."); onDone(); }, onError: (err) => setError(err instanceof Error ? err.message : "Could not save. Try again.") },
    );
  };

  return (
    <form onSubmit={submit} noValidate aria-label="Edit personal information" className="bg-white rounded-[14px] border border-dd-line p-5 sm:p-6 space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="pi-first" className={LABEL}>First name</label>
          <input id="pi-first" className={FIELD} value={v.firstName} maxLength={100} autoComplete="given-name" onChange={(e) => set("firstName", e.target.value)} />
        </div>
        <div>
          <label htmlFor="pi-last" className={LABEL}>Last name <span className="font-normal normal-case text-dd-dim">(optional)</span></label>
          <input id="pi-last" className={FIELD} value={v.lastName ?? ""} maxLength={100} autoComplete="family-name" onChange={(e) => set("lastName", blank(e.target.value))} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="pi-age" className={LABEL}>Age</label>
          <div className="flex gap-2">
            <input id="pi-age" type="number" inputMode="numeric" min={0} max={120} className={FIELD} value={v.age ?? ""} onChange={(e) => set("age", e.target.value === "" ? null : Number(e.target.value))} />
            <select aria-label="Age unit" className={`${FIELD} w-32`} value={v.ageUnit ?? "Y"} onChange={(e) => set("ageUnit", e.target.value as PatientProfileInput["ageUnit"])}>
              {Object.entries(UNIT_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="pi-sex" className={LABEL}>Sex</label>
          <select id="pi-sex" className={FIELD} value={v.sex ?? ""} onChange={(e) => set("sex", (e.target.value || null) as PatientProfileInput["sex"])}>
            <option value="">Prefer not to say</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="pi-blood" className={LABEL}>Blood group <span className="font-normal normal-case text-dd-dim">(optional)</span></label>
          <select id="pi-blood" className={FIELD} value={v.bloodGroup ?? ""} onChange={(e) => set("bloodGroup", e.target.value || null)}>
            <option value="">Not sure</option>
            {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pi-email" className={LABEL}>Email <span className="font-normal normal-case text-dd-dim">(optional)</span></label>
          <input id="pi-email" type="email" className={FIELD} value={v.email ?? ""} maxLength={200} autoComplete="email" onChange={(e) => set("email", blank(e.target.value))} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="pi-guardian" className={LABEL}>Guardian name <span className="font-normal normal-case text-dd-dim">(optional)</span></label>
          <input id="pi-guardian" className={FIELD} value={v.guardianName ?? ""} maxLength={200} onChange={(e) => set("guardianName", blank(e.target.value))} />
        </div>
        <div>
          <label htmlFor="pi-relation" className={LABEL}>Relation <span className="font-normal normal-case text-dd-dim">(optional)</span></label>
          <input id="pi-relation" className={FIELD} value={v.guardianRelation ?? ""} maxLength={50} placeholder="For example: father" onChange={(e) => set("guardianRelation", blank(e.target.value))} />
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={save.isPending} className="px-6 py-2.5 rounded-xl bg-dd-teal text-white font-bold text-sm hover:bg-dd-deep disabled:opacity-60">
          {save.isPending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onDone} disabled={save.isPending} className="px-6 py-2.5 rounded-xl bg-white border border-dd-line text-dd-text font-bold text-sm hover:bg-dd-ground">Cancel</button>
      </div>
    </form>
  );
}

/** The person's own details, with Edit and Save. Shown on its own page and, on large screens, as the profile page's first section. */
export default function PersonalInformationPanel() {
  const { isLoggedIn } = usePatientAuth();
  const { data: profile, isLoading } = usePatientProfile(isLoggedIn);
  const [editing, setEditing] = useState(false);
  const hasDetails = !!profile?.fullName;
  const ageSex = [profile?.age != null ? `${profile.age} ${profile.ageUnit ? UNIT_LABEL[profile.ageUnit as keyof typeof UNIT_LABEL] ?? profile.ageUnit : "Years"}` : null, profile?.sex].filter(Boolean).join(" · ");

  return (
    <section aria-labelledby="pi-title">
      <div className="flex items-start justify-between gap-3 mb-6">
        <div>
          <h1 id="pi-title" className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] md:text-[26px] text-dd-ink mb-1">Personal Information</h1>
          <p className="text-sm text-dd-dim">Your basic details. You can change them any time.</p>
        </div>
        {!editing && !isLoading && (
          <button type="button" onClick={() => setEditing(true)} className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-dd-line text-sm font-bold text-dd-text hover:border-dd-teal hover:text-dd-teal">
            <Pencil className="w-4 h-4" aria-hidden="true" /> {hasDetails ? "Edit" : "Add details"}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-4 border-dd-teal border-t-dd-teal rounded-full animate-spin" />
        </div>
      ) : editing ? (
        <EditForm initial={asInput(profile)} onDone={() => setEditing(false)} />
      ) : !hasDetails ? (
        <div className="flex flex-col items-center justify-center text-center py-16 bg-white rounded-[14px] border border-dashed border-dd-line px-6">
          <div className="w-16 h-16 rounded-full bg-dd-ground flex items-center justify-center mb-4 border border-dd-line">
            <User className="w-7 h-7 text-dd-edge" />
          </div>
          <h3 className="font-display font-bold text-lg text-dd-ink mb-2">Nothing on file yet</h3>
          <p className="text-sm text-dd-dim max-w-sm mb-5">Add your name and a few details. They are filled in for you when you book.</p>
          <button type="button" onClick={() => setEditing(true)} className="px-6 py-2.5 rounded-xl bg-dd-teal text-white font-bold text-sm hover:bg-dd-deep">Add details</button>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-[14px] border border-dd-line overflow-hidden">
            <Row icon={<User className="w-5 h-5" />} label="First Name" value={splitName(profile)[0]} />
            {splitName(profile)[1] && <Row icon={<User className="w-5 h-5" />} label="Last Name" value={splitName(profile)[1]!} />}
            {profile!.bloodGroup && <Row icon={<Droplet className="w-5 h-5" />} label="Blood Group" value={profile!.bloodGroup} />}
            {ageSex && <Row icon={<Cake className="w-5 h-5" />} label="Age / Sex" value={ageSex} />}
            {profile!.email && <Row icon={<Mail className="w-5 h-5" />} label="Email" value={profile!.email} />}
            {profile!.guardianName && (
              <Row icon={<Users className="w-5 h-5" />} label="Guardian" value={`${profile!.guardianRelation ? profile!.guardianRelation + " " : ""}${profile!.guardianName}`} />
            )}
          </div>
          <p className="text-[13px] text-dd-dim mt-5 max-w-md">
            {profile!.source === "BOOKING"
              ? "These come from your latest booking. Press Edit and Save to keep your own copy on this account."
              : "Saved on your Doctor Dekho account. Hospitals keep their own records of your visits; changing these does not change them."}
          </p>
        </>
      )}
    </section>
  );
}
