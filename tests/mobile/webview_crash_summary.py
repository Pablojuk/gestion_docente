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
    r"\breason=[0-9]+ \([A-Z_ ()-]{1,40}\)|"
    r"\bsubreason=[0-9]+ \([A-Z_ ()-]{1,40}\)|"
    r"\bstatus=[0-9]+\b|"
    r"\b(?:platform constructor|activity launch) (?:entered|returned)\b|"
    r"\b(?:LOW_MEMORY|OUT_OF_MEMORY|RENDERER_CRASH|Creating the WebView in the browser process)\b|"
    r"\blib(?:webviewchromium|monochrome|trichrome|sqlcipher|art|c)\.so\b"
)
for line in sys.stdin:
    if match := SIGNATURE.search(line):
        print(match.group())
