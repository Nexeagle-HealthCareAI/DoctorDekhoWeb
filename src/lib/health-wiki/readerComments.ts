// Readers' comments under a live article. Anyone comments with a name and it shows at once; nothing is ever removed.
// The rules below repeat the backend's (ReaderCommentRules.cs) so a reader hears about a problem before sending. The backend decides.

export interface ReaderReply {
  id: string;
  name: string;
  /** Who the person is to this article. */
  role: "AUTHOR" | "COAUTHOR" | "REVIEWER";
  body: string;
  createdAt: string;
  /** Taken down by the NexEagle team. Readers never get such a reply; the article's people see it marked. */
  takenDown?: boolean;
  takenDownReason?: string | null;
}

export interface ReaderComment {
  id: string;
  name: string;
  body: string;
  createdAt: string;
  /** Stopped by the words check until one of the article's people allows it. Readers never get these. */
  held: boolean;
  replies: ReaderReply[];
  // For the article's people only.
  articleSlug?: string | null;
  articleTitle?: string | null;
  articleType?: string | null;
  /** Reports nobody has looked at yet. */
  newReports?: number | null;
  /** Taken down by the NexEagle team: readers no longer see it. */
  takenDown?: boolean;
  takenDownReason?: string | null;
}

export interface ReaderCommentsData {
  /** False when the author switched comments off: what is there stays, nothing new is taken. */
  open: boolean;
  comments: ReaderComment[];
  /** The article's people: held comments and comments with new reports. */
  waiting?: number;
}

export const NAME_MIN = 2;
export const NAME_MAX = 60;
export const BODY_MIN = 3;
export const BODY_MAX = 1000;
export const NO_CONTACT_DETAILS = "Comments cannot contain web addresses, email addresses or phone numbers.";
export const REPLY_ROLE_LABEL: Record<ReaderReply["role"], string> = { AUTHOR: "Author", COAUTHOR: "Co-author", REVIEWER: "Reviewing doctor" };

const LINK = /https?:\/\/|www\.|\b[a-z0-9-]{2,}\s*(\.|\[dot\]|\(dot\))\s*(com|in|org|net|co|io|info|biz|xyz|me|ly|app|shop|online|site|link|live|store|club|top|ru|cn)\b|[^\s@]+@[^\s@]+\.[a-z]{2,}|\bt\.me\b|\bwa\.me\b/i;
const PHONE = /(\d[\s\-().]*){10,}/;

export const hasContactDetail = (text: string) => LINK.test(text) || PHONE.test(text);

/** What is wrong with a comment before it is sent, or null when it can go. */
export function commentProblem(name: string, body: string): string | null {
  const n = name.replace(/\s+/g, " ").trim();
  const b = body.trim();
  if (n.length < NAME_MIN || n.length > NAME_MAX) return `Enter your name (${NAME_MIN} to ${NAME_MAX} letters).`;
  if (b.length < BODY_MIN) return "Write your comment first.";
  if (b.length > BODY_MAX) return `Keep your comment under ${BODY_MAX.toLocaleString("en-IN")} characters.`;
  if (hasContactDetail(n) || hasContactDetail(b)) return NO_CONTACT_DETAILS;
  return null;
}
