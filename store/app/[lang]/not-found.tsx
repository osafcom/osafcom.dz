import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap grid min-h-[60vh] place-content-center justify-items-center gap-5 text-center">
      <p className="display d-hero text-accent">404</p>
      <p className="text-white/65">Page introuvable · الصفحة غير موجودة · Page not found</p>
      <Link href="/" className="btn btn-accent">
        OSAFCOM Store
      </Link>
    </div>
  );
}
