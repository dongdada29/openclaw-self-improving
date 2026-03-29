#!/bin/bash
# Self-Improving Agent - Error Recording Script
# Usage: ./record-error.sh "error message" "context"

set -e

SELF_IMPROVING_DIR="$HOME/.self-improving"
ERRORS_FILE="$SELF_IMPROVING_DIR/errors.json"
IMPROVEMENTS_FILE="$SELF_IMPROVING_DIR/improvements.json"
STATS_FILE="$SELF_IMPROVING_DIR/stats.json"

# Create directory if not exists
mkdir -p "$SELF_IMPROVING_DIR"

# Initialize files if not exists
init_files() {
    if [ ! -f "$ERRORS_FILE" ]; then
        echo '{"errors":[],"total":0}' > "$ERRORS_FILE"
    fi
    if [ ! -f "$IMPROVEMENTS_FILE" ]; then
        echo '{"improvements":[]}' > "$IMPROVEMENTS_FILE"
    fi
    if [ ! -f "$STATS_FILE" ]; then
        echo '{"total_errors":0,"unique_errors":0,"prevented":0,"last_updated":"'"$(date -Iseconds)"'"}' > "$STATS_FILE"
    fi
}

# Record a new error
record_error() {
    init_files
    
    ERROR_MSG="$1"
    CONTEXT="$2"
    TIMESTAMP=$(date -Iseconds)
    ERROR_ID="err_$(date +%s)_$RANDOM"
    
    # Create error record
    ERROR_RECORD=$(cat << EOF
{
    "id": "$ERROR_ID",
    "timestamp": "$TIMESTAMP",
    "error": "$(echo "$ERROR_MSG" | sed 's/"/\\"/g')",
    "context": "$(echo "$CONTEXT" | sed 's/"/\\"/g')",
    "status": "pending",
    "rootCause": null,
    "improvements": []
}
EOF
)
    
    # Add to errors array
    local errors=$(cat "$ERRORS_FILE")
    local new_errors=$(echo "$errors" | jq ".errors + [$ERROR_RECORD]" 2>/dev/null || echo "$errors")
    echo "$new_errors" > "$ERRORS_FILE"
    
    # Update stats
    local total=$(cat "$ERRORS_FILE" | jq '.total_errors + 1')
    cat "$STATS_FILE" | jq ".total_errors = $total | .last_updated = \"$TIMESTAMP\"" > "$STATS_FILE.tmp" && mv "$STATS_FILE.tmp" "$STATS_FILE"
    
    echo "✅ Error recorded: $ERROR_ID"
    echo "$ERROR_ID"
}

# Mark error as analyzed with root cause
analyze_error() {
    init_files
    
    ERROR_ID="$1"
    ROOT_CAUSE="$2"
    IMPROVEMENT="$3"
    
    # Update error record
    local errors=$(cat "$ERRORS_FILE")
    local updated=$(echo "$errors" | jq \
        ".errors |= [.[] | if .id == \"$ERROR_ID\" then .rootCause = \"$ROOT_CAUSE\" | .improvements = [\"$IMPROVEMENT\"] | .status = \"analyzed\" else . end]" \
        2>/dev/null)
    echo "$updated" > "$ERRORS_FILE"
    
    # Add improvement
    local improvements=$(cat "$IMPROVEMENTS_FILE")
    local new_improvement=$(cat << EOF
{
    "id": "imp_$(date +%s)",
    "errorId": "$ERROR_ID",
    "rootCause": "$(echo "$ROOT_CAUSE" | sed 's/"/\\"/g')",
    "improvement": "$(echo "$IMPROVEMENT" | sed 's/"/\\"/g')",
    "timestamp": "$(date -Iseconds)",
    "applied": false
}
EOF
)
    new_improvements=$(echo "$improvements" | jq ".improvements + [$new_improvement]" 2>/dev/null || echo "$improvements")
    echo "$new_improvements" > "$IMPROVEMENTS_FILE"
    
    echo "✅ Error analyzed: $ERROR_ID"
}

# Mark improvement as applied
apply_improvement() {
    init_files
    
    IMP_ID="$1"
    
    local improvements=$(cat "$IMPROVEMENTS_FILE")
    local updated=$(echo "$improvements" | jq \
        ".improvements |= [.[] | if .id == \"$IMP_ID\" then .applied = true else . end]" \
        2>/dev/null)
    echo "$updated" > "$IMPROVEMENTS_FILE"
    
    # Update prevented count
    local prevented=$(cat "$STATS_FILE" | jq '.prevented + 1')
    cat "$STATS_FILE" | jq ".prevented = $prevented | .last_updated = \"$(date -Iseconds)\"" > "$STATS_FILE.tmp" && mv "$STATS_FILE.tmp" "$STATS_FILE"
    
    echo "✅ Improvement applied: $IMP_ID"
}

# Get stats
get_stats() {
    init_files
    
    echo "=== Self-Improving Agent Stats ==="
    cat "$STATS_FILE" | jq -r '
        "Total Errors: \(.total_errors)
Unique Errors: \(.total_errors)
Prevented: \(.prevented)
Last Updated: \(.last_updated)
Improvement Rate: \(
    if .total_errors > 0 then 
        (.prevented / .total_errors * 100 | . * 100 | floor / 100) 
    else 0 
    end
)%"
'
}

# List recent errors
list_errors() {
    init_files
    
    echo "=== Recent Errors ==="
    cat "$ERRORS_FILE" | jq -r '.errors[-10:][] | "\(.id) | \(.status) | \(.error[0:60])..."'
}

# List improvements
list_improvements() {
    init_files
    
    echo "=== Improvements ==="
    cat "$IMPROVEMENTS_FILE" | jq -r '.improvements[] | "\(.id) | applied:\(.applied) | \(.improvement[0:50])..."'
}

# Main command router
case "$1" in
    record)
        record_error "$2" "$3"
        ;;
    analyze)
        analyze_error "$2" "$3" "$4"
        ;;
    apply)
        apply_improvement "$2"
        ;;
    stats)
        get_stats
        ;;
    errors)
        list_errors
        ;;
    improvements)
        list_improvements
        ;;
    *)
        echo "Self-Improving Agent CLI"
        echo ""
        echo "Usage: $0 <command> [args]"
        echo ""
        echo "Commands:"
        echo "  record <error> <context>   Record a new error"
        echo "  analyze <id> <cause> <fix> Analyze an error"
        echo "  apply <improvement_id>     Mark improvement as applied"
        echo "  stats                      Show statistics"
        echo "  errors                     List recent errors"
        echo "  improvements               List improvements"
        ;;
esac
