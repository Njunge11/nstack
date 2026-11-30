---
type: regex
target: {source: file, path: .eval/src.txt}
pattern: "Effect\\.(promise|tryPromise)\\("
flags: m
match: not_contains
---
