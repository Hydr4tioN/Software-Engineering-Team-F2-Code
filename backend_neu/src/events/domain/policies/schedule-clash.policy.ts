import { EventOccurrence } from '../entities/event-occurrence.entity';

/**
 * Diese Policy prüft, ob sich zwei Event-Vorkommen zeitlich überschneiden.
 */
export class ScheduleClashPolicy {

  /**
   * Prüft, ob ein neues Event mit einem bereits vorhandenen Event kollidiert.
   *
   * @param newOcc - Das neu zu planende Event-Vorkommen.
   * @param existingOccurrences - Liste der bereits vorhandenen Event-Vorkommen.
   * @returns true, wenn eine zeitliche Überschneidung vorliegt, sonst false.
   */
  static hasClash(
    newOcc: EventOccurrence,
    existingOccurrences: EventOccurrence[],
  ): boolean {

    // Prüft alle vorhandenen Event-Vorkommen auf mögliche Überschneidungen.
    return existingOccurrences.some((existing) => {

      // Zuerst wird geprüft, ob beide Events am gleichen Tag stattfinden.
      const sameDay = this.isSameDay(newOcc, existing);

      // Wenn die Events an unterschiedlichen Tagen stattfinden,
      // können sie zeitlich nicht miteinander kollidieren.
      if (!sameDay) return false;

      // Prüft, ob sich die beiden Zeitintervalle überschneiden.
      // Eine Kollision liegt vor, wenn beide Events jeweils vor dem Ende
      // des anderen Events beginnen.
      return (newOcc.startTime < existing.endTime) &&
             (existing.startTime < newOcc.endTime);
    });
  }

  /**
   * Prüft, ob zwei Event-Vorkommen am gleichen Tag stattfinden.
   * Dabei werden Einzeltermine, wiederkehrende Termine und
   * die Kombination aus beiden berücksichtigt.
   *
   * @param a - Erstes Event-Vorkommen.
   * @param b - Zweites Event-Vorkommen.
   * @returns true, wenn beide Events am gleichen Tag stattfinden.
   */
  private static isSameDay(
    a: EventOccurrence,
    b: EventOccurrence,
  ): boolean {

    // Fall 1: Beide Events sind einmalige Termine.
    // Die konkreten Kalenderdaten werden miteinander verglichen.
    if (!a.isRepeat && !b.isRepeat) {
      return a.eventDate === b.eventDate;
    }

    // Fall 2: Beide Events sind wiederkehrende Termine.
    // Eine Übereinstimmung liegt vor, wenn beide am gleichen Wochentag stattfinden.
    if (a.isRepeat && b.isRepeat) {
      return a.weekday === b.weekday;
    }

    // Fall 3: Ein Event ist einmalig und das andere wiederkehrend.
    // Hier wird zunächst der einmalige Termin bestimmt.
    const single = a.isRepeat ? b : a;

    // Der Wochentag des wiederkehrenden Termins wird ermittelt.
    const recurringWeekday = a.isRepeat ? a.weekday : b.weekday;

    // Der Wochentag des einmaligen Termins wird mit dem
    // Wochentag des wiederkehrenden Termins verglichen.
    return single.getTargetWeekday() === recurringWeekday;
  }
}
