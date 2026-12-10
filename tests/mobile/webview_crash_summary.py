"""Summarize the instrumented WebView crash buffer without emitting messages or data."""

import re
import sys

SIGNATURE = re.compile(
    r"FATAL EXCEPTION: (?:main|Instrumentation)|"
    r"\b(?:SIGABRT|SIGSEGV|SIGKILL)\b|"
    r"(?:Caused by: |^\S+/AndroidRuntime\(\s*\d+\): )"
    r"[\w.$]+(?:Exception|Error)\b|"
    r"\bat ((?:androidx\.test|android\.webkit|org\.chromium|com\.getcapacitor|"
    r"ec\.gestiondocente)\.[\w.$<>]+)\([^)]*\)|"
    r"\blib(?:webviewchromium|monochrome|trichrome|c)\.so\b"
)
for line in sys.stdin:
    if match := SIGNATURE.search(line):
        print(match.group())
