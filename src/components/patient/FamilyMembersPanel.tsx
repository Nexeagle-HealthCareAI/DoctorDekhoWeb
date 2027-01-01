"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { usePatientAuth } from "@/hooks/usePatientAuth";
import { BLOOD_GROUPS } from "@/hooks/usePatientProfile";
import { RELATIONS, useFamilyMembers, type FamilyMember, type FamilyMemberInput } from "@/hooks/useFamilyMembers";
import { setBookFor } from "@/lib/bookFor";
import { useTranslation } from "@/lib/i18n/I18nContext";
import type { TranslationKey } from "@/lib/i18n/dictionaries/en";
import { Loading, PageTitle } from "./ProfileShell";

const FIELD = "h-[50px] w-full min-w-0 rounded-[10px] border-[1.5px] border-dd-edge bg-white px-3 text-base font-medium text-dd-ink focus:outline-none focus:ring-2 focus:ring-dd-teal";
const LABEL = "mb-1.5 block text-sm font-semibold text-dd-ink";
const OUTLINE = "inline-flex h-11 shrink-0 items-center justify-center rounded-[10px] border-[1.5px] border-dd-teal bg-white px-3.5 text-sm font-semibold text-dd-deep";
const LINK = "min-h-[44px] inline-flex items-center text-sm font-semibold text-dd-teal underline underline-offset-[3px]";
const relationKey = (r: string) => `relation.${r}` as TranslationKey;
const unitKey = { Y: "family.years", M: "family.months", D: "family.days" } as const;

const blankInput = (): FamilyMemberInput => ({ firstName: "", lastName: null, relation: "Mother", age: null, ageUnit: "Y", sex: null, bloodGroup: null, allergies: null });
const toInput = (m: FamilyMember): FamilyMemberInput => ({
  firstName: m.firstName, lastName: m.lastName, relation: m.relation, age: m.age, ageUnit: m.ageUnit ?? (m.age != null ? "Y" : null),
  sex: m.sex, bloodGroup: m.bloodGroup, allergies: m.allergies,
});

