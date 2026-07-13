import { notFound } from "next/navigation";

// Routes every unmatched path into the [lang] segment so the localized
// not-found boundary (with navbar/footer chrome) renders instead of
// Next's bare built-in 404.
export default function CatchAll() {
  notFound();
}
