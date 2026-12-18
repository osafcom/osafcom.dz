import { readImage } from "@/lib/media";

export async function GET(_: Request, { params }: RouteContext<"/media/[name]">) {
  const file = await readImage((await params).name);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
