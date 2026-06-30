# syntax=docker/dockerfile:1
# ---- Stage 1: build ----
FROM node:20-alpine AS build
WORKDIR /app

# Build-time backend URL (override at build with: --build-arg REACT_APP_BACKEND_URL=...)
ARG REACT_APP_BACKEND_URL=http://localhost:8001
ENV REACT_APP_BACKEND_URL=$REACT_APP_BACKEND_URL

COPY package.json yarn.lock* ./
RUN yarn install --frozen-lockfile --network-timeout 600000

COPY . .
RUN yarn build

# ---- Stage 2: serve via nginx ----
FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
