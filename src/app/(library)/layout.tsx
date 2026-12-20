import { Suspense } from "react";
import { Header } from "@/components/header";
import { UploadProvider } from "@/components/upload-provider";
import { authEnabled } from "@/lib/auth";
import { storageMode } from "@/lib/storage";

export default function LibraryLayout({ children }: { children: React.ReactNode }) {
  return (
    <UploadProvider storageMode={storageMode()}>
      <Suspense fallback={<div className="h-14 border-b border-white/5" />}>
        <Header authEnabled={authEnabled()} />
      </Suspense>
      <main className="mx-auto max-w-[1800px] px-2 pt-4 pb-24 sm:px-4 md:pb-10">{children}</main>
    </UploadProvider>
  );
}
