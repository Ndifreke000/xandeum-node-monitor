FROM node:20-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Vite writes this address into the page while building, so it is a build argument
ARG VITE_API_URL=http://localhost:3001
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:stable-alpine
COPY --from=builder /app/dist /usr/share/nginx/html
# Unknown paths open the app. /api does not exist here: the Rust server does that work.
RUN echo 'server { \
    listen 80; \
    root /usr/share/nginx/html; \
    location /api/ { return 404; } \
    location / { try_files $uri $uri/ /index.html; } \
    }' > /etc/nginx/conf.d/default.conf
EXPOSE 80
