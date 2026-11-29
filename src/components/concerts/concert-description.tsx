import { forwardRef } from "react";
import { sanitizeHtml } from "@/lib/sanitize";

const ConcertDescription = forwardRef<HTMLDivElement, { description: string }>(({ description }, ref) => {
  if (!description) return null;
  let html = sanitizeHtml(description);
  if (!/<[a-z][\s\S]*>/i.test(html)) html = html.replace(/\n/g, "<br>");
  return (
    <section ref={ref} id="sec-desc" className="scroll-mt-[72px]">
      <div className="font-sans text-justify text-[15px] leading-6 text-foreground [&_a]:text-primary [&_a]:underline [&_em]:text-primary [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6" dangerouslySetInnerHTML={{ __html: html }} />
    </section>
  );
});
ConcertDescription.displayName = "ConcertDescription";
export default ConcertDescription;
