// Fertige Suchlinks zu den großen Stellenportalen.
// StepStone, Indeed, LinkedIn und XING bieten keine offene Suche für fremde Programme an und sperren automatische
// Abrufe. Deshalb sucht die App dort nicht selbst, sondern öffnet die Suche des Portals mit Begriff und Ort.
// Die Adressen folgen dem Aufbau, den die Portale für ihre eigene Suche verwenden. Ändert ein Portal ihn,
// landet man auf dessen Startseite oder einer leeren Suche.

export interface Portal {
  id: string
  name: string
  hinweis: string
  link: (was: string, wo: string, umkreis: number) => string
}

const istHomeoffice = (wo: string) => /^(remote|home ?office|von zu ?hause)$/i.test(wo.trim())

/** „Projektmanager Vertrieb“ → „projektmanager-vertrieb“ für Adressen, die Wörter mit Bindestrich trennen. */
function mitBindestrich(wert: string): string {
  return encodeURIComponent(wert.trim().toLowerCase().replace(/\s+/g, '-'))
}

function abfrage(werte: Record<string, string>): string {
  const parameter = new URLSearchParams()
  for (const [name, wert] of Object.entries(werte)) if (wert) parameter.set(name, wert)
  return parameter.toString()
}

export const PORTALE: Portal[] = [
  {
    id: 'stepstone',
    name: 'StepStone',
    hinweis: 'Viele Fach- und Führungsstellen',
    link: (was, wo, umkreis) => {
      const ort = !wo || istHomeoffice(wo) ? '' : `/in-${mitBindestrich(wo)}`
      const begriff = istHomeoffice(wo) ? `${was} homeoffice` : was
      return `https://www.stepstone.de/jobs/${mitBindestrich(begriff)}${ort}?${abfrage({ radius: ort ? String(umkreis) : '' })}`
    },
  },
  {
    id: 'indeed',
    name: 'Indeed',
    hinweis: 'Breit, auch Helfer- und Einstiegsstellen',
    link: (was, wo, umkreis) =>
      `https://de.indeed.com/jobs?${abfrage({ q: was, l: istHomeoffice(wo) ? 'Homeoffice' : wo, radius: wo && !istHomeoffice(wo) ? String(umkreis) : '' })}`,
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    hinweis: 'Büro, Tech, internationale Firmen',
    link: (was, wo) =>
      `https://www.linkedin.com/jobs/search/?${abfrage({ keywords: was, location: istHomeoffice(wo) ? 'Deutschland' : wo || 'Deutschland', f_WT: istHomeoffice(wo) ? '2' : '' })}`,
  },
  {
    id: 'xing',
    name: 'XING',
    hinweis: 'Deutschsprachiger Raum, Mittelstand',
    link: (was, wo, umkreis) =>
      `https://www.xing.com/jobs/search?${abfrage({ keywords: istHomeoffice(wo) ? `${was} homeoffice` : was, location: istHomeoffice(wo) ? '' : wo, radius: wo && !istHomeoffice(wo) ? String(umkreis) : '' })}`,
  },
  {
    id: 'google',
    name: 'Google Jobs',
    hinweis: 'Sammelt Anzeigen vieler Seiten',
    link: (was, wo) => `https://www.google.com/search?${abfrage({ q: `${was} Jobs ${istHomeoffice(wo) ? 'Homeoffice' : wo}`.trim(), ibp: 'htl;jobs' })}`,
  },
  {
    id: 'arbeitsagentur',
    name: 'Arbeitsagentur',
    hinweis: 'Die Jobsuche der Bundesagentur selbst',
    link: (was, wo, umkreis) =>
      `https://www.arbeitsagentur.de/jobsuche/suche?${abfrage({ angebotsart: '1', was, wo: istHomeoffice(wo) ? '' : wo, umkreis: wo && !istHomeoffice(wo) ? String(umkreis) : '', arbeitszeit: istHomeoffice(wo) ? 'ho' : '' })}`,
  },
]
