#!/bin/sh
# Starts the virtual screen, serves it to the browser and runs the app in it.
set -eu
umask 077

# Claude Code is not open source and does not come in the image: the first start installs it from
# npm into the home volume. Without it the app still opens, with plain terminals.
if ! command -v claude > /dev/null 2>&1; then
  echo 'Instalando o Claude Code (só na primeira vez)...'
  mkdir -p "$NPM_CONFIG_PREFIX"
  if ! npm install -g --no-fund --no-audit --no-update-notifier --loglevel=error "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION:-latest}"; then
    echo 'Não foi possível instalar o Claude Code. O app abre sem ele: confira a internet e inicie de novo.' >&2
  fi
fi

# `docker compose run --rm orquestra login`: signs in to Claude Code from the computer's terminal,
# where the link and the code can be copied. The login stays in the home volume the app uses.
if [ "${1:-}" = login ]; then
  exec claude auth login
fi

run=$(mktemp -d)
# Whoever opens this screen controls the terminals, and any site can try to reach a local port.
# VNC reads 8 characters.
password=${ORQ_PASSWORD:-$(head -c 256 /dev/urandom | tr -dc 'a-zA-Z0-9' | cut -c1-8)}
if [ "${#password}" -lt 8 ]; then
  echo 'ORQ_PASSWORD precisa de pelo menos 8 caracteres.' >&2
  exit 1
fi
printf '%s\n' "$password" | vncpasswd -f > "$run/passwd"

export DISPLAY=:1
rm -f /tmp/.X1-lock /tmp/.X11-unix/X1
Xvnc "$DISPLAY" -geometry 1440x900 -depth 24 -localhost -SecurityTypes VncAuth -PasswordFile "$run/passwd" \
  -AlwaysShared -desktop 'Orquestra Hard' > "$run/screen.log" 2>&1 &
tries=0
until [ -S /tmp/.X11-unix/X1 ]; do
  tries=$((tries + 1))
  if [ "$tries" -gt 100 ]; then
    cat "$run/screen.log" >&2
    exit 1
  fi
  sleep 0.1
done
openbox --config-file /etc/orquestra/openbox.xml > "$run/windows.log" 2>&1 &
websockify --web /usr/share/novnc 6080 127.0.0.1:5901 > "$run/web.log" 2>&1 &

# After `#`, so the password never goes to a server or its logs.
echo
echo "Abra no navegador: http://localhost:${ORQ_PORT:-6080}/vnc.html#autoconnect=1&resize=remote&password=$password"
echo

unset ORQ_PASSWORD
# Chromium's own sandbox needs privileges that a container should not have. The container isolates
# the app, and the window still has no access to Node or to the network.
# Without the log level, complaints about missing desktop services bury the link.
exec /opt/orquestra/orquestra-hard --no-sandbox --disable-gpu --log-level=3 "$@"
