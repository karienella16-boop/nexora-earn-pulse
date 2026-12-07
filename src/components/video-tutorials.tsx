import { useSuspenseQuery } from "@tanstack/react-query";
import { Video } from "lucide-react";
import { tutorialsQuery } from "@/lib/tutorials.queries";
import { TutorialPlayer } from "./tutorial-player";

export function VideoTutorials({ firstName, lastName, email }: { firstName: string; lastName: string; email: string }) {
  const { data } = useSuspenseQuery(tutorialsQuery());
  const name = [firstName, lastName].filter(Boolean).join(" ") || email.split("@")[0] || email;
  const published = data.filter((tutorial) => tutorial.published);
  return <section className="space-y-7">
    <div className="border-b border-border pb-6">
      <p className="eyebrow">VIDEO TUTORIAL CENTRE</p>
      <h1 className="mt-3 break-words font-heading text-2xl font-bold sm:text-3xl">Welcome to NEXORA EARN, {name}!</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Hello {name}, welcome to our video tutorial centre. Watch the tutorials below to understand how to navigate the platform.</p>
    </div>
    {published.length === 0 ? <div className="py-14 text-center"><Video className="mx-auto size-10 text-primary" /><h2 className="mt-4 font-heading text-xl font-semibold">Tutorials are on the way</h2><p className="mt-2 text-sm text-muted-foreground">No tutorials have been uploaded yet. Please check back soon.</p></div>
      : <div className="grid gap-5 md:grid-cols-2">{published.map((tutorial, index) => <article key={tutorial.id} className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
        <TutorialPlayer videoPath={tutorial.video_path} thumbnailPath={tutorial.thumbnail_path} title={tutorial.title} />
        <div className="p-5"><p className="text-xs font-semibold text-primary">TUTORIAL {String(index + 1).padStart(2, "0")}</p><h2 className="mt-2 break-words font-heading text-lg font-semibold">{tutorial.title}</h2><p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-muted-foreground">{tutorial.description}</p></div>
      </article>)}</div>}
  </section>;
}