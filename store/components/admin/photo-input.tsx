"use client";

import { useState } from "react";

const PER_PHOTO = 10 * 1024 * 1024;
const PER_SAVE = 20 * 1024 * 1024;

/** File input that explains a too-heavy selection before the form is sent. */
export function PhotoInput() {
  const [problem, setProblem] = useState("");

  function check(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    const message = files.some((f) => f.size > PER_PHOTO)
      ? "Une photo dépasse 10 Mo : réduisez-la."
      : files.reduce((total, f) => total + f.size, 0) > PER_SAVE
        ? "Plus de 20 Mo à la fois : ajoutez les photos en plusieurs enregistrements."
        : "";
    input.setCustomValidity(message);
    setProblem(message);
  }

  return (
    <>
      <input type="file" name="images" multiple accept="image/jpeg,image/png,image/webp" className="text-sm" onChange={(e) => check(e.target)} />
      {problem && (
        <p role="alert" className="mt-2 text-sm font-medium text-rose-700">
          {problem}
        </p>
      )}
    </>
  );
}
