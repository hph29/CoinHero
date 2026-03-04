import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { GameShell } from "./game-shell";

export default async function GameLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return <GameShell>{children}</GameShell>;
}

