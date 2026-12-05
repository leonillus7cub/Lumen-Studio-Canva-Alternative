"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import Editor from "@/components/editor/Editor";
import EditorSkeleton from "@/components/editor/EditorSkeleton";
import { getDesign } from "@/lib/storage";
import type { Design } from "@/lib/types";

export default function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [design, setDesign] = useState<Design | null | undefined>(undefined);
  useEffect(() => {
    getDesign(id).then(setDesign).catch(() => setDesign(null));
  }, [id]);
  if (design === undefined) return <EditorSkeleton />;
  if (design === null)
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 text-sm text-[#6b6785]">
        Design not found.
        <Link href="/" className="font-semibold text-[#5b3ff0]">Back home</Link>
      </div>
    );
  return <Editor initial={design} />;
}
