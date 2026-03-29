#!/usr/bin/env node
/**
 * Self-Improving Agent - Node.js Implementation
 * 
 * Tracks errors, learns from them, and applies improvements automatically.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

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
        fs.writeFileSync(ERRORS_FILE, JSON.stringify({ errors: [], total: 0 }, null, 2));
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

// Commands
const commands = {
    // Record a new error
    record(error, context = '') {
        init();
        const errors = loadErrors();
        const stats = loadStats();
        
        const errorRecord = {
            id: `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            timestamp: new Date().toISOString(),
            error,
            context,
            status: 'pending',
            rootCause: null,
            improvements: []
        };
        
        errors.errors.unshift(errorRecord); // Add to beginning
        errors.total++;
        stats.totalErrors++;
        stats.lastUpdated = new Date().toISOString();
        
        saveErrors(errors);
        saveStats(stats);
        
        log(`RECORD: ${error} (${errorRecord.id})`);
        
        return {
            success: true,
            id: errorRecord.id,
            message: `Error recorded: ${errorRecord.id}`
        };
    },
    
    // Analyze an error and find root cause
    analyze(errorId, rootCause, improvement) {
        init();
        const errors = loadErrors();
        const improvements = loadImprovements();
        
        const error = errors.errors.find(e => e.id === errorId);
        if (!error) {
            return { success: false, message: `Error not found: ${errorId}` };
        }
        
        error.status = 'analyzed';
        error.rootCause = rootCause;
        error.improvements = [improvement];
        
        const improvementRecord = {
            id: `imp_${Date.now()}`,
            errorId,
            rootCause,
            improvement,
            timestamp: new Date().toISOString(),
            applied: false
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
        const improvements = loadImprovements();
        
        const appliedCount = improvements.improvements.filter(i => i.applied).length;
        const pendingCount = improvements.improvements.length - appliedCount;
        
        const rate = stats.totalErrors > 0 
            ? ((stats.prevented / stats.totalErrors) * 100).toFixed(1)
            : 0;
        
        return {
            totalErrors: stats.totalErrors,
            prevented: stats.prevented,
            improvementRate: `${rate}%`,
            improvementsApplied: appliedCount,
            improvementsPending: pendingCount,
            lastUpdated: stats.lastUpdated
        };
    },
    
    // List recent errors
    errors(limit = 10) {
        init();
        const errors = loadErrors();
        return errors.errors.slice(0, limit);
    },
    
    // List improvements
    improvements(limit = 20) {
        init();
        const improvements = loadImprovements();
        return improvements.improvements.slice(0, limit);
    },
    
    // Check if similar error was seen before
    check(errorMsg) {
        init();
        const errors = loadErrors();
        
        // Simple fuzzy match
        const similar = errors.errors.find(e => 
            e.error.toLowerCase().includes(errorMsg.toLowerCase()) ||
            errorMsg.toLowerCase().includes(e.error.toLowerCase())
        );
        
        if (similar && similar.improvements.length > 0) {
            return {
                hasLearned: true,
                previousError: similar.error,
                improvement: similar.improvements[0]
            };
        }
        
        return { hasLearned: false };
    },
    
    // Auto-learn from a failed command
    learnFromFailure(command, errorOutput) {
        init();
        
        // Record the error
        const result = commands.record(`Command failed: ${command}`, errorOutput);
        
        // Try to analyze root cause
        let rootCause = 'Unknown';
        let improvement = 'Review and fix manually';
        
        if (errorOutput.includes('ENOENT') || errorOutput.includes('not found') || errorOutput.includes('No such file or directory')) {
            rootCause = 'File or command not found';
            improvement = 'Check if file exists or command is in PATH';
        } else if (errorOutput.includes('permission denied')) {
            rootCause = 'Permission denied';
            improvement = 'Check file permissions or use sudo';
        } else if (errorOutput.includes('timeout') || errorOutput.includes('Timed out')) {
            rootCause = 'Operation timed out';
            improvement = 'Increase timeout or check network';
        } else if (errorOutput.includes('Syntax error')) {
            rootCause = 'Syntax error in script';
            improvement = 'Check script syntax';
        }
        
        commands.analyze(result.id, rootCause, improvement);
        
        return { result, rootCause, improvement };
    }
};

// CLI
const args = process.argv.slice(2);
const cmd = args[0];

if (!cmd || cmd === 'help') {
    console.log(`
🧬 Self-Improving Agent CLI

Usage: self-improving <command> [options]

Commands:
  record <error> [context]     Record a new error
  analyze <id> <cause> <fix>   Analyze an error with root cause
  apply <improvement_id>       Mark improvement as applied
  stats                        Show statistics
  errors [limit]               List recent errors (default: 10)
  improvements [limit]         List improvements (default: 20)
  check <error_msg>            Check if we've learned from this error
  learn <command> <error>      Auto-learn from a failed command
  help                         Show this help

Examples:
  self-improving record "API timeout" "Calling user API"
  self-improving analyze err_123 "No timeout set" "Add 10s timeout"
  self-improving apply imp_456
  self-improving stats
  self-improving check "API timeout"
  self-improving learn "curl api" "Connection timeout"
`);
    process.exit(0);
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
    'check': 'check'
};

const actualCmd = aliases[cmd] || cmd;
const handler = commands[actualCmd];
if (!handler) {
    console.error(`Unknown command: ${cmd}`);
    process.exit(1);
}

try {
    const result = handler(...args.slice(1));
    console.log(JSON.stringify(result, null, 2));
} catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
}
