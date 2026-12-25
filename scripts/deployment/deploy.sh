#!/bin/bash

# Script for deploying to remote server
# Environment variables required:
# - DEPLOY_SSH_KEY: Path to SSH private key (default: ~/.ssh/id_rsa)
# - DEPLOY_SERVER: Server address with user (default: from .env)
# - DEPLOY_APP_DIR: Application directory on server (default: /opt/app/999-multibots-telegraf)

set -e

# Load environment variables if .env exists
if [ -f ".env" ]; then
  source .env
fi

# Set defaults if not provided
SSH_KEY="${DEPLOY_SSH_KEY:-~/.ssh/id_rsa}"
SERVER="${DEPLOY_SERVER:-root@999-multibots-u14194.vm.elestio.app}"
APP_DIR="${DEPLOY_APP_DIR:-/opt/app/999-multibots-telegraf}"

echo "🚀 Подключаюсь к серверу и запускаю обновление..."
echo "📡 Сервер: $SERVER"
echo "📁 Директория: $APP_DIR"

ssh -i "$SSH_KEY" "$SERVER" "cd $APP_DIR && git pull && chmod +x scripts/deployment/update-docker.sh && ./scripts/deployment/update-docker.sh"

echo "✅ Команда обновления отправлена на сервер!"
