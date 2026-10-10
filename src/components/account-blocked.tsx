import { Ban, LifeBuoy, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

const COPY = {
  suspended: {
    title: "Account Suspended ⚠️",
    body: "Your account has been temporarily suspended for violating our platform rules. You cannot access your account while the suspension is active. Please contact customer support for assistance.",
    Icon: TriangleAlert,
  },
  banned: {
    title: "Account Banned 🚫",
    body: "Your account has been banned for violating our platform rules. You can no longer access your account. Please contact customer support if you believe this decision was made in error.",
    Icon: Ban,
  },
} as const;

export function AccountBlocked({ status, supportEmail, onBack }: { status: "suspended" | "banned"; supportEmail?: string | undefined; onBack?: () => void }) {
  const { title, body, Icon } = COPY[status];
  return (
    <div className="grid min-h-screen place-items-center bg-background px-5">
      <div className="surface w-full max-w-md p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive"><Icon className="size-7" /></span>
        <h1 className="mt-5 font-heading text-2xl font-bold">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{body}</p>
        <Button asChild className="mt-6 h-12 w-full">
          <a href={`mailto:${supportEmail || "support@nexoraearnings.com"}?subject=${encodeURIComponent(`Nexora account ${status}`)}`}><LifeBuoy /> Contact Support</a>
        </Button>
        {onBack && <Button variant="ghost" className="mt-2 w-full" onClick={onBack}>Back to sign in</Button>}
      </div>
    </div>
  );
}
