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

# Claude Code is not open source, so the image does not carry it: docker/start.sh installs it from
# npm into the home volume, on the computer of whoever runs the container, and it updates itself there.
ENV NPM_CONFIG_PREFIX=/home/node/.local PATH=/home/node/.local/bin:$PATH SHELL=/bin/bash LANG=C.UTF-8
USER node
WORKDIR /projects
EXPOSE 6080
ENTRYPOINT ["tini", "--", "orquestra"]
