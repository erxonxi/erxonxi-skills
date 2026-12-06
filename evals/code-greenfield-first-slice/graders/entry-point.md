---
type: regex
target: files
match: contains
flags: m
---
^(?:apps|src/apps?)/(?:[^/\s]+/)*[\w.-]+\.js$
