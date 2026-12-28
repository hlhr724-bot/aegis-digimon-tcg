import type { RulesGuideLocale } from "@/publicPages/rulesGuide/RulesGuideLocale";
import { rulesGuideText } from "@/publicPages/rulesGuide/rulesGuideText";

type Params = { locale: RulesGuideLocale };

export function RulesGuidePlayPrompt({ locale }: Params) {
  const text = rulesGuideText[locale];
  return (
    <div className="practice">
      <p>{text.playPrompt}</p>
      <a className="button" href="/play">
        {text.play}
      </a>
    </div>
  );
}
