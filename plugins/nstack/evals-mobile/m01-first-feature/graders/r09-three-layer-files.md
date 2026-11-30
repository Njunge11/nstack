---
type: regex
target: {source: file, path: .eval/src.txt}
pattern: "(?=[\\s\\S]*\\.routes\\.ts$)(?=[\\s\\S]*\\.service\\.ts$)(?=[\\s\\S]*\\.repo\\.ts$)"
flags: m
weight: 2
---
