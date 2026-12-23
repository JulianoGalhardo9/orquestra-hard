# The app draws on a virtual screen, seen in the browser through noVNC. See docker/start.sh.

FROM node:24-bookworm AS build
WORKDIR /src
COPY package.json package-lock.json ./
COPY scripts/postinstall.cjs scripts/
RUN npm ci
COPY . .
RUN npx electron-vite build \
  && npx electron-builder --linux dir --publish never \
  && mv release/linux*-unpacked /app

FROM node:24-bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates curl git less procps ripgrep tini \
    novnc openbox tigervnc-standalone-server tigervnc-tools websockify \
    fonts-dejavu-core fonts-noto-color-emoji \
    libasound2 libatk-bridge2.0-0 libgbm1 libgtk-3-0 libnss3 libxss1 libxtst6 \
  && rm -rf /var/lib/apt/lists/*

# Downloaded when the image is built, on the computer of whoever builds it.
ARG CLAUDE_CODE_VERSION=latest
RUN npm install -g "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}" && npm cache clean --force

# On Linux the user must match the owner of the mounted projects, or the agents cannot write.
ARG UID=1000
RUN if [ "$UID" != 1000 ]; then usermod --uid "$UID" node && chown -R node /home/node; fi

# Mounted projects may belong to another user id, which git refuses by default.
RUN git config --system --add safe.directory '*' \
  && mkdir -p /projects /tmp/.X11-unix \
  && chown node:node /projects \
  && chmod 1777 /tmp/.X11-unix

COPY --from=build /app /opt/orquestra
COPY docker/openbox.xml /etc/orquestra/openbox.xml
COPY --chmod=755 docker/start.sh /usr/local/bin/orquestra

# The image is replaced to update, never from inside.
ENV DISABLE_AUTOUPDATER=1 SHELL=/bin/bash LANG=C.UTF-8
USER node
WORKDIR /projects
EXPOSE 6080
ENTRYPOINT ["tini", "--", "orquestra"]
