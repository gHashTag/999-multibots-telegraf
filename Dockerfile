<<<<<<< HEAD
# Этап сборки
FROM node:20-alpine as builder

WORKDIR /app

COPY package*.json ./
RUN npm ci --ignore-scripts

COPY . .

# Выполняем сборку TypeScript
RUN npm run build

# Финальный этап
FROM node:20-alpine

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

WORKDIR /app

COPY package*.json ./
RUN npm ci --ignore-scripts --omit=dev
=======
FROM node:20-alpine

WORKDIR /app

# Установка глобальных пакетов
RUN npm install -g tsx

# Копируем файлы package.json и package-lock.json
COPY package*.json ./
>>>>>>> origin/main-with-tests

# Устанавливаем зависимости (включая рабочие и dev зависимости, но пропуская husky)
RUN npm ci --ignore-scripts

# Копируем исходный код приложения
COPY . .

# Создаем директорию для логов внутри контейнера
RUN mkdir -p /app/logs && \
    chmod -R 777 /app/logs

# Устанавливаем переменные окружения для production
ENV NODE_ENV=production
ENV LOG_DIR=/app/logs

# Экспонируем порты
EXPOSE 2999 3008

# Запускаем приложение
CMD ["npm", "run", "bots"]