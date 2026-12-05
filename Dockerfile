# Image kerja remotion-sea: Ubuntu 24.04 + Node 22 + dependensi Chrome headless + font + faster-whisper.
# Dipakai oleh docker-compose.yml (Studio) dan .devcontainer (VS Code). Jalan di Intel/AMD dan Apple Silicon.
FROM node:22-bookworm-slim AS node

FROM ubuntu:24.04

# false = lewati faster-whisper (image ±600 MB lebih kecil; transkripsi tidak tersedia)
ARG WITH_WHISPER=true
# true hanya untuk lingkungan tanpa akses ke server unduhan Chrome milik Remotion
ARG SKIP_BROWSER_DOWNLOAD=false

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates git \
      libnss3 libdbus-1-3 libatk1.0-0t64 libgbm1 libasound2t64 libxrandr2 libxkbcommon0 \
      libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0t64 libpango-1.0-0 libcairo2 libcups2t64 \
      fonts-inter fonts-jetbrains-mono fonts-dejavu-core fonts-noto-color-emoji \
      python3 python3-venv openssl \
    && rm -rf /var/lib/apt/lists/*

# Node 22 dari image resmi
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
 && node -v && npm -v

RUN if [ "$WITH_WHISPER" = "true" ]; then \
      python3 -m venv /opt/whisper && /opt/whisper/bin/pip install --no-cache-dir faster-whisper; \
    fi
ENV PATH=/opt/whisper/bin:$PATH \
    HF_HOME=/cache/hf \
    WATCHPACK_POLLING=true

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
RUN if [ "$SKIP_BROWSER_DOWNLOAD" != "true" ]; then npx remotion browser ensure; fi
COPY . .

EXPOSE 3123 3124 3443
CMD ["npm", "run", "dev", "--", "--port=3123", "--ipv4", "--no-open"]
