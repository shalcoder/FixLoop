#!/usr/bin/env sh
set -eu

export PORT="${PORT:-3000}"
envsubst '${PORT}' < /etc/nginx/templates/fixloop.conf.template > /etc/nginx/conf.d/default.conf

exec /usr/bin/supervisord -c /etc/supervisor/conf.d/fixloop.conf
