#!/bin/bash
# Check current permissions of /var/lib/t27-files and suggest changes

echo "=== Current /var/lib/t27-file Permissions ==="
ls -ld /var/lib/t27-files 2>/dev/null || echo "Directory not found"
echo

echo "=== Current owner and group ==="
stat /var/lib/t27-files 2>/dev/null || echo "Cannot get stat info"
echo

echo "=== Suggested changes ==="
echo "Current: nobody:nogroup 0700"
echo "Should be: t27-files:t27-files 0750"
echo
echo "Commands to run:"
echo "sudo chown t27-files:t27-files /var/lib/t27-files"
echo "sudo chmod 0750 /var/lib/t27-files"
echo

echo "=== Impact analysis ==="
echo "- The t27-files user needs to exist"
echo "- The t27-files group needs to exist"
echo "- The service needs to be running as t27-files user"
echo "- The service needs write access to /var/lib/t27-files"
echo

# Check if user exists
if id "t27-files" &>/dev/null; then
    echo "✓ t27-files user exists"
else
    echo "✗ t27-files user does not exist - need to create"
fi

# Check if group exists
if getent group "t27-files" &>/dev/null; then
    echo "✓ t27-files group exists"
else
    echo "✗ t27-files group does not exist - need to create"
fi

echo
echo "=== Commands to set up user and group ==="
echo "sudo groupadd t27-files"
echo "sudo useradd -g t27-files t27-files"
echo "sudo chown -R t27-files:t27-files /var/lib/t27-files"
echo "sudo chmod -R 0750 /var/lib/t27-files"