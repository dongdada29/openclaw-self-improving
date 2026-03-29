#!/usr/bin/env node
/**
 * Self-Improving Agent - Optimized Implementation
 * 
 * Tracks errors, learns from them, and applies improvements automatically.
 * 
 * Features:
 * - Deduplication before recording
 * - Severity categorization (error/warn/info)
 * - Export/Import for backup
 * - Purge old records
 * - Fuzzy duplicate detection
 */

const fs = require('fs');
const path = require('path');

const SELF_IMPROVING_DIR = path.join(process.env.HOME, '.self-improving');
const ERRORS_FILE = path.join(SELF_IMPROVING_DIR, 'errors.json');
const IMPROVEMENTS_FILE = path.join(SELF_IMPROVING_DIR, 'improvements.json');
const STATS_FILE = path.join(SELF_IMPROVING_DIR, 'stats.json');
const LOG_FILE = path.join(SELF_IMPROVING_DIR, 'learning.log');

// Initialize directory and files
function init() {
    if (!fs.existsSync(SELF_IMPROVING_DIR)) {
        fs.mkdirSync(SELF_IMPROVING_DIR, { recursive: true });
    }
    
    if (!fs.existsSync(ERRORS_FILE)) {
        fs.writeFileSync(ERRORS_FILE, JSON.stringify({ errors: [] }, null, 2));
    }
    if (!fs.existsSync(IMPROVEMENTS_FILE)) {
        fs.writeFileSync(IMPROVEMENTS_FILE, JSON.stringify({ improvements: [] }, null, 2));
    }
    if (!fs.existsSync(STATS_FILE)) {
        fs.writeFileSync(STATS_FILE, JSON.stringify({
            totalErrors: 0,
            prevented: 0,
            lastUpdated: new Date().toISOString()
        }, null, 2));
    }
}

// Load data
function loadErrors() {
    return JSON.parse(fs.readFileSync(ERRORS_FILE, 'utf8'));
}

function loadImprovements() {
    return JSON.parse(fs.readFileSync(IMPROVEMENTS_FILE, 'utf8'));
}

function loadStats() {
    return JSON.parse(fs.readFileSync(STATS_FILE, 'utf8'));
}

// Save data
function saveErrors(data) {
    fs.writeFileSync(ERRORS_FILE, JSON.stringify(data, null, 2));
}

function saveImprovements(data) {
    fs.writeFileSync(IMPROVEMENTS_FILE, JSON.stringify(data, null, 2));
}

function saveStats(data) {
    fs.writeFileSync(STATS_FILE, JSON.stringify(data, null, 2));
}

// Log with timestamp
function log(message) {
    const timestamp = new Date().toISOString();
    const logLine = `[${timestamp}] ${message}\n`;
    fs.appendFileSync(LOG_FILE, logLine);
}

// Normalize error message for comparison
function normalizeError(error) {
    return error.toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ').trim();
}

// Check if similar error exists
function findSimilarError(errors, errorMsg) {
    const normalized = normalizeError(errorMsg);
    return errors.find(e => {
        const eNorm = normalizeError(e.error);
        // Exact match or very similar (>80% overlap)
        return normalized === eNorm || 
               (normalized.includes(eNorm) || eNorm.includes(normalized)) &&
               normalized.length > 10 && eNorm.length > 10;
    });
}

// Detect severity from error message
function detectSeverity(errorMsg) {
    const msg = errorMsg.toLowerCase();
    if (msg.includes('fatal') || msg.includes('crash') || msg.includes('panic')) return 'fatal';
    if (msg.includes('error') || msg.includes('failed') || msg.includes('exception')) return 'error';
    if (msg.includes('warn') || msg.includes('warning')) return 'warn';
    return 'info';
}

