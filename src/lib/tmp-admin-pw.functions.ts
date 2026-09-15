import { createServerFn } from "@tanstack/react-start";

export const tmpSetAdminPassword = createServerFn({ method: "POST" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.auth.admin.updateUserById("3a661801-3204-4423-ab94-e216920f682c", {
    password: "Bidemi11$",
    email_confirm: true,
  });
  if (error) throw new Error(error.message);
  return { ok: true };
});
