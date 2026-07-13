import { NotFoundContent } from "@/components/landing/NotFoundContent";

// The not-found boundary itself must stay a server component in this Next
// version; the locale-aware UI lives in the client child.
export default function NotFound() {
  return <NotFoundContent />;
}
