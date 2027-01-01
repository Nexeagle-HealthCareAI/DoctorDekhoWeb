import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { splitCitations, youtubeEmbedUrl, youtubeId } from "@/lib/health-wiki/embeds";

// Article text is written by outside contributors, so it is never trusted. react-markdown builds
// React elements (no innerHTML), rehype-sanitize drops anything outside a small allow-list, and
// images and links are limited to https. A <script>, an onerror handler or a javascript: link in
// the source simply does not reach the page.
//
// Three things are drawn by this file itself, from plain markdown the writer's editor saves:
//  - a picture with a title, ![alt](address "caption"), gets its caption under it;
//  - a line that is only a YouTube address becomes the video (the only frame this page ever makes, and only for youtube-nocookie.com);
//  - a mark such as [2] becomes a link to reference 2, when the article has that many references.
const schema = {
  ...defaultSchema,
  protocols: { ...defaultSchema.protocols, href: ["http", "https", "mailto"], src: ["https"] },
};

const isLocalOrHttps = (src: string) => src.startsWith("/") ? !src.startsWith("//") : src.startsWith("https://");

type HastNode = { type?: string; tagName?: string; value?: string; properties?: Record<string, unknown>; children?: HastNode[] };

/** The one element a paragraph holds, ignoring blank text around it. Null when it holds anything else. */
function onlyChild(node: HastNode | undefined): HastNode | null {
  const kids = (node?.children ?? []).filter((c) => !(c.type === "text" && !(c.value ?? "").trim()));
  return kids.length === 1 && kids[0].type === "element" ? kids[0] : null;
}

const textOf = (node: HastNode): string => (node.type === "text" ? node.value ?? "" : (node.children ?? []).map(textOf).join(""));

function Picture({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure className="my-8">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" decoding="async" className="w-full rounded-[14px] border border-dd-line !my-0" />
      <figcaption className="mt-2.5 text-sm text-dd-text text-center">{caption}</figcaption>
    </figure>
  );
}

function Video({ id }: { id: string }) {
  return (
    <div className="my-8 aspect-video rounded-[14px] overflow-hidden border border-dd-line bg-dd-ink">
      <iframe
        src={youtubeEmbedUrl(id)} title="Video" loading="lazy" className="w-full h-full"
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}

/** Children with every "[n]" in their text turned into a link to reference n. */
function withCitations(children: ReactNode, referenceCount: number): ReactNode {
  if (referenceCount <= 0) return children;
  const walk = (child: ReactNode, key: number): ReactNode => {
    if (typeof child !== "string") return child;
    const parts = splitCitations(child, referenceCount);
    if (parts.length === 1 && "text" in parts[0]) return child;
    return parts.map((p, i) =>
      "text" in p ? p.text : (
        <a key={`${key}-${i}`} href={`#ref-${p.cite}`} aria-label={`Reference ${p.cite}`}
          className="mx-0.5 inline-block rounded-md bg-dd-tint px-1.5 text-[0.75em] font-bold leading-5 text-dd-teal no-underline align-[0.25em] hover:bg-dd-line">
          {p.cite}
        </a>
      ));
  };
  return Array.isArray(children) ? children.map(walk) : walk(children, 0);
}

const components = (referenceCount: number): Components => ({
  // The page title is the only h1. A "# Heading" in an article becomes a second-level heading.
  h1: ({ node: _node, ...props }) => <h2 {...props} />,
  p: ({ node, children }) => {
    const only = onlyChild(node as HastNode);
    if (only?.tagName === "img") {
      const src = String(only.properties?.src ?? ""), caption = String(only.properties?.title ?? "").trim();
      if (caption && isLocalOrHttps(src)) return <Picture src={src} alt={String(only.properties?.alt ?? "")} caption={caption} />;
    }
    if (only?.tagName === "a") {
      const href = String(only.properties?.href ?? "");
      const id = youtubeId(href);
      // Only a bare address on its own line: a link with its own words stays a link.
      if (id && textOf(only).trim() === href) return <Video id={id} />;
    }
    return <p>{withCitations(children, referenceCount)}</p>;
  },
  li: ({ node: _node, children, ...props }) => <li {...props}>{withCitations(children, referenceCount)}</li>,
  td: ({ node: _node, children, ...props }) => <td {...props}>{withCitations(children, referenceCount)}</td>,
  // A wide table scrolls inside its own box, so it never pushes the page sideways on a phone.
  table: ({ node: _node, ...props }) => <div className="my-6 overflow-x-auto rounded-xl border border-dd-line"><table {...props} className="!my-0 min-w-full" /></div>,
  a: ({ node: _node, href, children }) => {
    const external = !!href && /^https?:\/\//.test(href);
    return (
      <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow ugc" } : {})}>
        {children}
      </a>
    );
  },
  img: ({ node: _node, src, alt }) =>
    typeof src === "string" && isLocalOrHttps(src) ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" className="w-full rounded-[14px] border border-dd-line" />
    ) : null,
});

interface Props {
  markdown: string;
  /** How many references the article lists. Marks up to this number, such as [2], link to their reference. */
  referenceCount?: number;
}

export default function ArticleBody({ markdown, referenceCount = 0 }: Props) {
  return (
    <div
      className="prose max-w-none text-[17px] leading-[1.65] prose-headings:font-display prose-headings:tracking-[-0.02em] prose-headings:text-dd-ink prose-h2:mb-3 prose-h2:mt-9 prose-h2:text-[24px] prose-h2:font-bold prose-h2:leading-tight prose-h3:text-[19px] prose-h3:font-semibold prose-p:max-w-none prose-p:text-dd-text prose-li:text-dd-text prose-strong:text-dd-ink prose-a:font-semibold prose-a:text-dd-teal prose-a:underline-offset-[3px] prose-blockquote:border-dd-teal prose-blockquote:text-dd-text prose-img:my-6 prose-th:bg-dd-ground prose-th:px-3 prose-th:py-2 prose-th:text-dd-ink prose-td:px-3 prose-td:py-2 prose-td:text-dd-text prose-pre:rounded-xl"
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeSanitize, schema]]} components={components(referenceCount)}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
