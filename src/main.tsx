import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { ShadowProvider } from "@/lib/shadow-store";
import { registerShadowPwa } from "@/lib/shadow-pwa";
import { startAutoUpdate } from "@/lib/auto-update";
import { router } from "@/router";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ShadowProvider>
      <RouterProvider router={router} />
      <Toaster
        theme="dark"
        position="top-right"
        richColors
        closeButton
        toastOptions={{
          style: {
            background: "rgba(12, 9, 24, 0.96)",
            border: "1px solid rgba(168, 139, 250, 0.28)",
            color: "#f3f0ff",
          },
        }}
      />
    </ShadowProvider>
  </StrictMode>,
);

void registerShadowPwa();
startAutoUpdate();
