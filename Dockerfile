# Этап сборки
FROM node:20-alpine as builder

WORKDIR /app

# Создаем пользователя node если его нет
RUN addgroup -g 1000 node && adduser -u 1000 -G node -s /bin/sh -D node || true

# Меняем владельца директории
RUN chown -R node:node /app

# Переключаемся на пользователя node
USER node

COPY --chown=node:node package*.json ./
RUN npm install

COPY --chown=node:node . .

# Выполняем сборку TypeScript
RUN npm run build

# Финальный этап
FROM node:20-alpine

WORKDIR /app

# Устанавливаем зависимости для Ansible
RUN apk add --no-cache \
    python3 \
    py3-pip \
    openssh-client \
    sshpass \
    nginx

# Создаем виртуальное окружение и устанавливаем Ansible
RUN python3 -m venv /opt/ansible-venv \
    && . /opt/ansible-venv/bin/activate \
    && pip install --no-cache-dir ansible

# Создаем пользователя node если его нет
RUN addgroup -g 1000 node && adduser -u 1000 -G node -s /bin/sh -D node || true

# Меняем владельца директории
RUN chown -R node:node /app

# Переключаемся на пользователя node
USER node

COPY --chown=node:node package*.json ./
RUN npm install --omit=dev

# Копируем только необходимые файлы из этапа сборки
COPY --chown=node:node --from=builder /app/dist ./dist

# Экспортируем порт для API и боты
EXPOSE 3000 3001 3002 3003 3004 3005 3006 3007 2999

CMD ["node", "dist/bot.js"]