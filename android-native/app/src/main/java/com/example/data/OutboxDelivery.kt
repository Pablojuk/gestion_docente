package com.example.data

internal const val RECEIVED = "confirming"

// The durable checkpoint separates a confirmed write from the subsequent download.
internal suspend fun resumeOutboxDelivery(
    status: String,
    submit: suspend () -> String,
    checkpoint: suspend (String) -> Unit,
    refresh: suspend () -> Unit,
    remove: suspend () -> Unit,
) {
    if (status == "pending") {
        val result = submit()
        checkpoint(result)
        if (result != RECEIVED) return
    } else check(status == RECEIVED)
    refresh()
    remove()
}
