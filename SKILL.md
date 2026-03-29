---
name: self-improving-agent
description: |
  Self-improvement through error tracking. Use when: fixing bugs, learning from mistakes, improving prompts, or any self-optimization task.
  Status: IMPLEMENTED (2026-03-29)
metadata:
  {
    "openclaw": { "emoji": "🧬", "requires": {} },
  }
---

# Self-Improving Agent

> **Status**: ✅ IMPLEMENTED (2026-03-29)

自动从错误中学习并改进。

## 核心概念

```
每次错误 → 记录 → 分析 → 改进 → 下次不再犯
```

## 命令行工具

**安装位置**: `~/bin/self-improving`

**常用命令:**

```bash
# 记录错误
self-improving record "错误信息" "上下文"

# 分析错误（找根因）
self-improving analyze <id> "根因" "改进方案"

# 标记改进已应用
self-improving apply <improvement_id>

# 查看统计
self-improving stats

# 查看错误列表
self-improving errors

# 查看改进列表
self-improving improvements

# 检查是否学过类似错误
self-improving check "错误信息"

# 自动学习（推荐！）
self-improving learn "失败的命令" "错误输出"
```

## 使用示例

### 1. 自动学习失败命令

```bash
# 当命令失败时，自动分析根因
self-improving learn "curl api.example.com" "Connection timeout after 30s"

# 输出:
# {
#   "result": { "id": "err_xxx", "success": true },
#   "rootCause": "Operation timed out",
#   "improvement": "Increase timeout or check network"
# }
```

### 2. 手动记录错误

```bash
self-improving record "API timeout" "Calling /api/users"
self-improving analyze err_xxx "No retry mechanism" "Add exponential backoff"
self-improving apply imp_xxx
```

### 3. 检查是否已学习

```bash
self-improving check "API timeout"
# 如果学过，返回之前的改进方案
```

## 数据存储

| 文件 | 位置 |
|------|------|
| 错误记录 | `~/.self-improving/errors.json` |
| 改进记录 | `~/.self-improving/improvements.json` |
| 统计数据 | `~/.self-improving/stats.json` |
| 学习日志 | `~/.self-improving/learning.log` |

## 统计数据

```bash
self-improving stats
# 输出:
# {
#   "totalErrors": 5,
#   "prevented": 3,
#   "improvementRate": "60%",
#   "improvementsApplied": 2,
#   "improvementsPending": 1
# }
```

## 自动根因分析

learn 命令会根据错误输出自动判断根因：

| 错误特征 | 根因 | 改进建议 |
|---------|------|---------|
| ENOENT / not found | 文件或命令不存在 | 检查文件是否存在 |
| permission denied | 权限不足 | 检查文件权限或使用 sudo |
| timeout / Timed out | 操作超时 | 增加超时时间或检查网络 |
| Syntax error | 语法错误 | 检查脚本语法 |

## 与 OpenClaw 集成

当 OpenClaw 执行命令失败时，可以调用 self-improving 来记录学习。

## 实现文件

- `scripts/self-improving.js` - Node.js 主实现
- `scripts/record-error.sh` - Bash 备用实现
- 数据目录: `~/.self-improving/`

---

*学习数据会持久化存储，越用越聪明！*
