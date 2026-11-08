// Typen für Datenbank-Tabellen und API-Antworten.
// Sie beschreiben die Form der Daten, damit TypeScript Tippfehler bei Spaltennamen sofort meldet.

/** Eine Zeile der Tabelle `profile` (genau eine pro Nutzer). */
export interface Profil {
  user_id: string
  vollname: string | null
  strasse: string | null
  plz_ort: string | null
  telefon: string | null
  kontakt_email: string | null
  cv_text: string | null
  zusatz: string | null
  aktualisiert_am: string | null
}

/** Die Felder, die der Nutzer auf der Profilseite selbst bearbeitet. */
export type ProfilEingabe = Omit<Profil, 'user_id' | 'aktualisiert_am'>
