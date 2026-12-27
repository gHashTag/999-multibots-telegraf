#!/bin/bash
# Disk space analysis script to identify what's taking up 21GB

echo "=== Disk Usage Analysis ==="
echo "Date: $(date)"
echo

# Check overall disk usage
echo "=== Overall Disk Usage ==="
df -h /
echo

# Check specific directories as requested
echo "=== /var/log usage ==="
du -sh /var/log 2>/dev/null || echo "Cannot access /var/log"
echo

echo "=== /var/lib/docker usage ==="
du -sh /var/lib/docker 2>/dev/null || echo "Cannot access /var/lib/docker"
echo

echo "=== /opt usage ==="
du -sh /opt 2>/dev/null || echo "Cannot access /opt"
echo

echo "=== ~/.cache usage ==="
du -sh ~/.cache 2>/dev/null || echo "Cannot access ~/.cache"
echo

# Check specific log files
echo "=== Large log files in /var/log ==="
find /var/log -type f -size +100M -exec ls -lh {} \; 2>/dev/null | head -20
echo

# Check Docker images and containers
echo "=== Docker disk usage ==="
docker system df 2>/dev/null || echo "Docker not available"
echo

# Check specific directories that might be growing
echo "=== Potential large directories ==="
du -x /var/log/* | sort -hr | head -10 2>/dev/null || echo "Cannot analyze /var/log"
echo

du -x /opt/* | sort -hr | head -10 2>/dev/null || echo "Cannot analyze /opt"
echo

# Check system journals
echo "=== Journalctl disk usage ==="
journalctl --disk-usage 2>/dev/null || echo "Cannot check journal size"
echo

# List the 20 largest files on the system
echo "=== Top 20 largest files ==="
find / -type f -printf "%s\t%p\n" 2>/dev/null | sort -nr | head -20 | awk '{printf "%.1fGB\t%s\n", $1/1024/1024/1024, $2}'
echo

echo "=== Analysis complete ==="