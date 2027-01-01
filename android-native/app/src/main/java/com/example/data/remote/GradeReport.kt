package com.example.data.remote

internal data class GradeReport(
    val version: String,
    val values: List<Pair<String, String>>,
    val valuation: String?,
    val expires: String?,
)
