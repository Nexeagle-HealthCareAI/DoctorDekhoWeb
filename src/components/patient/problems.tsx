import type { TranslationKey } from "@/lib/i18n/dictionaries/en";

// The eight problems people name first. Each stands for one kind of doctor (a specialty id).
export interface Problem { id: string; labelKey: TranslationKey; titleKey: TranslationKey; doctorKey: TranslationKey; hindi: string; path: string }

export const PROBLEMS: Problem[] = [
  { id: "general", labelKey: "problem.fever", titleKey: "problem.fever", doctorKey: "kind.general", hindi: "बुखार", path: "M14 14.800V5a2 2 0 0 0-4 0v9.800a4 4 0 1 0 4 0zM12 9v8" },
  { id: "gastroenterology", labelKey: "problem.stomach", titleKey: "problem.stomachPain", doctorKey: "kind.stomach", hindi: "पेट", path: "M9 3v4c0 2.500-4.500 3.500-4.500 8.500A5 5 0 0 0 9.500 20.500c3 0 3.500-2 6-2 1.500 0 2 1 2 2.500M13 3v2.500c0 2 6.500 2 6.500 7 0 3.500-2.500 6-6 6" },
  { id: "pediatrics", labelKey: "problem.child", titleKey: "problem.childProblems", doctorKey: "kind.child", hindi: "बच्चा", path: "M12 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM5 10c3 2.500 11 2.500 14 0M9 12v5.500L8 22M15 12v5.500l1 4.500M9 17h6" },
  { id: "gynecology", labelKey: "problem.pregnancy", titleKey: "problem.pregnancy", doctorKey: "kind.women", hindi: "गर्भ", path: "M10.500 7a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8 22V11c0-3 5-3 5.500 0 4 .5 4 6.500 0 6.500V22" },
  { id: "orthopedics", labelKey: "problem.bones", titleKey: "problem.bonesJoints", doctorKey: "kind.bone", hindi: "हड्डी", path: "M17 10c.7-.7 1.700 0 2.500 0a2.500 2.500 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.500 2.500 0 1 0-5 0c0 .8.7 1.800 0 2.500l-7 7c-.7.7-1.700 0-2.500 0a2.500 2.500 0 0 0 0 5c.3 0 .5.200.5.5a2.500 2.500 0 1 0 5 0c0-.8-.7-1.800 0-2.500z" },
  { id: "urology", labelKey: "problem.urine", titleKey: "problem.urineStone", doctorKey: "kind.urine", hindi: "पेशाब", path: "M12 3s-6.500 6.500-6.500 11.500a6.500 6.500 0 0 0 13 0C18.500 9.500 12 3 12 3zM9 15a3 3 0 0 0 3 3" },
  { id: "dentistry", labelKey: "problem.teeth", titleKey: "problem.teeth", doctorKey: "kind.dentist", hindi: "दाँत", path: "M12 5.500C10 4 8.500 3.500 7 4 4.500 4.800 4 8 5 11c.8 2.400 1 4 1.500 7 .3 2 2 2.500 2.500.5l1-4c.3-1.300 3.700-1.300 4 0l1 4c.5 2 2.200 1.500 2.500-.5.5-3 .7-4.600 1.500-7 1-3 .5-6.200-2-7-1.500-.5-3 0-5 1.500z" },
  { id: "ophthalmology", labelKey: "problem.eyes", titleKey: "problem.eyes", doctorKey: "kind.eye", hindi: "आँख", path: "M2 12s3.500-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" },
];

export const problemFor = (specialtyId: string) => PROBLEMS.find((p) => p.id === specialtyId);
