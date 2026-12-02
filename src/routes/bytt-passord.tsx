import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { tryggNeste } from "@/lib/dyplenke";
import { KeyRound } from "lucide-react";

export const Route = createFileRoute("/bytt-passord")({
  // Samme vakt som på innloggingen: next kommer fra adressefeltet.
  validateSearch: (search: Record<string, unknown>): { next?: string } => ({
    next: tryggNeste(search.next),
  }),
  component: ByttPassordSide,
});

const MIN_LENGDE = 8;

/** Supabase svarer på engelsk; dette er feilene en vanlig bruker faktisk kan møte. */
function feiltekst(kode: string | undefined, melding: string): string {
  switch (kode) {
    case "same_password":
      return "Det nye passordet kan ikke være det samme som det gamle.";
    case "weak_password":
      return "Passordet er for svakt. Velg et lengre passord.";
    case "reauthentication_needed":
    case "session_not_found":
      return "Du har vært innlogget for lenge. Logg ut, logg inn igjen og prøv på nytt.";
    default:
      return `Passordet ble ikke byttet: ${melding}`;
  }
}

function ByttPassordSide() {
  const { maByttePassord, passordByttet } = useAuth();
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  const [passord, setPassord] = useState("");
  const [gjenta, setGjenta] = useState("");
  const [lagrer, setLagrer] = useState(false);
  const [feil, setFeil] = useState<string | null>(null);
  // Passordet er byttet, men flagget sto igjen. Da skal ikke brukeren måtte
  // skrive passordet på nytt, bare få prøve registreringen igjen.
  const [flaggFeilet, setFlaggFeilet] = useState(false);
  // Huskes ved start, for maByttePassord blir usann i det byttet er registrert.
  const [tvunget] = useState(maByttePassord);

  const videre = () => {
    // history.push tar stien med query som den er, som på innloggingen.
    if (next) router.history.push(next);
    else navigate({ to: "/" });
  };

  const registrerBytte = async () => {
    const { error } = await supabase.rpc("hm_passord_byttet" as never);
    if (error) {
      setFlaggFeilet(true);
      setFeil(
        "Passordet ditt er byttet, men systemet fikk ikke registrert det. " +
        "Uten dette blir du bedt om å bytte igjen neste gang. Trykk «Prøv igjen».",
      );
      return false;
    }
    setFlaggFeilet(false);
    setFeil(null);
    passordByttet();
    toast.success("Passordet er byttet");
    videre();
    return true;
  };

  const lagre = async (e: FormEvent) => {
    e.preventDefault();
    setFeil(null);
    if (passord.length < MIN_LENGDE) {
      setFeil(`Passordet må ha minst ${MIN_LENGDE} tegn.`);
      return;
    }
    if (passord !== gjenta) {
      setFeil("De to passordene er ikke like. Skriv det samme i begge feltene.");
      return;
    }
    setLagrer(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: passord });
      if (error) {
        setFeil(feiltekst(error.code, error.message));
        return;
      }
      await registrerBytte();
    } catch {
      setFeil("Fikk ikke kontakt med serveren. Sjekk nettet og prøv igjen.");
    } finally {
      setLagrer(false);
    }
  };

  const provIgjen = async () => {
    setLagrer(true);
    try {
      await registrerBytte();
    } finally {
      setLagrer(false);
    }
  };

  const skjema = (
    <div className="w-full max-w-md rounded-xl border bg-card p-8 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <KeyRound className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-2xl font-semibold">
          {tvunget ? "Lag ditt eget passord" : "Bytt passord"}
        </h1>
      </div>

      {tvunget && (
        <p className="mb-6 text-base text-muted-foreground">
          Du logget inn med et midlertidig passord. Det vet også den som laget det,
          så du må lage ditt eget før du kan fortsette.
        </p>
      )}

      {flaggFeilet ? (
        <div className="space-y-4">
          <p className="rounded-md bg-destructive/10 p-4 text-base text-destructive">{feil}</p>
          <Button className="h-12 w-full text-base" onClick={provIgjen} disabled={lagrer}>
            {lagrer ? "Prøver…" : "Prøv igjen"}
          </Button>
        </div>
      ) : (
        <form onSubmit={lagre} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="nytt-passord" className="text-base">Nytt passord</Label>
            <Input
              id="nytt-passord"
              type="password"
              className="h-12 text-base"
              value={passord}
              onChange={(e) => setPassord(e.target.value)}
              autoComplete="new-password"
              minLength={MIN_LENGDE}
              required
              autoFocus
            />
            <p className="text-sm text-muted-foreground">Minst {MIN_LENGDE} tegn.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="gjenta-passord" className="text-base">Skriv det nye passordet en gang til</Label>
            <Input
              id="gjenta-passord"
              type="password"
              className="h-12 text-base"
              value={gjenta}
              onChange={(e) => setGjenta(e.target.value)}
              autoComplete="new-password"
              minLength={MIN_LENGDE}
              required
            />
          </div>

          {feil && <p className="rounded-md bg-destructive/10 p-4 text-base text-destructive">{feil}</p>}

          <Button type="submit" className="h-12 w-full text-base" disabled={lagrer}>
            {lagrer ? "Lagrer…" : "Lagre nytt passord"}
          </Button>

          {!tvunget && (
            <div className="text-center">
              <Link to="/" className="text-sm text-muted-foreground hover:underline">
                Avbryt
              </Link>
            </div>
          )}
        </form>
      )}
    </div>
  );

  // Tvunget bytte vises uten menyen (porten slipper ikke brukeren inn ennå),
  // så siden må sentrere seg selv på hele skjermen.
  if (tvunget) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-12">
        {skjema}
      </div>
    );
  }
  return <div className="flex justify-center py-8">{skjema}</div>;
}