function MemberForm({ member, onDone, canCancel = true }: { member?: FamilyMember; onDone: () => void; canCancel?: boolean }) {
  const { t } = useTranslation();
  const { save } = useFamilyMembers(false);
  const [v, setV] = useState<FamilyMemberInput>(member ? toInput(member) : blankInput());
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof FamilyMemberInput>(k: K, value: FamilyMemberInput[K]) => setV((x) => ({ ...x, [k]: value }));
  const blank = (s: string) => (s.trim() === "" ? null : s);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (v.firstName.trim() === "") return setError(t("booking.errorNameRequired"));
    if (v.age != null && (v.age < 0 || v.age > 120)) return setError(t("booking.errorAgeRequired"));
    setError(null);
    save.mutate(
      { memberId: member?.memberId, input: { ...v, firstName: v.firstName.trim(), lastName: v.lastName?.trim() || null, ageUnit: v.age != null ? v.ageUnit ?? "Y" : null } },
      { onSuccess: () => { toast.success(member ? "Saved." : "Family member added."); onDone(); }, onError: (err) => setError(err instanceof Error ? err.message : "Could not save. Try again.") },
    );
  };

  return (
    <form onSubmit={submit} noValidate aria-label={member ? "Edit family member" : "Add family member"} className="flex flex-col gap-3.5 rounded-[14px] border border-dd-line bg-white p-4">
      <h2 className="font-sans text-base font-bold tracking-normal">{member ? member.fullName : t("family.add")}</h2>
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="fm-first" className={LABEL}>{t("family.firstName")}</label>
          <input id="fm-first" className={FIELD} value={v.firstName} maxLength={100} onChange={(e) => set("firstName", e.target.value)} />
        </div>
        <div>
          <label htmlFor="fm-last" className={LABEL}>{t("family.lastName")}</label>
          <input id="fm-last" className={FIELD} value={v.lastName ?? ""} maxLength={100} onChange={(e) => set("lastName", blank(e.target.value))} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="fm-age" className={LABEL}>{t("booking.age")}</label>
          <div className="flex gap-1.5">
            <input id="fm-age" type="number" inputMode="numeric" min={0} max={120} className={`${FIELD} px-2`} value={v.age ?? ""} onChange={(e) => set("age", e.target.value === "" ? null : Number(e.target.value))} />
            <select aria-label={t("family.ageUnit")} className={`${FIELD} px-1 text-sm`} value={v.ageUnit ?? "Y"} onChange={(e) => set("ageUnit", e.target.value as FamilyMemberInput["ageUnit"])}>
              {(["Y", "M", "D"] as const).map((k) => <option key={k} value={k}>{t(unitKey[k])}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="fm-relation" className={LABEL}>{t("family.theyAre")}</label>
          <select id="fm-relation" className={FIELD} value={v.relation} onChange={(e) => set("relation", e.target.value)}>
            {RELATIONS.map((r) => <option key={r} value={r}>{t(relationKey(r))}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="fm-sex" className={LABEL}>{t("booking.patientIs")}</label>
        <select id="fm-sex" className={FIELD} value={v.sex ?? ""} onChange={(e) => set("sex", (e.target.value || null) as FamilyMemberInput["sex"])}>
          <option value="">{t("family.choose")}</option>
          <option value="Female">{t("booking.sexFemale")}</option>
          <option value="Male">{t("booking.sexMale")}</option>
          <option value="Other">{t("booking.sexOther")}</option>
        </select>
      </div>
      <details open={!!member && !!(member.bloodGroup || member.allergies)}>
        <summary className={`${LINK} cursor-pointer`}>{t("family.more")}</summary>
        <div className="flex flex-col gap-3.5 pt-1.5">
          <div>
            <label htmlFor="fm-blood" className={LABEL}>{t("family.blood")}</label>
            <select id="fm-blood" className={FIELD} value={v.bloodGroup ?? ""} onChange={(e) => set("bloodGroup", e.target.value || null)}>
              <option value="">{t("family.notSure")}</option>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="fm-allergies" className={LABEL}>{t("family.allergies")}</label>
            <input id="fm-allergies" className={FIELD} value={v.allergies ?? ""} maxLength={500} onChange={(e) => set("allergies", blank(e.target.value))} />
          </div>
        </div>
      </details>
      {error && <p role="alert" className="text-sm font-semibold text-[#a3301a]">{error}</p>}
      <button type="submit" disabled={save.isPending} className="h-[52px] rounded-xl bg-dd-teal font-semibold text-white disabled:opacity-60">{save.isPending ? t("family.saving") : t("family.save")}</button>
      {canCancel && <button type="button" onClick={onDone} disabled={save.isPending} className={`${LINK} self-center`}>{t("family.cancel")}</button>}
    </form>
  );
}

function MemberCard({ m, onEdit }: { m: FamilyMember; onEdit: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { remove } = useFamilyMembers(false);
  const [confirming, setConfirming] = useState(false);
  const facts = [t(relationKey(m.relation)), m.age != null ? `${m.age} ${t(unitKey[m.ageUnit ?? "Y"])}` : null].filter(Boolean).join(", ");

  const doRemove = () =>
    remove.mutate(m.memberId, {
      onSuccess: () => toast.success(`${m.firstName} was removed.`),
      onError: (err) => { setConfirming(false); toast.error(err instanceof Error ? err.message : "Could not remove. Try again."); },
    });

  return (
    <li className="rounded-[14px] border border-dd-line bg-white px-4 py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-bold">{m.fullName}</p>
          <p className="text-sm text-dd-dim">{facts}</p>
          {m.allergies && <p className="text-sm text-dd-text">{t("family.allergies")}: {m.allergies}</p>}
        </div>
        <button type="button" onClick={() => { setBookFor({ id: m.memberId, name: m.firstName }); router.push("/"); }} className={OUTLINE}>{t("family.bookFor", { name: m.firstName })}</button>
      </div>
      <div className="-mb-2 mt-0.5 flex flex-wrap items-center gap-x-5">
        <Link href={`/profile/health-locker?member=${m.memberId}`} className={LINK}>{t("family.records")}{m.documentCount > 0 ? ` (${m.documentCount})` : ""}</Link>
        <button type="button" onClick={onEdit} className={LINK}>{t("family.edit")}</button>
        {!confirming ? (
          <button type="button" onClick={() => setConfirming(true)} aria-label={`${t("family.remove")} ${m.firstName}`} className={LINK}>{t("family.remove")}</button>
        ) : (
          <span role="alert" className="flex flex-wrap items-center gap-x-4 text-sm">
            {m.documentCount > 0 ? t("family.removeWith", { name: m.firstName, n: m.documentCount }) : t("family.removeAsk", { name: m.firstName })}
            <button type="button" onClick={doRemove} disabled={remove.isPending} className="min-h-[44px] font-semibold text-[#a3301a] underline underline-offset-[3px]">{t("family.yesRemove")}</button>
            <button type="button" onClick={() => setConfirming(false)} disabled={remove.isPending} className={LINK}>{t("family.no")}</button>
          </span>
        )}
      </div>
    </li>
  );
}

/** The people this account books for: saved once, then one press to book. Each also has their own health records. */
export default function FamilyMembersPanel() {
  const { t } = useTranslation();
  const { isLoggedIn } = usePatientAuth();
  const { members, max, isLoading } = useFamilyMembers(isLoggedIn);
  // "new" while adding, a member id while editing one, null otherwise
  const [open, setOpen] = useState<string | null>(null);
  const adding = open === "new" || (!isLoading && members.length === 0);

  return (
    <section aria-label={t("nav.family")}>
      <PageTitle sub={t("family.sub")}>{t("nav.family")}</PageTitle>
      {isLoading ? <Loading /> : (
        <div className="flex flex-col gap-2.5">
          {members.length > 0 && (
            <ul className="flex flex-col gap-2.5">
              {members.map((m) => m.memberId === open ? <li key={m.memberId}><MemberForm member={m} onDone={() => setOpen(null)} /></li> : <MemberCard key={m.memberId} m={m} onEdit={() => setOpen(m.memberId)} />)}
            </ul>
          )}
          {adding ? <MemberForm key={`new-${members.length}`} canCancel={members.length > 0} onDone={() => setOpen(null)} /> : members.length < max && open === null && (
            <button type="button" onClick={() => setOpen("new")} className="flex h-[52px] items-center justify-center rounded-xl border-[1.5px] border-dd-teal bg-white font-semibold text-dd-deep">{t("family.add")}</button>
          )}
          <Link href="/profile" className={`${LINK} self-start`}>{t("family.yourAccount")}</Link>
        </div>
      )}
    </section>
  );
}