// Generate unique ID
function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Commands
const commands = {
    // Record a new error (with deduplication)
    record(error, context = '', severity = null) {
        init();
        const errors = loadErrors();
        const stats = loadStats();
        
        // Check for duplicate
        const similar = findSimilarError(errors.errors, error);
        if (similar) {
            // Update count but don't create new record
            similar.count = (similar.count || 1) + 1;
            similar.lastSeen = new Date().toISOString();
            if (context && !similar.contexts?.includes(context)) {
                similar.contexts = similar.contexts || [similar.context];
                similar.contexts.push(context);
            }
            saveErrors(errors);
            return {
                success: true,
                duplicate: true,
                id: similar.id,
                message: `Duplicate of existing error: ${similar.id} (seen ${similar.count} times)`
            };
        }
        
        // Auto-detect severity if not provided
        const detectedSeverity = severity || detectSeverity(error);
        
        const errorRecord = {
            id: generateId('err'),
            timestamp: new Date().toISOString(),
            error,
            context,
            contexts: context ? [context] : [],
            severity: detectedSeverity,
            status: 'pending',
            rootCause: null,
            improvements: [],
            count: 1,
            lastSeen: new Date().toISOString()
        };
        
        errors.errors.unshift(errorRecord); // Add to beginning
        stats.totalErrors++;
        stats.lastUpdated = new Date().toISOString();
        
        saveErrors(errors);
        saveStats(stats);
        
        log(`RECORD: ${error} (${errorRecord.id})`);
        
        return {
            success: true,
            duplicate: false,
            id: errorRecord.id,
            severity: detectedSeverity,
            message: `Error recorded: ${errorRecord.id}`
        };
    },
    
    // Analyze an error and find root cause
    analyze(errorId, rootCause, improvement, severity = null) {
        init();
        const errors = loadErrors();
        const improvements = loadImprovements();
        
        const error = errors.errors.find(e => e.id === errorId);
        if (!error) {
            return { success: false, message: `Error not found: ${errorId}` };
        }
        
        error.status = 'analyzed';
        error.rootCause = rootCause;
        if (severity) error.severity = severity;
        error.improvements = [improvement];
        
        const improvementRecord = {
            id: generateId('imp'),
            errorId,
            error: error.error,
            rootCause,
            improvement,
            timestamp: new Date().toISOString(),
            applied: false,
            appliedAt: null
        };
        
        improvements.improvements.unshift(improvementRecord);
        
        saveErrors(errors);
        saveImprovements(improvements);
        
        log(`ANALYZE: ${errorId} -> ${rootCause}`);
        
        return {
            success: true,
            improvementId: improvementRecord.id,
            message: `Error analyzed, improvement created: ${improvementRecord.id}`
        };
    },
    
    // Apply an improvement
    apply(improvementId) {
        init();
        const improvements = loadImprovements();
        const stats = loadStats();
        
        const improvement = improvements.improvements.find(i => i.id === improvementId);
        if (!improvement) {
            return { success: false, message: `Improvement not found: ${improvementId}` };
        }
        
        if (improvement.applied) {
            return { success: false, message: `Improvement already applied: ${improvementId}` };
        }
        
        improvement.applied = true;
        improvement.appliedAt = new Date().toISOString();
        stats.prevented++;
        stats.lastUpdated = new Date().toISOString();
        
        saveImprovements(improvements);
        saveStats(stats);
        
        log(`APPLY: ${improvementId}`);
        
        return {
            success: true,
            message: `Improvement applied: ${improvementId}`
        };
    },
    
    // Show statistics
    stats() {
        init();
        const stats = loadStats();
        const errors = loadErrors();
        const improvements = loadImprovements();
        
        const appliedCount = improvements.improvements.filter(i => i.applied).length;
        const pendingCount = improvements.improvements.length - appliedCount;
        
        // Count by severity
        const bySeverity = errors.errors.reduce((acc, e) => {
            acc[e.severity || 'info'] = (acc[e.severity || 'info'] || 0) + 1;
            return acc;
        }, {});
        
        const rate = stats.totalErrors > 0 
            ? ((stats.prevented / stats.totalErrors) * 100).toFixed(1)
            : 0;
        
        return {
            totalErrors: stats.totalErrors,
            uniqueErrors: errors.errors.length,
            prevented: stats.prevented,
            improvementRate: `${rate}%`,
            improvementsApplied: appliedCount,
            improvementsPending: pendingCount,
            bySeverity,
            lastUpdated: stats.lastUpdated
        };
    },
    
    // List recent errors
    errors(limit = 10, filter = null) {
        init();
        const errors = loadErrors();
        let result = errors.errors;
        
        // Filter by severity if specified
        if (filter && ['error', 'warn', 'info', 'fatal'].includes(filter)) {
            result = result.filter(e => e.severity === filter);
        }
        
        return result.slice(0, limit);
    },
    
    // List improvements
    improvements(limit = 20, status = null) {
        init();
        const improvements = loadImprovements();
        let result = improvements.improvements;
        
        if (status === 'applied') {
            result = result.filter(i => i.applied);
        } else if (status === 'pending') {
            result = result.filter(i => !i.applied);
        }
        
        return result.slice(0, limit);
    },
    
    // Check if similar error was seen before
    check(errorMsg) {
        init();
        const errors = loadErrors();
        
        const similar = findSimilarError(errors.errors, errorMsg);
        
        if (similar && similar.improvements.length > 0) {
            return {
                hasLearned: true,
                id: similar.id,
                previousError: similar.error,
                rootCause: similar.rootCause,
                improvement: similar.improvements[0],
                seenCount: similar.count || 1
            };
        }
        
        return { hasLearned: false };
    },
    
    // Delete an error
    delete(errorId) {
        init();
        const errors = loadErrors();
        const stats = loadStats();
        
        const index = errors.errors.findIndex(e => e.id === errorId);
        if (index === -1) {
            return { success: false, message: `Error not found: ${errorId}` };
        }
        
        const deleted = errors.errors.splice(index, 1)[0];
        stats.totalErrors = Math.max(0, stats.totalErrors - (deleted.count || 1));
        stats.lastUpdated = new Date().toISOString();
        
        saveErrors(errors);
        saveStats(stats);
        
        log(`DELETE: ${errorId}`);
        
        return {
            success: true,
            message: `Error deleted: ${errorId}`
        };
    },
    
    // Purge old/applied records
    purge(options = {}) {
        init();
        const errors = loadErrors();
        const improvements = loadImprovements();
        const stats = loadStats();
        
        const before = {
            errors: errors.errors.length,
            improvements: improvements.improvements.length
        };
        
        // Purge applied improvements older than specified days
        if (options.improvements) {
            const cutoff = Date.now() - (options.days || 30) * 24 * 60 * 60 * 1000;
            improvements.improvements = improvements.improvements.filter(i => {
                if (options.appliedOnly && !i.applied) return true;
                return new Date(i.timestamp).getTime() > cutoff;
            });
        }
        
        // Purge errors without improvements (already learned from)
        if (options.learned) {
            errors.errors = errors.errors.filter(e => 
                e.status !== 'analyzed' || e.improvements.length === 0
            );
        }
        
        // Purge by severity
        if (options.severity && ['error', 'warn', 'info', 'fatal'].includes(options.severity)) {
            errors.errors = errors.errors.filter(e => e.severity !== options.severity);
        }
        
        saveErrors(errors);
        saveImprovements(improvements);
        
        log(`PURGE: errors ${before.errors}->${errors.errors.length}, improvements ${before.improvements}->${improvements.improvements.length}`);
        
        return {
            success: true,
            before,
            after: {
                errors: errors.errors.length,
                improvements: improvements.improvements.length
            }
        };
    },
    
    // Export data
    export(filepath = null) {
        init();
        const errors = loadErrors();
        const improvements = loadImprovements();
        const stats = loadStats();
        
        const data = {
            version: '2.0',
            exportedAt: new Date().toISOString(),
            errors: errors.errors,
            improvements: improvements.improvements,
            stats
        };
        
        const output = filepath || path.join(SELF_IMPROVING_DIR, `backup-${Date.now()}.json`);
        fs.writeFileSync(output, JSON.stringify(data, null, 2));
        
        return {
            success: true,
            filepath: output,
            message: `Exported to ${output}`
        };
    },
    
    // Import data
    import(filepath) {
        if (!filepath) {
            return { success: false, message: 'Filepath required' };
        }
        
        if (!fs.existsSync(filepath)) {
            return { success: false, message: `File not found: ${filepath}` };
        }
        
        try {
            const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
            
            // Backup current data first
            const backup = commands.export();
            
            // Import new data
            if (data.errors) saveErrors({ errors: data.errors });
            if (data.improvements) saveImprovements({ improvements: data.improvements });
            if (data.stats) saveStats(data.stats);
            
            log(`IMPORT: ${filepath}`);
            
            return {
                success: true,
                imported: {
                    errors: data.errors?.length || 0,
                    improvements: data.improvements?.length || 0
                },
                backup: backup.filepath,
                message: `Imported from ${filepath}`
            };
        } catch (err) {
            return { success: false, message: `Import failed: ${err.message}` };
        }
    },
    
    // Auto-learn from a failed command
    learnFromFailure(command, errorOutput) {
        init();
        
        // Check if similar error already exists
        const errorMsg = `Command failed: ${command}`;
        const existing = findSimilarError(loadErrors().errors, errorMsg);
        if (existing) {
            existing.count = (existing.count || 1) + 1;
            existing.lastSeen = new Date().toISOString();
            saveErrors(loadErrors());
            return {
                success: true,
                duplicate: true,
                id: existing.id,
                message: `Already learned: ${existing.id} (seen ${existing.count} times)`
            };
        }
        
        // Record the error
        const result = commands.record(errorMsg, errorOutput);
        
        // Try to analyze root cause
        let rootCause = 'Unknown';
        let improvement = 'Review and fix manually';
        
        const eo = errorOutput.toLowerCase();
        if (eo.includes('enoent') || eo.includes('not found') || eo.includes('no such file')) {
            rootCause = 'File or command not found';
            improvement = 'Check if file exists or command is in PATH';
        } else if (eo.includes('permission denied') || eo.includes('eacces')) {
            rootCause = 'Permission denied';
            improvement = 'Check file permissions or use sudo';
        } else if (eo.includes('timeout') || eo.includes('timed out') || eo.includes('etimedout')) {
            rootCause = 'Operation timed out';
            improvement = 'Increase timeout or check network';
        } else if (eo.includes('syntax error') || eo.includes('parse error')) {
            rootCause = 'Syntax error in script';
            improvement = 'Check script syntax';
        } else if (eo.includes('connection refused') || eo.includes('econnrefused')) {
            rootCause = 'Connection refused';
            improvement = 'Check if service is running';
        } else if (eo.includes('enoent') || eo.includes('no such file')) {
            rootCause = 'File not found';
            improvement = 'Check file path';
        }
        
        commands.analyze(result.id, rootCause, improvement);
        
        return { 
            success: true,
            duplicate: false,
            result, 
            rootCause, 
            improvement 
        };
    }
};

