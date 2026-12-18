"use client";

import { useState } from "react";
import { imageUrl } from "@/lib/product";

export function Gallery({ images, alt, fallback }: { images: string[]; alt: string; fallback: React.ReactNode }) {
  const [current, setCurrent] = useState(0);
  return (
    <div className="grid gap-3">
      <div className="panel aspect-square overflow-hidden sm:aspect-[4/3] lg:aspect-square">
        {images.length ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl(images[current] ?? images[0])} alt={alt} className="size-full object-contain" />
        ) : (
          fallback
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((image, i) => (
            <button key={image} type="button" onClick={() => setCurrent(i)} aria-label={`${alt} (${i + 1})`} aria-current={i === current} className="size-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-coal aria-[current=true]:border-accent">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl(image)} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
