---
title: Eine Mailbox pro Session beendet die Race Conditions
date: 2026-12-13
tag: Architektur
description: Wurde eine Session während des Boots gelöscht, blieben verwaiste Container zurück, und ein Klick auf Stop während DDEV startete, schlug einfach fehl. Wie eine Mailbox pro Session alle Änderungen an der Umgebung in Reihe bringt.
---

::note
Dieser Post ist ein Blick in die Internals. Er erklärt, wie der Server von Knecht die Dev-Umgebung einer [Session](/updates/sessions-rebuilt) verwaltet, nicht was man damit macht. Was Knecht macht, steht auf der [Startseite](/), und die beiden Tiers erklärt [Ein leichter Container, bis die Preview gebraucht wird](/updates/lightweight-workspaces).
::

Jede Session in Knecht läuft in einer eigenen Container-Umgebung. Sie startet als kleiner Code-Workspace oder bootet eine komplette [DDEV](https://ddev.com)-Preview mit Datenbank und Dev-Server. Über die Zeit bootet, stoppt, archiviert und löscht Knecht diese Umgebung.

Liefen zwei dieser Aktionen gleichzeitig, ging etwas kaputt. Seit [Version 0.23.1](https://github.com/knecht-works/knecht-cloud/releases/tag/v0.23.1) führt jede Session alle Änderungen an ihrer Umgebung nacheinander über eine einzige Mailbox aus. Dieser Post zeigt, was kaputtging, wie die Mailbox funktioniert und wie wir Abbrüche und Neustarts lösen.

## Das Problem

Jeder Übergang für sich war einfach. Das Chaos entstand, weil sechs Stellen gleichzeitig Docker und [SQLite](https://www.sqlite.org/) für dieselbe Session änderten. Der Boot-Schritt eines Runs, Buttons im Dashboard (Stop, Reboot, Restore, Preview starten), der Idle-Reaper, der Archiv-Reaper, der Reconciler beim Start und das Löschen einer Session schrieben alle in denselben Zustand.

Der alte Schutz, dass diese Bugs nicht entstehen, sah so aus:

```ts [server/daemon/envs.ts]
const transitions = new Map<number, EnvTransition>()

export async function inTransition(sessionId: number, kind: EnvTransition, fn: () => Promise<void>) {
  const running = transitions.get(sessionId)
  if (running) throw new Error(`The environment is ${running}`)
  transitions.set(sessionId, kind)
  try {
    await Promise.allSettled(starts.get(sessionId) ?? [])
    await fn()
  }
  finally {
    transitions.delete(sessionId)
  }
}
```

Lief bereits etwas, throwt die nächste Aktion einfach einen "The environment is booting" Error. Dazu kam, dass jeder einzelne Workflow-Schritt den leichten Workspace-Container starten kann. Dafür jedes Mal einen Ladezustand in der UI zu zeigen, hätte ständig geflackert. Also merkten wir uns diese Starts in einer eigenen Liste (`starts`), auf die andere Übergänge warten mussten. Am Ende gab es zwei getrennte Schutzmechanismen mit verschiedenen Regeln, und jede Stelle im Code musste beide kennen.

### Was dabei kaputtging

Die schlimmsten Bugs traten immer dann auf, wenn zwei Aktionen auf derselben Session zusammenstießen.

- Jemand löschte eine Session, während DDEV noch bootete. Die Session verschwand aus dem Dashboard, doch der Boot lief weiter und hinterließ verwaiste Docker-Container.
- Ein Boot schlug fehl und ließ die Session als `stopped` zurück. Ein Retry startete die Container erneut und brach dann ab, weil der Code für den Wechsel auf `preview` eine laufende Session verlangte. Die Container liefen weiter, während das Dashboard die Session als gestoppt anzeigte.
- Jemand öffnete ein Terminal oder startete einen Schritt, genau während ein Preview-Boot den alten Workspace-Container aufräumte. Der Boot löschte den Container, den die andere Anfrage gerade erst gestartet hatte.

Jedes Mal, wenn wir eine dieser Kollisionen gefixt hatten, tauchte die nächste an einer anderen Stelle auf.

## Eine Mailbox pro Session

Die üblichen Alternativen haben wir ausgeschlossen. Ein State-Enum (`codeStopped`, `previewBooting` und so weiter) explodiert, sobald man Zustände, Tiers und laufende Aktionen kombiniert. Eine Job-Queue wie [BullMQ](https://docs.bullmq.io) oder [pg-boss](https://github.com/timgit/pg-boss) würde zusätzliche Infrastruktur wie Redis oder Postgres mitbringen, und zwei Jobs für dieselbe Session bräuchten trotzdem wieder ein eigenes Lock. Eine Statechart-Library wie [XState](https://stately.ai/docs/xstate) modelliert Zustände gut, aber unser Problem war eigentlich die Reihenfolge.

Stattdessen haben wir eine Idee aus dem [Actor-Modell](https://en.wikipedia.org/wiki/Actor_model) und von [Cloudflare Durable Objects](https://developers.cloudflare.com/durable-objects/what-are-durable-objects/) übernommen. Jede Session bekommt ihre eigene **Mailbox**.

Man kann sich eine Mailbox wie einen Posteingang für genau eine Session vorstellen. Niemand greift mehr direkt auf die Container dieser Session zu. Stattdessen werfen Boot-Schritt, Dashboard-Buttons und Reaper ihre Anfrage in die Mailbox der Session. Die Mailbox arbeitet eine Anfrage nach der anderen ab, genau in der Reihenfolge, in der sie ankam. Verschiedene Sessions haben eigene Mailboxen und laufen weiter parallel.

```text
Boot-Schritt     ──┐
Dashboard (Stop) ──┼──> Mailbox (Session 42) ──> eine Aktion nach der anderen
Idle-Reaper      ──┘
```

### Internals

Für eine Mailbox in TypeScript braucht man keine Bibliothek. Im Kern ist sie nur eine `Map`, die pro ID das letzte Promise speichert. Jede neue Funktion hängt sich mit `.then(fn)` an dieses Promise an.

```ts
const mailboxes = new Map<number, Promise<void>>()

function enqueue(id: number, fn: () => Promise<void>) {
  const previous = mailboxes.get(id) ?? Promise.resolve()
  const next = previous.then(fn)
  mailboxes.set(id, next.catch(() => {}))
  return next
}
```

Schritt für Schritt passiert dabei Folgendes. Läuft für eine ID noch nichts, ist `previous` ein bereits fertiges Promise und `fn` startet sofort. Läuft schon etwas, wartet `previous.then(fn)`, bis die frühere Aufgabe fertig ist, und startet `fn` erst danach. Mit `next.catch(() => {})` rückt das Ende der Warteschlange weiter und ein Fehler blockiert nie die nächste Aufgabe, während `return next` den Fehler trotzdem an den Aufrufer zurückgibt. Verschiedene IDs haben eigene Einträge in der Map und laufen parallel.

### Wie Knecht damit arbeitet

In Knecht baut `inMailbox` direkt auf diese Zeilen auf und ergänzt zwei Dinge für den Alltag:

```ts [server/daemon/session-env.ts]
export function inMailbox(sessionId: number, fn: () => Promise<void>) {
  if (!getSessionRow(sessionId)) throw new SessionGone(sessionId)

  const box = getOrCreateMailbox(sessionId)
  const next = box.tail.then(() => {
    if (!getSessionRow(sessionId)) throw new SessionGone(sessionId)
    box.running = new AbortController()
    return fn()
  })

  box.tail = next.catch(() => {})
  return next
}
```

- `getSessionRow` prüft beim Einreihen und noch einmal beim Start, ob die Session noch existiert, damit alles vor einem Löschen mit `SessionGone` abbricht.
- `box.running` hält einen `AbortController` für die laufende Aktion, sodass Abbrechen und Löschen sie sofort anhalten können.

Jede Stelle, die Container einer Session anfasst, verpackt ihre Arbeit in `inMailbox`:

```ts [server/daemon/envs.ts]
export function stopEnv(sessionId: number) {
  return inMailbox(sessionId, async () => {
    await stopEnvStack(sessionId)
    updateSession(sessionId, { envState: 'stopped' })
  })
}
```

::note
Cloudflare beschreibt die Gates hinter Durable Objects in [Durable Objects: Easy, Fast, Correct, Choose Three](https://blog.cloudflare.com/durable-objects-easy-fast-correct-choose-three/). Anders als ein Durable Object, das bei einem externen `fetch()` weitere Anfragen reinlässt, bleibt unsere Mailbox über `ddev start`, `docker rm` und `tar` geschlossen. Genau diese Befehle verändern die Container. Ließe die Mailbox währenddessen eine weitere Aktion hinein, wären dieselben Race Conditions sofort wieder da.
::

### Eine Session sauber löschen

Wurde eine Session gelöscht, während DDEV noch bootete, blieben früher verwaiste Container zurück. Räumt man Container auf, während ein Boot noch läuft, läuft der Boot einfach weiter und startet danach wieder neue Container.

Jetzt passiert das Löschen in zwei Schritten. Zuerst bricht die API laufende Runs ab und löscht die Session sofort aus SQLite, damit sie direkt aus dem Dashboard verschwindet. Danach startet sie `deleteEnv` im Hintergrund:

```ts [server/daemon/envs.ts]
export async function deleteEnv(sessionId: number) {
  abortOperation(sessionId)
  await mailboxDrained(sessionId)
  await teardownSession(sessionId)
  rmSync(sessionArchiveDir(sessionId), { recursive: true, force: true })
}
```

Auffällig ist, dass `deleteEnv` selbst nicht durch `inMailbox` läuft. Würde es sich wie eine normale Operation anstellen, müsste es hinter einem zwei Minuten langen Boot warten, statt ihn abzubrechen. Stattdessen schließt das Löschen der Zeile aus SQLite sofort die Tür der Mailbox, sodass `inMailbox` jede neue und wartende Anfrage für diese ID automatisch ablehnt. Danach bricht `abortOperation` die gerade laufende Aktion ab, und `mailboxDrained` wartet, bis sie wirklich fertig ist. Sobald die Mailbox leer ist, kann für diese Session nichts mehr laufen, und `teardownSession` und `rmSync` räumen Container, Checkout und Archiv sicher weg.

### Eine laufende Operation abbrechen

Abbrechen funktioniert ganz ähnlich wie Löschen. Klickt man während eines zwei Minuten langen Boots auf Abbrechen, darf sich der Abbruch nicht hinten anstellen und warten. Stattdessen überspringt `cancelOperation` die Warteschlange und bricht die laufende Aktion direkt ab:

```ts [server/daemon/session-env.ts]
export function cancelOperation(sessionId: number) {
  const box = mailboxes.get(sessionId)
  if (!box?.running || !cancellable(box.operation)) return false
  box.running.abort(new OperationCancelled(sessionId))
  return true
}
```

Es lassen sich nur `booting`, `rebooting` und `restoring` sicher abbrechen. Ein Archiv mitten im Lauf abzubrechen, würde zum Beispiel kaputte Dateien hinterlassen. Deshalb blendet das Dashboard während einer laufenden Operation alle anderen Umgebungs-Buttons aus und zeigt Abbrechen nur dort, wo es sinnvoll ist.

Sobald das Abort-Signal auslöst, räumt die laufende Operation selbst hinter sich auf, immer nach einer einfachen Regel. Ein Abbruch soll die Session wieder in ihren ursprünglichen Zustand zurückversetzen.

Bootet man zum Beispiel eine Preview aus einer laufenden `code`-Session, lässt Knecht den `code`-Workspace weiterlaufen, während DDEV startet. Erst wenn die Preview fertig ist, wird der Workspace entfernt. Bricht man mittendrin ab, stoppt Knecht den halb gebauten DDEV-Stack und die `code`-Session läuft unberührt weiter.

## Zustandswechsel und Server-Neustarts

Eine Mailbox verhindert, dass zwei Aktionen zusammenstoßen, aber zwei Lücken blieben offen. Die Regeln für Zustandswechsel waren noch überall verstreut und zweitens liegt die Mailbox im Speicher, sodass ein Server-Neustart sie mittendrin auslöscht.

### Eine Map für alle Zustandswechsel

Statt `envState` an einer Stelle und `tier` an einer anderen zu prüfen, stehen alle erlaubten Übergänge jetzt in einer einzigen Map. Vereinfacht sieht sie dann so aus:

```ts [server/daemon/envs.ts]
const EVENTS = {
  boot: { from: ['up', 'stopped', 'archived'], to: { envState: 'up', tier: 'preview' } },
  stop: { from: ['up'], to: { envState: 'stopped' } },
  archive: { from: ['stopped'], to: { envState: 'archived' } },
  restore: { from: ['archived'], to: { envState: 'up' } },
  // checkOut, failBoot, start, expire
}
```

Jeder Übergang läuft als einzelnes SQL-Update mit `WHERE id = ? AND env_state IN (...)`, sodass SQLite jeden Wechsel aus einem unerwarteten Zustand ablehnt. Weil `boot` sowohl `envState` als auch `tier` in einem Schritt aktualisiert und ausdrücklich von `stopped` aus erlaubt ist, ist der Retry-Bug von oben automatisch weg.

### Neustarts überleben

Startet der Server neu, sind die Async Queues im Speicher weg. Damit Knecht danach sauber weitermachen kann, schreibt er die laufende Operation (`booting`, `archiving` und so weiter) zusätzlich in eine Spalte `env_operation` in SQLite. Beim Start prüft Knecht diese Zeilen, bevor neue Anfragen in die Mailboxen kommen. Ein unterbrochenes Archiv oder Ablaufen läuft erneut durch, und ein halb fertiger Boot oder Reboot wird auf `stopped` zurückgesetzt.

Wartende Aufgaben, die noch gar nicht gestartet waren, verfallen einfach. Sie gehörten zu einem HTTP-Request, einem Run oder einem Reaper, den der Neustart ohnehin unterbrochen hat, und haben Docker noch nicht angefasst. Nur die Operation, die bereits Container verändert habem, brauchen eine Wiederherstellung.

## Fazit

Eine Zeit lang fühlte sich das Debuggen von Umgebungs-Bugs in Knecht an wie [Whack-a-Mole](https://de.wikipedia.org/wiki/Whac-A-Mole). Sobald wir einen Edge Case geflickt hatten, hatten wir Probleme mit der nächsten schrägen Kombination aus Booten, Stoppen, Löschen und Aufräumen an einer anderen Stelle.

Am Ende war die Lösung erstaunlich klein. Wir brauchten kein Redis, keine Job-Queue und keine State-Machine-Bibliothek. Ein paar Zeilen Promise-Verkettung pro Session, eine Map für die erlaubten Zustandswechsel und eine Spalte in SQLite für Neustarts haben gereicht.

Seitdem fühlt sich die Arbeit an Sessions deutlich ruhiger an. Ein Klick auf Abbrechen stellt den alten Zustand wieder her, gelöschte Sessions hinterlassen keine verwaisten Container mehr, und wir müssen nicht mehr zwei verschiedene Lock-Regeln im Kopf behalten, sobald wir diesen Code anfassen.
