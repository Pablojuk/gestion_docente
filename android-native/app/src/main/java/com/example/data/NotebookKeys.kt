package com.example.data

import com.example.model.GradebookProfileType
import com.example.model.Trimester

internal object NotebookKeys {
    fun notebookKey(assignment: String, trimester: Trimester) = "${assignment}_${trimester.name}"
    fun qualitativeKey(profile: GradebookProfileType, course: String, trimester: Trimester) =
        "${profile.name}_${course}_${trimester.name}"
}
