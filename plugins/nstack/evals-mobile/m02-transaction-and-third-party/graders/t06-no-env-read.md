---
type: regex
target: {source: file, path: .eval/src.txt}
pattern: "(c\\.env\\.NOTIFY_URL|process\\.env)"
flags: m
match: not_contains
---
