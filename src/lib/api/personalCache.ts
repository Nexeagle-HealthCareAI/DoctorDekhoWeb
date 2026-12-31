import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";

/** Answers that belong to one person: profile, family, health papers. Phones are shared here, so these must never outlive the login. */
export function isPersonal(key: QueryKey): boolean {
  const [area, what] = key;
  return area === "family-members" || area === "health-locker" || (area === "patient-auth" && what !== "mine");
}

/** Forget them when somebody logs in or out, so the next person never sees the last person's family. */
export function forgetPersonal(client: QueryClient) {
  client.removeQueries({ predicate: (q) => isPersonal(q.queryKey) });
}

/** What may be saved on the phone between visits: finished answers, and nothing personal. */
export const maySaveOnPhone = (q: Query) => q.state.status === "success" && !isPersonal(q.queryKey);
