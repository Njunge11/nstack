---
type: regex
target: {source: file, path: .eval/src.txt}
pattern: "(Effect\\.runPromise|Effect\\.runSync|ManagedRuntime\\.make|runtime\\.runPromise)"
flags: m
match: not_contains
---
