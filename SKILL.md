---
name: openclaw-self-improving
description: |
  Self-improvement through error tracking. Use when: fixing bugs, learning from mistakes, improving prompts, or any self-optimization task.
  Status: OPTIMIZED v2.0 (2026-03-29)
metadata:
  {
    "openclaw": { "emoji": "🧬", "requires": {} },
  }
---

# Self-Improving Agent

> 🧬 Automatically learn from errors and improve over time

**Version**: 2.0 | **Status**: ✅ Fully Functional

## Features

| Feature | Description |
|---------|-------------|
| **Auto-Dedup** | Won't record same error twice - updates count instead |
| **Severity Detection** | Auto-categorizes errors (fatal/error/warn/info) |
| **Root Cause Analysis** | Auto-detects common error patterns |
| **Statistics** | Track improvement rate by severity |
| **Export/Import** | Backup and restore data |
| **Purge** | Clean up old records |

## CLI Usage

```bash
self-improving <command> [options]
```

### Core Commands

```bash
# Record an error (auto-deduplicates)
self-improving record "API timeout" "Calling /api/users"

# Analyze error with root cause
self-improving analyze <id> "No retry" "Add exponential backoff"

# Mark improvement as applied
self-improving apply <improvement_id>

# Auto-learn from a failed command (recommended!)
self-improving learn "curl api" "Connection timeout"

# Check if we've learned from this error
self-improving check "API timeout"
```

### View Commands

```bash
# Show statistics
self-improving stats

# List errors (with optional severity filter)
self-improving errors 10 error

# List improvements (applied/pending)
self-improving improvements 20 pending
```

### Maintenance Commands

```bash
# Delete an error
self-improving delete <id>

# Purge old records
self-improving purge --improvements --days 7
self-improving purge --learned
self-improving purge --severity warn

# Export/Import backup
self-improving export ~/backups/self-improving.json
self-improving import ~/backups/self-improving.json
```

## Auto-Detection Patterns

| Error Pattern | Root Cause | Improvement |
|---------------|------------|-------------|
| ENOENT / not found | File/command not found | Check if file exists |
| permission denied / EACCES | Permission issue | Check permissions or sudo |
| timeout / ETIMEDOUT | Operation timeout | Increase timeout |
| Syntax error | Script syntax error | Check script syntax |
| Connection refused / ECONNREFUSED | Service not running | Check if service is running |

## Data Storage

```
~/.self-improving/
├── errors.json       # Error records with deduplication
├── improvements.json # Improvement records
├── stats.json        # Statistics
└── learning.log     # Activity log
```

## Statistics Output

```json
{
  "totalErrors": 10,
  "uniqueErrors": 7,
  "prevented": 3,
  "improvementRate": "30.0%",
  "improvementsApplied": 2,
  "improvementsPending": 5,
  "bySeverity": {
    "fatal": 1,
    "error": 5,
    "warn": 2,
    "info": 2
  }
}
```

## Installation

```bash
# Clone your custom version
git clone https://github.com/dongdada29/openclaw-self-improving.git ~/workspace/skills/openclaw-self-improving

# Link CLI tool
ln -sf ~/workspace/skills/openclaw-self-improving/scripts/self-improving.js ~/bin/self-improving
chmod +x ~/bin/self-improving
```

## Example Workflow

```bash
# 1. Command fails
curl api.example.com
# Error: Connection timeout

# 2. Auto-learn
self-improving learn "curl api.example.com" "Connection timeout"

# 3. Check what we learned
self-improving check "timeout"
# → Returns improvement suggestion

# 4. Apply fix
# (You manually fix the issue)

# 5. Mark as prevented
self-improving apply imp_xxx

# 6. View stats
self-improving stats
# → improvementRate increases
```

## GitHub

https://github.com/dongdada29/openclaw-self-improving

---

*Learn from every mistake, improve with every iteration.*