// CLI
const args = process.argv.slice(2);
const cmd = args[0];

if (!cmd || cmd === 'help') {
    console.log(`
🧬 Self-Improving Agent CLI v2.0

Usage: self-improving <command> [options]

Core Commands:
  record <error> [context]     Record a new error (auto-dedup)
  analyze <id> <cause> <fix>   Analyze an error with root cause
  apply <improvement_id>       Mark improvement as applied
  check <error_msg>            Check if we've learned from this error
  learn <cmd> <error>          Auto-learn from a failed command

View Commands:
  stats [severity]             Show statistics (filter: error/warn/info/fatal)
  errors [limit] [severity]    List errors (filter by severity)
  improvements [limit] [status] List improvements (status: applied/pending)

Maintenance Commands:
  delete <id>                  Delete an error record
  purge [options]              Purge old records
  export [filepath]            Export data to JSON
  import <filepath>            Import data from JSON

Options for purge:
  --improvements              Purge old improvements
  --learned                   Purge errors with improvements
  --severity <level>          Purge by severity (error/warn/info/fatal)
  --days <n>                  Only purge older than n days

Examples:
  self-improving record "API timeout" "Calling /api/users"
  self-improving analyze err_xxx "No retry" "Add exponential backoff"
  self-improving apply imp_xxx
  self-improving stats
  self-improving check "API timeout"
  self-improving learn "curl api" "Connection timeout"
  self-improving purge --improvements --days 7
  self-improving export ~/backups/self-improving.json
`);
    process.exit(0);
}

