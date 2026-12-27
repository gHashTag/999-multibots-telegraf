#!/bin/bash
# Backup chat and shelf_files tables before migration

echo "=== Starting backup of chat and shelf_files tables ==="
echo "Date: $(date)"
echo

# Check if psql is available
if ! command -v psql &> /dev/null; then
    echo "Error: psql command not found"
    exit 1
fi

# Check if required environment variables are set
if [ -z "$SUPABASE_URL" ] || [ -z "$SUPABASE_SERVICE_KEY" ]; then
    echo "Error: SUPABASE_URL and SUPABASE_SERVICE_KEY environment variables must be set"
    exit 1
fi

# Create backup directory
BACKUP_DIR="./backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "Creating backup in $BACKUP_DIR"
echo

# Backup shelf_files table
echo "=== Backing up shelf_files table ==="
psql "$SUPABASE_URL" -c "\copy shelf_files TO '$BACKUP_DIR/shelf_files_backup.csv' WITH CSV HEADER"
if [ $? -eq 0 ]; then
    echo "✓ shelf_files backed up successfully"
    echo "Size: $(du -h $BACKUP_DIR/shelf_files_backup.csv)"
else
    echo "✗ Failed to backup shelf_files"
fi
echo

# Backup chat table (assuming it exists and is relevant)
echo "=== Backing up chat table ==="
psql "$SUPABASE_URL" -c "\copy chat TO '$BACKUP_DIR/chat_backup.csv' WITH CSV HEADER" 2>/dev/null
if [ $? -eq 0 ]; then
    echo "✓ chat backed up successfully"
    echo "Size: $(du -h $BACKUP_DIR/chat_backup.csv)"
else
    echo "✗ Chat table doesn't exist or failed to backup"
fi
echo

# Backup any other relevant tables
echo "=== Backing up other relevant tables ==="
psql "$SUPABASE_URL" -c "\copy users TO '$BACKUP_DIR/users_backup.csv' WITH CSV HEADER" 2>/dev/null
if [ $? -eq 0 ]; then
    echo "✓ users backed up successfully"
    echo "Size: $(du -h $BACKUP_DIR/users_backup.csv)"
else
    echo "✗ Users table doesn't exist or failed to backup"
fi
echo

# Create a backup manifest
echo "=== Creating backup manifest ==="
cat > "$BACKUP_DIR/backup_manifest.txt" << EOF
Backup created: $(date)
Backup location: $BACKUP_DIR
Tables backed up:
- shelf_files
- chat (if exists)
- users (if exists)

Backup script: scripts/backup-chat-shelf.sh
EOF

echo "✓ Backup manifest created"
echo
echo "=== Backup complete ==="
echo "Backup directory: $BACKUP_DIR"
echo "Total size: $(du -h $BACKUP_DIR | cut -f1)"