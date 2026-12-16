import { createFileRoute, redirect } from "@tanstack/react-router";

// I ruteren, ikke som <Navigate> i en komponent. Med <Navigate> kjempet denne
// mot AppShell sin <Navigate> til /login for den som ikke er logget inn, og i
// produksjonsbygget endte det i React-feil #185 (uendelig oppdateringsløkke).
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
