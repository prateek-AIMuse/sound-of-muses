import NextLink from "next/link";
import type { ComponentProps } from "react";

/* Links load their page when clicked, not ahead of time. Prefetching every visible link (each student row
   on the teacher's overview, every tab) made the server build dozens of pages nobody opened, slowing the
   one that was. */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
