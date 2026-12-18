import type { TASK_AREAS } from "./db/schema";

/** What a product needs before and just after it is put on sale. */
export const LAUNCH_CHECKLIST: [(typeof TASK_AREAS)[number], string][] = [
  ["development", "Version de production stable et testée"],
  ["development", "Domaine, certificat et sauvegardes en place"],
  ["marketing", "Page de présentation avec prix et captures d’écran"],
  ["marketing", "Vidéo de démonstration d’une minute"],
  ["marketing", "Dix publications prévues au calendrier"],
  ["sales", "Offre et tarifs validés"],
  ["sales", "Liste de 20 clients potentiels à contacter"],
  ["sales", "Présentation commerciale en PDF"],
  ["launch", "Annonce de lancement (réseaux et e-mail)"],
  ["launch", "Trois clients pilotes avec retour écrit"],
  ["support", "Guide de prise en main et FAQ"],
  ["support", "Numéro ou canal de support annoncé"],
  ["admin", "Conditions d’utilisation et confidentialité publiées"],
  ["admin", "Facturation et encaissement prêts"],
];
