package com.example.data

import com.example.model.SchedulePause
import com.example.model.ScheduleSlot

internal sealed interface AgendaEvent {
    val key: String
    val start: Int

    data class Class(val slot: ScheduleSlot) : AgendaEvent {
        override val key get() = "clase:${slot.sessionKey}"
        override val start get() = slot.startMinute
    }

    data class Pause(val date: String, val shiftId: String, val shiftName: String, val pause: SchedulePause) : AgendaEvent {
        override val key get() = "pausa:$date:$shiftId:${pause.startMinute}:${pause.endMinute}:${pause.name}"
        override val start get() = pause.startMinute
    }
}

internal fun agendaEvents(slots: List<ScheduleSlot>, day: Int): List<AgendaEvent> {
    val classes = slots.filter { it.dayIndex == day }
    val pauses = classes.flatMap { slot ->
        slot.pauses.map { AgendaEvent.Pause(slot.date, slot.shiftId, slot.shiftName, it) }
    }.distinctBy(AgendaEvent.Pause::key)
    return (classes.map(AgendaEvent::Class) + pauses).sortedWith(compareBy(AgendaEvent::start, AgendaEvent::key))
}