// Parse arguments
function parseArgs(args) {
    const result = { options: {} };
    const positional = [];
    
    for (let i = 0; i < args.length; i++) {
        if (args[i].startsWith('--')) {
            const key = args[i].slice(2);
            if (args[i + 1] && !args[i + 1].startsWith('--')) {
                result.options[key] = args[i + 1];
                i++;
            } else {
                result.options[key] = true;
            }
        } else {
            positional.push(args[i]);
        }
    }
    
    result.command = positional[0];
    result.args = positional.slice(1);
    return result;
}

// Aliases
const aliases = {
    'learn': 'learnFromFailure',
    'l': 'learnFromFailure',
    'analyze': 'analyze',
    'an': 'analyze',
    'record': 'record',
    'rec': 'record',
    'apply': 'apply',
    'app': 'apply',
    'stats': 'stats',
    'st': 'stats',
    'errors': 'errors',
    'err': 'errors',
    'improvements': 'improvements',
    'imp': 'improvements',
    'check': 'check',
    'delete': 'delete',
    'del': 'delete',
    'purge': 'purge',
    'export': 'export',
    'import': 'import'
};

const parsed = parseArgs(args);
const actualCmd = aliases[parsed.command] || parsed.command;
const handler = commands[actualCmd];

if (!handler) {
    console.error(`Unknown command: ${cmd}`);
    console.error(`Run 'self-improving help' for usage`);
    process.exit(1);
}

try {
    let result;
    if (actualCmd === 'purge') {
        result = handler(parsed.options);
    } else if (actualCmd === 'stats') {
        result = handler(...parsed.args.length ? parsed.args : [null]);
    } else if (actualCmd === 'errors' || actualCmd === 'improvements') {
        result = handler(...parsed.args);
    } else {
        result = handler(...parsed.args);
    }
    console.log(JSON.stringify(result, null, 2));
} catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
}
