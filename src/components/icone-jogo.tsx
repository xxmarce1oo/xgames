import type { Icon } from "@tabler/icons-react";
import {
  IconBallFootball,
  IconBrain,
  IconCalendarQuestion,
  IconGridDots,
  IconMusic,
  IconMovie,
  IconQuestionMark,
  IconTrophy,
  IconUserQuestion,
  IconWorld,
} from "@tabler/icons-react";

const ICONES: Record<string, Icon> = {
  "ti-user-question": IconUserQuestion,
  "ti-ball-football": IconBallFootball,
  "ti-grid-dots": IconGridDots,
  "ti-calendar-question": IconCalendarQuestion,
  "ti-trophy": IconTrophy,
  "ti-brain": IconBrain,
  "ti-music": IconMusic,
  "ti-movie": IconMovie,
  "ti-world": IconWorld,
};

export function IconeJogo({
  nome,
  className,
}: {
  nome?: string | null;
  className?: string;
}) {
  const Icone = (nome && ICONES[nome]) || IconQuestionMark;

  return <Icone className={className} stroke={1.75} aria-hidden={true} />;
}
